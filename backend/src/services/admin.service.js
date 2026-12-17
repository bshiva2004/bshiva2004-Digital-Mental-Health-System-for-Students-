import { query } from '../config/postgres.js';
import { pingPostgres } from '../config/postgres.js';
import { pingMongo } from '../config/mongo.js';
import { Student } from '../models/Student.js';
import { Counsellor } from '../models/Counsellor.js';
import { Admin } from '../models/Admin.js';
import { Resource } from '../models/Resource.js';
import { Questionnaire, ensureDefaultQuestionnaires } from '../models/Questionnaire.js';
import { ApiError } from '../utils/ApiError.js';
import bcrypt from 'bcryptjs';
import { enrichEscalations } from './escalation.service.js';

const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://localhost:8001';

// ─── Dashboard ───

/**
 * Get dashboard stats — aggregate counts + severity breakdown.
 * Cross-DB: Mongo (user counts) + Postgres (assessment/escalation/booking counts).
 */
export async function getDashboardStatsService(institutionId) {
    // Mongo counts (parallel)
    const [studentCount, counsellorCount, peerCount] = await Promise.all([
        Student.countDocuments({ institution_id: institutionId, is_active: true }),
        Counsellor.countDocuments({ institution_id: institutionId }),
        Student.countDocuments({ institution_id: institutionId, is_active: true, roles: 'peer' }),
    ]);

    // Postgres counts (single query for efficiency)
    const pgStats = await query(
        `SELECT
            (SELECT COUNT(*) FROM phq_assessments WHERE institution_id = $1) AS total_assessments,
            (SELECT COUNT(*) FROM phq_assessments WHERE institution_id = $1 AND flagged_for_escalation = TRUE) AS flagged_assessments,
            (SELECT COUNT(*) FROM escalations WHERE institution_id = $1 AND status = 'open') AS open_escalations,
            (SELECT COUNT(*) FROM escalations WHERE institution_id = $1) AS total_escalations,
            (SELECT COUNT(*) FROM slot_bookings WHERE institution_id = $1 AND status = 'confirmed') AS upcoming_bookings,
            (SELECT COUNT(*) FROM slot_bookings WHERE institution_id = $1 AND status = 'completed') AS completed_bookings`,
        [institutionId]
    );

    // Severity breakdown from Mongo cache (quick)
    const severityBreakdown = await Student.aggregate([
        { $match: { institution_id: institutionId, is_active: true, latest_phq_severity: { $ne: null } } },
        { $group: { _id: '$latest_phq_severity', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
    ]);

    // Recent escalations (last 5)
    const recentEscalations = await query(
        `SELECT id, student_id, trigger_source, severity_level, status, escalated_at
         FROM escalations
         WHERE institution_id = $1
         ORDER BY escalated_at DESC
         LIMIT 5`,
        [institutionId]
    );

    return {
        users: { students: studentCount, counsellors: counsellorCount, peers: peerCount },
        assessments: {
            total: parseInt(pgStats.rows[0].total_assessments, 10),
            flagged: parseInt(pgStats.rows[0].flagged_assessments, 10),
        },
        escalations: {
            open: parseInt(pgStats.rows[0].open_escalations, 10),
            total: parseInt(pgStats.rows[0].total_escalations, 10),
        },
        bookings: {
            upcoming: parseInt(pgStats.rows[0].upcoming_bookings, 10),
            completed: parseInt(pgStats.rows[0].completed_bookings, 10),
        },
        severityBreakdown,
        recentEscalations: recentEscalations.rows,
    };
}

// ─── Analytics ───

/**
 * Weekly assessment summary from the Postgres view.
 */
export async function getWeeklySummaryService(institutionId, { weeks = 12 } = {}) {
    const result = await query(
        `SELECT * FROM admin_weekly_summary
         WHERE institution_id = $1
         ORDER BY week DESC
         LIMIT $2`,
        [institutionId, weeks * 10] // rough limit (multiple severity levels per week)
    );
    return result.rows;
}

/**
 * Severity trends — daily assessment counts grouped by severity.
 */
export async function getSeverityTrendsService(institutionId, { days = 30 } = {}) {
    const result = await query(
        `SELECT
            DATE(taken_at) AS date,
            severity_level,
            COUNT(*) AS count,
            AVG(total_score)::NUMERIC(5,2) AS avg_score
         FROM phq_assessments
         WHERE institution_id = $1
           AND taken_at >= NOW() - INTERVAL '1 day' * $2
         GROUP BY date, severity_level
         ORDER BY date DESC, severity_level`,
        [institutionId, days]
    );
    return result.rows;
}

// ─── User Management ───

/**
 * Get all students (paginated, filterable).
 */
export async function getAllStudentsService(institutionId, { department, severity, search, limit = 20, offset = 0 } = {}) {
    let filter = { institution_id: institutionId };

    if (department) filter.department = department;
    if (severity) filter.latest_phq_severity = severity;
    if (search) {
        filter.$or = [
            { name: { $regex: search, $options: 'i' } },
            { email: { $regex: search, $options: 'i' } },
            { roll_number: { $regex: search, $options: 'i' } },
        ];
    }

    const [students, total] = await Promise.all([
        Student.find(filter)
            .select('-password_hash')
            .sort({ createdAt: -1 })
            .skip(offset)
            .limit(limit)
            .lean(),
        Student.countDocuments(filter),
    ]);

    return { students, total, limit, offset };
}

/**
 * Get all counsellors for the institution.
 */
export async function getAllCounsellorsService(institutionId) {
    return Counsellor.find({ institution_id: institutionId }).select('-password_hash').lean();
}

/**
 * Get all peers — students who have 'peer' in their roles.
 */
export async function getAllPeersService(institutionId) {
    return Student.find({ institution_id: institutionId, roles: 'peer' })
        .select('-password_hash')
        .lean();
}

/**
 * Create a counsellor (admin-initiated, no self-registration token).
 */
export async function createCounsellorByAdminService({ name, email, password, phone, employee_id, institution_id, specialization, languages, qualifications, max_slots_per_day, profile_bio }) {
    const existing = await Counsellor.findOne({ email });
    if (existing) throw new ApiError(409, 'Email already registered');

    const password_hash = await bcrypt.hash(password, 12);

    const counsellor = await Counsellor.create({
        name, email, phone, password_hash, employee_id, institution_id,
        specialization, languages, qualifications, max_slots_per_day, profile_bio,
    });

    const obj = counsellor.toObject();
    delete obj.password_hash;
    return obj;
}

/**
 * Create an admin (only super_admin).
 */
export async function createAdminByAdminService({ name, email, password, institution_id, role, permissions }, creatorRole) {
    if (creatorRole !== 'super_admin') {
        throw new ApiError(403, 'Only super_admin can create other admins');
    }

    const existing = await Admin.findOne({ email });
    if (existing) throw new ApiError(409, 'Email already registered');

    const password_hash = await bcrypt.hash(password, 12);

    const admin = await Admin.create({
        name, email, password_hash, institution_id, role, permissions,
    });

    const obj = admin.toObject();
    delete obj.password_hash;
    return obj;
}

/**
 * Promote a student to peer.
 * Admin finds student by _id or roll_number → adds 'peer' to roles + sets peer fields.
 */
export async function createPeerByAdminService({ student_id, institution_id, languages_spoken }) {
    // Find the student
    const student = await Student.findOne({ _id: student_id, institution_id });
    if (!student) throw new ApiError(404, 'Student not found in this institution');

    // Check if already a peer
    if (student.roles && student.roles.includes('peer')) {
        throw new ApiError(409, 'Student is already a peer');
    }

    // Promote: add 'peer' role + set peer-specific fields
    student.roles.push('peer');
    if (languages_spoken) student.languages_spoken = languages_spoken;
    await student.save();

    const obj = student.toObject();
    delete obj.password_hash;
    return obj;
}

/**
 * Assign a peer (student with peer role) to another student.
 */
export async function assignPeerService(studentMongoId, peerId, institutionId) {
    // Verify the peer is a student with 'peer' role in this institution
    const peer = await Student.findOne({ _id: peerId, institution_id: institutionId, roles: 'peer' });
    if (!peer) throw new ApiError(404, 'Peer not found in this institution');

    const student = await Student.findOneAndUpdate(
        { _id: studentMongoId, institution_id: institutionId },
        { $set: { assigned_peer_id: peerId } },
        { new: true }
    ).select('-password_hash');

    if (!student) throw new ApiError(404, 'Student not found in this institution');
    return student;
}

/**
 * Activate/deactivate a user by role + userId.
 */
// 'peer' maps to Student (peer is a role, not a separate model)
const userModelMap = { student: Student, counsellor: Counsellor, peer: Student, admin: Admin };

export async function toggleUserActiveService(userId, role, isActive, institutionId) {
    const Model = userModelMap[role];
    if (!Model) throw new ApiError(400, `Invalid role: ${role}`);

    const user = await Model.findOneAndUpdate(
        { _id: userId, institution_id: institutionId },
        { $set: { is_active: isActive } },
        { new: true }
    ).select('-password_hash');

    if (!user) throw new ApiError(404, 'User not found in this institution');
    return user;
}

/**
 * Delete a user (hard delete).
 */
export async function deleteUserService(userId, role, institutionId) {
    const Model = userModelMap[role];
    if (!Model) throw new ApiError(400, `Invalid role: ${role}`);

    const user = await Model.findOneAndDelete({ _id: userId, institution_id: institutionId });
    if (!user) throw new ApiError(404, 'User not found in this institution');
    return { message: `${role} deleted successfully` };
}

// ─── Oversight ───

/**
 * Get all escalations (admin view, filtered by institution).
 */
export async function getAllEscalationsAdminService(institutionId, { status, severity_level, limit = 30, offset = 0 } = {}) {
    let conditions = [`institution_id = $1`];
    let params = [institutionId];
    let paramIdx = 2;

    if (status) { conditions.push(`status = $${paramIdx++}`); params.push(status); }
    if (severity_level) { conditions.push(`severity_level >= $${paramIdx++}`); params.push(severity_level); }

    const result = await query(
        `SELECT * FROM escalations
         WHERE ${conditions.join(' AND ')}
         ORDER BY escalated_at DESC
         LIMIT $${paramIdx++} OFFSET $${paramIdx++}`,
        [...params, limit, offset]
    );

    const countResult = await query(
        `SELECT COUNT(*) FROM escalations WHERE ${conditions.join(' AND ')}`,
        params
    );

    const enriched = await enrichEscalations(result.rows, institutionId);

    return { escalations: enriched, total: parseInt(countResult.rows[0].count, 10), limit, offset };
}

/**
 * Get all bookings (admin oversight, filtered by institution).
 */
export async function getAllBookingsAdminService(institutionId, { status, counsellor_id, limit = 30, offset = 0 } = {}) {
    let conditions = [`b.institution_id = $1`];
    let params = [institutionId];
    let paramIdx = 2;

    if (status) { conditions.push(`b.status = $${paramIdx++}`); params.push(status); }
    if (counsellor_id) { conditions.push(`s.counsellor_id = $${paramIdx++}`); params.push(counsellor_id); }

    const result = await query(
        `SELECT b.*, s.counsellor_id, s.slot_date, s.slot_start, s.slot_end, s.mode
         FROM slot_bookings b
         JOIN counsellor_slots s ON b.slot_id = s.id
         WHERE ${conditions.join(' AND ')}
         ORDER BY s.slot_date DESC, s.slot_start DESC
         LIMIT $${paramIdx++} OFFSET $${paramIdx++}`,
        [...params, limit, offset]
    );

    const countResult = await query(
        `SELECT COUNT(*) FROM slot_bookings b
         JOIN counsellor_slots s ON b.slot_id = s.id
         WHERE ${conditions.join(' AND ')}`,
        params
    );

    return { bookings: result.rows, total: parseInt(countResult.rows[0].count, 10), limit, offset };
}

// ─── Questionnaire Management (Admin) ───

export async function getAllQuestionnairesAdminService() {
    await ensureDefaultQuestionnaires();
    return Questionnaire.find().sort({ is_system: -1, createdAt: 1 }).lean();
}

export async function createQuestionnaireAdminService(data) {
    const code = data.code?.trim().toUpperCase();
    if (!code || !data.title || !data.full_name || !Array.isArray(data.questions) || data.questions.length === 0) {
        throw new ApiError(400, 'code, title, full_name, and at least one question are required');
    }

    const exists = await Questionnaire.findOne({ code }).lean();
    if (exists) {
        throw new ApiError(409, `Questionnaire with code '${code}' already exists`);
    }

    const options = Array.isArray(data.options) && data.options.length > 0
        ? data.options
        : [
            { value: 0, label: 'Not at all' },
            { value: 1, label: 'Several days' },
            { value: 2, label: 'More than half the days' },
            { value: 3, label: 'Nearly every day' },
        ];
    const maxOpt = Math.max(...options.map((o) => Number(o.value) || 0));

    return Questionnaire.create({
        code,
        title: data.title.trim(),
        full_name: data.full_name.trim(),
        description: data.description || '',
        preamble: data.preamble || '',
        icon: data.icon || '📋',
        color: data.color || 'indigo',
        max_score: data.max_score || data.questions.length * maxOpt,
        is_maslow: false,
        is_system: false,
        is_active: data.is_active !== undefined ? Boolean(data.is_active) : true,
        options,
        questions: data.questions.map((q) => (typeof q === 'string' ? { text: q, domain: 'general' } : q)),
    });
}

export async function updateQuestionnaireAdminService(id, data) {
    const q = await Questionnaire.findById(id);
    if (!q) throw new ApiError(404, 'Questionnaire not found');

    const allowed = ['title', 'full_name', 'description', 'preamble', 'icon', 'color', 'is_active', 'options', 'questions', 'max_score'];
    for (const key of allowed) {
        if (data[key] !== undefined) {
            q[key] = data[key];
        }
    }
    await q.save();
    return q.toObject();
}

export async function deleteQuestionnaireAdminService(id) {
    const q = await Questionnaire.findById(id);
    if (!q) throw new ApiError(404, 'Questionnaire not found');
    if (q.is_system) {
        throw new ApiError(400, 'Built-in clinical questionnaires cannot be deleted; you can deactivate them instead.');
    }
    await Questionnaire.findByIdAndDelete(id);
    return { deleted: true, id };
}

// ─── System & AI Monitoring ───

export async function getSystemStatusService() {
    const [pgPing, mongoPing, resourceCount, questionnaireCount] = await Promise.all([
        pingPostgres(),
        Promise.resolve(pingMongo()),
        Resource.countDocuments({ is_active: true }),
        Questionnaire.countDocuments({ is_active: true }),
    ]);

    let aiService = { status: 'unreachable', chroma: { status: 'unknown', doc_count: 0 } };
    try {
        const resp = await fetch(`${AI_SERVICE_URL}/health`, { signal: AbortSignal.timeout(4000) });
        if (resp.ok) {
            aiService = await resp.json();
        } else {
            aiService = { status: `error_${resp.status}`, chroma: { status: 'unknown', doc_count: 0 } };
        }
    } catch (err) {
        aiService = { status: 'unreachable', error: err.message, chroma: { status: 'unknown', doc_count: 0 } };
    }

    return {
        backend: {
            status: 'ok',
            uptime_seconds: Math.round(process.uptime()),
            node_version: process.version,
        },
        databases: {
            postgres: pgPing ? 'connected' : 'disconnected',
            mongo: mongoPing?.connected ? 'connected' : 'disconnected',
        },
        content: {
            active_resources: resourceCount,
            active_questionnaires: questionnaireCount,
        },
        ai_service: aiService,
        timestamp: new Date().toISOString(),
    };
}
