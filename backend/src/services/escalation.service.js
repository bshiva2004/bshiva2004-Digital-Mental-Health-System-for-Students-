import { query } from '../config/postgres.js';
import { Student } from '../models/Student.js';
import { Counsellor } from '../models/Counsellor.js';
import { Admin } from '../models/Admin.js';
import { ApiError } from '../utils/ApiError.js';
import { sendEscalationSMS } from '../utils/sendSms.js';
import { createBulkNotificationsService, createNotificationService } from './notification.service.js';

/**
 * Enrich PostgreSQL escalation rows with MongoDB student & counsellor metadata.
 */
export async function enrichEscalations(rows, institutionId) {
    if (!rows || rows.length === 0) return [];

    const studentIds = [...new Set(rows.map((r) => r.student_id).filter(Boolean))];
    const counsellorIds = [...new Set(rows.map((r) => r.assigned_counsellor_id).filter(Boolean))];

    const [students, counsellors] = await Promise.all([
        studentIds.length > 0
            ? Student.find({ student_id: { $in: studentIds }, institution_id: institutionId })
                .select('student_id name email roll_number department year_of_study latest_phq_score latest_phq_severity')
                .lean()
            : [],
        counsellorIds.length > 0
            ? Counsellor.find({ _id: { $in: counsellorIds }, institution_id: institutionId })
                .select('name email specialization phone')
                .lean()
            : [],
    ]);

    const studentMap = new Map(students.map((s) => [s.student_id, s]));
    const counsellorMap = new Map(counsellors.map((c) => [c._id.toString(), c]));

    return rows.map((row) => {
        const student = studentMap.get(row.student_id);
        const counsellor = row.assigned_counsellor_id ? counsellorMap.get(row.assigned_counsellor_id) : null;
        return {
            ...row,
            student_name: student?.name || 'Unknown Student',
            student_email: student?.email || null,
            student_roll_number: student?.roll_number || null,
            student_department: student?.department || null,
            latest_phq_score: student?.latest_phq_score ?? row.phq_score ?? null,
            latest_phq_severity: student?.latest_phq_severity ?? row.phq_severity ?? null,
            assigned_counsellor_name: counsellor?.name || null,
            assigned_counsellor_email: counsellor?.email || null,
            assigned_counsellor_specialization: counsellor?.specialization || [],
        };
    });
}

/**
 * Create a new escalation (insert into Postgres).
 * Freezes SMS recipients from student's current emergency_contacts and sends in-app RiskAlerts.
 */
export async function createEscalationService({
    studentId,
    institutionId,
    triggerSource,       // 'chatbot' | 'peer' | 'phq_auto' | 'manual'
    severityLevel,       // 1-5
    sessionId = null,    // MongoDB chat session ObjectId (string)
    phqAssessmentId = null,
    actionTaken = null,
}) {
    let smsRecipients = [];
    let student;
    try {
        student = await Student.findOne({ student_id: studentId });
        if (student && student.emergency_contacts && student.emergency_contacts.length > 0) {
            smsRecipients = student.emergency_contacts.map(
                (c) => `${c.label || 'contact'}:${c.phone}`
            );
        }
    } catch (mongoErr) {
        console.error('⚠️ Could not fetch emergency contacts:', mongoErr.message);
    }

    let smsSent = false;
    if (smsRecipients.length > 0 && severityLevel >= 4) {
        const message = `High severity escalation for student ${student?.name || studentId}. Trigger: ${triggerSource}. Please check in immediately.`;
        try {
            const resp = await sendEscalationSMS({ recipients: smsRecipients, message });
            smsSent = resp.some((r) => r.success);
        } catch (smsErr) {
            console.error('⚠️ SMS dispatch error:', smsErr.message);
        }
    }

    const result = await query(
        `INSERT INTO escalations
            (institution_id, student_id, session_id, phq_assessment_id, trigger_source, severity_level,
             action_taken, sms_sent, sms_recipients, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'open')
         RETURNING *`,
        [
            institutionId,
            studentId,
            sessionId,
            phqAssessmentId,
            triggerSource,
            severityLevel,
            actionTaken,
            smsSent,
            smsRecipients.length > 0 ? smsRecipients : null,
        ]
    );

    const escalation = result.rows[0];

    // Dispatch in-app notifications (RiskAlert) to counsellors, admins, and referral notice to student
    try {
        const [counsellors, admins] = await Promise.all([
            Counsellor.find({ institution_id: institutionId, is_available: true }).select('_id').lean(),
            Admin.find({ institution_id: institutionId }).select('_id').lean(),
        ]);

        const studentLabel = student?.name || 'A student';
        const notifItems = [];

        counsellors.forEach((c) => {
            notifItems.push({
                institutionId,
                recipientId: c._id.toString(),
                recipientRole: 'counsellor',
                type: 'risk_alert',
                content: `Risk Alert (Level ${severityLevel}/5): ${studentLabel} triggered via ${triggerSource}.`,
                metadata: { escalation_id: escalation?.id, student_id: studentId, severity_level: severityLevel },
            });
        });

        admins.forEach((a) => {
            notifItems.push({
                institutionId,
                recipientId: a._id.toString(),
                recipientRole: 'admin',
                type: 'risk_alert',
                content: `Escalation Alert (Level ${severityLevel}/5) for ${studentLabel} via ${triggerSource}.`,
                metadata: { escalation_id: escalation?.id, student_id: studentId, severity_level: severityLevel },
            });
        });

        if (student) {
            notifItems.push({
                institutionId,
                recipientId: student._id.toString(),
                recipientRole: 'student',
                type: 'counselling_referral',
                content: 'A counselling support referral has been created for you. You can view your referral or book a counsellor session anytime.',
                metadata: { escalation_id: escalation?.id, severity_level: severityLevel },
            });
        }

        await createBulkNotificationsService(notifItems);
    } catch (notifErr) {
        console.error('⚠️ Escalation notification dispatch failed:', notifErr.message);
    }

    if (severityLevel >= 4) {
        console.log(
            `🚨 HIGH SEVERITY ESCALATION (level ${severityLevel}):`,
            `Student ${studentId}, Trigger: ${triggerSource}`,
            `SMS recipients: ${smsRecipients.join(', ') || 'none configured'}`
        );
    }

    return escalation;
}

/**
 * Get escalations with filters + pagination, enriched with student & counsellor details.
 */
export async function getEscalationsService({
    status,
    severityLevel,
    assignedCounsellorId,
    limit = 20,
    offset = 0,
    institutionId,
}) {
    const conditions = [`e.institution_id = $1`];
    const params = [institutionId];
    let paramIdx = 2;

    if (status) {
        conditions.push(`e.status = $${paramIdx++}`);
        params.push(status);
    }
    if (severityLevel) {
        conditions.push(`e.severity_level >= $${paramIdx++}`);
        params.push(severityLevel);
    }
    if (assignedCounsellorId) {
        conditions.push(`e.assigned_counsellor_id = $${paramIdx++}`);
        params.push(assignedCounsellorId);
    }

    const whereClause = 'WHERE ' + conditions.join(' AND ');

    const [result, countResult] = await Promise.all([
        query(
            `SELECT e.*, p.total_score as phq_score, p.severity_level as phq_severity, p.tool_used as phq_tool
             FROM escalations e
             LEFT JOIN phq_assessments p ON e.phq_assessment_id = p.id
             ${whereClause}
             ORDER BY e.escalated_at DESC
             LIMIT $${paramIdx++} OFFSET $${paramIdx++}`,
            [...params, limit, offset]
        ),
        query(`SELECT COUNT(*) FROM escalations e ${whereClause}`, params),
    ]);

    const enriched = await enrichEscalations(result.rows, institutionId);

    return {
        escalations: enriched,
        total: parseInt(countResult.rows[0]?.count || '0', 10),
        limit,
        offset,
    };
}

/**
 * Get referrals / escalations for the currently logged-in student.
 */
export async function getMyEscalationsService(studentId, institutionId) {
    const result = await query(
        `SELECT e.*, p.total_score as phq_score, p.severity_level as phq_severity, p.tool_used as phq_tool
         FROM escalations e
         LEFT JOIN phq_assessments p ON e.phq_assessment_id = p.id
         WHERE e.institution_id = $1 AND e.student_id = $2
         ORDER BY e.escalated_at DESC`,
        [institutionId, studentId]
    );

    return enrichEscalations(result.rows, institutionId);
}

/**
 * Get single escalation by ID.
 */
export async function getEscalationByIdService(escalationId) {
    const result = await query(
        `SELECT e.*, p.total_score as phq_score, p.severity_level as phq_severity
         FROM escalations e
         LEFT JOIN phq_assessments p ON e.phq_assessment_id = p.id
         WHERE e.id = $1`,
        [escalationId]
    );

    if (result.rows.length === 0) {
        throw new ApiError(404, 'Escalation not found');
    }

    const row = result.rows[0];
    const enriched = await enrichEscalations([row], row.institution_id);
    return enriched[0];
}

/**
 * Assign a counsellor to an escalation (RiskAlert -> assigned to -> Counsellor).
 */
export async function assignEscalationCounsellorService(escalationId, counsellorId, institutionId) {
    const counsellor = await Counsellor.findOne({ _id: counsellorId, institution_id: institutionId }).select('name email');
    if (!counsellor) {
        throw new ApiError(404, 'Counsellor not found in this institution');
    }

    const current = await getEscalationByIdService(escalationId);
    if (current.institution_id !== institutionId) {
        throw new ApiError(403, 'Access denied');
    }

    const nextStatus = current.status === 'open' ? 'in_progress' : current.status;

    const result = await query(
        `UPDATE escalations
         SET assigned_counsellor_id = $1,
             status = $2,
             action_taken = COALESCE(action_taken, 'Counsellor assigned'),
             updated_at = NOW()
         WHERE id = $3
         RETURNING *`,
        [counsellorId.toString(), nextStatus, escalationId]
    );

    const updated = result.rows[0];

    // Notify assigned counsellor and student
    const student = await Student.findOne({ student_id: updated.student_id }).select('_id name');
    const notifications = [
        {
            institutionId,
            recipientId: counsellorId.toString(),
            recipientRole: 'counsellor',
            type: 'escalation_assigned',
            content: `You have been assigned to escalation case for ${student?.name || updated.student_id} (Severity ${updated.severity_level}/5).`,
            metadata: { escalation_id: updated.id, student_id: updated.student_id },
        },
    ];
    if (student) {
        notifications.push({
            institutionId,
            recipientId: student._id.toString(),
            recipientRole: 'student',
            type: 'counselling_referral',
            content: `Counsellor ${counsellor.name} has been assigned to support your referral.`,
            metadata: { escalation_id: updated.id, counsellor_id: counsellorId.toString() },
        });
    }
    await createBulkNotificationsService(notifications);

    const enriched = await enrichEscalations([updated], institutionId);
    return enriched[0];
}

/**
 * Update escalation status.
 * Valid transitions: open -> in_progress / resolved / false_alarm, in_progress -> resolved / false_alarm
 */
export async function updateEscalationStatusService(escalationId, newStatus, counsellorId = null) {
    const valid = ['open', 'in_progress', 'resolved', 'false_alarm'];
    if (!valid.includes(newStatus)) {
        throw new ApiError(400, `Invalid status: ${newStatus}. Valid: ${valid.join(', ')}`);
    }

    const current = await getEscalationByIdService(escalationId);

    const transitions = {
        open: ['in_progress', 'resolved', 'false_alarm'],
        in_progress: ['resolved', 'false_alarm'],
        resolved: [],
        false_alarm: [],
    };

    if (!transitions[current.status].includes(newStatus)) {
        throw new ApiError(400, `Cannot transition from '${current.status}' to '${newStatus}'`);
    }

    const result = await query(
        `UPDATE escalations
         SET status = $1,
             assigned_counsellor_id = COALESCE(assigned_counsellor_id, $2),
             resolved_at = CASE WHEN $1 IN ('resolved', 'false_alarm') THEN NOW() ELSE resolved_at END,
             updated_at = NOW()
         WHERE id = $3
         RETURNING *`,
        [newStatus, counsellorId, escalationId]
    );

    const enriched = await enrichEscalations([result.rows[0]], current.institution_id);
    return enriched[0];
}

/**
 * Resolve an escalation with notes.
 */
export async function resolveEscalationService(escalationId, resolutionNotes, resolvedBy, status = 'resolved') {
    const current = await getEscalationByIdService(escalationId);

    if (current.status === 'resolved' || current.status === 'false_alarm') {
        throw new ApiError(400, 'Escalation is already resolved');
    }

    const finalStatus = status === 'false_alarm' ? 'false_alarm' : 'resolved';

    const result = await query(
        `UPDATE escalations
         SET status = $1,
             resolution_notes = $2,
             resolved_by = $3,
             assigned_counsellor_id = COALESCE(assigned_counsellor_id, $3),
             resolved_at = NOW(),
             updated_at = NOW()
         WHERE id = $4
         RETURNING *`,
        [finalStatus, resolutionNotes, resolvedBy, escalationId]
    );

    const updated = result.rows[0];
    const student = await Student.findOne({ student_id: updated.student_id }).select('_id');
    if (student) {
        await createNotificationService({
            institutionId: current.institution_id,
            recipientId: student._id.toString(),
            recipientRole: 'student',
            type: 'referral_updated',
            content: `Your support referral has been updated to '${finalStatus}'.`,
            metadata: { escalation_id: updated.id },
        });
    }

    const enriched = await enrichEscalations([updated], current.institution_id);
    return enriched[0];
}
