import { Student } from '../models/Student.js';
import { ChatSession } from '../models/ChatSession.js';
import { ApiError } from '../utils/ApiError.js';
import { query } from '../config/postgres.js'; // your pg query


/**
 * Get student profile (already on req.user, but this allows re-fetch with full data).
 */
export async function getStudentProfileService(mongoId) {
    const student = await Student.findById(mongoId)
        .select('-password_hash')
        .populate('assigned_peer_id', 'name email phone department');

    if (!student) {
        throw new ApiError(404, 'Student not found');
    }

    return student;
}

/**
 * Get FULL student profile for counsellor/admin view
 * Combines:
 * - Mongo → student profile
 * - Postgres → bookings, assessments, escalations
 */
// export async function getStudentFullProfileService(studentId, institutionId) {
//     // ─────────────────────────────────────────
//     // 1. Mongo → Basic Profile
//     // ─────────────────────────────────────────
//     const student = await Student.findById(studentId)
//         .select('-password_hash')
//         .populate('assigned_peer_id', 'name email phone department');

//     if (!student) {
//         throw new ApiError(404, 'Student not found');
//     }

//     // ─────────────────────────────────────────
//     // 2. Postgres → Booking History
//     // ─────────────────────────────────────────
//     const bookingsResult = await query(
//         `SELECT b.id, b.status, b.booking_type, b.student_notes, b.counsellor_notes,
//                 b.booked_at, b.cancelled_at,
//                 s.slot_date, s.slot_start, s.slot_end, s.mode, s.counsellor_id
//          FROM slot_bookings b
//          JOIN counsellor_slots s ON b.slot_id = s.id
//          WHERE b.student_id = $1 AND b.institution_id = $2
//          ORDER BY s.slot_date DESC, s.slot_start DESC`,
//         [student.student_id, institutionId]
//     );

//     // ─────────────────────────────────────────
//     // 3. Postgres → PHQ / Assessment History
//     // ─────────────────────────────────────────
//     const assessmentsResult = await query(
//         `SELECT id, tool_used, total_score, severity_level, taken_at
//          FROM phq_assessments
//          WHERE student_id = $1 AND institution_id = $2
//          ORDER BY taken_at DESC`,
//         [student.student_id, institutionId]
//     );

//     // ─────────────────────────────────────────
//     // 4. Postgres → Escalations (with PHQ join)
//     // ─────────────────────────────────────────
//     const escalationsResult = await query(
//         `SELECT e.*, p.total_score AS phq_score, p.severity_level AS phq_severity
//          FROM escalations e
//          LEFT JOIN phq_assessments p ON e.phq_assessment_id = p.id
//          WHERE e.student_id = $1 AND e.institution_id = $2
//          ORDER BY e.escalated_at DESC`,
//         [student.student_id, institutionId]
//     );

//     // ─────────────────────────────────────────
//     // 5. Derived Insights (VERY IMPORTANT)
//     // ─────────────────────────────────────────

//     const assessments = assessmentsResult.rows;

//     let trend = null;
//     if (assessments.length >= 2) {
//         const latest = assessments[0].total_score;
//         const previous = assessments[1].total_score;

//         if (latest > previous) trend = 'worsening';
//         else if (latest < previous) trend = 'improving';
//         else trend = 'stable';
//     }

//     const latestAssessment = assessments[0] || null;

//     // ─────────────────────────────────────────
//     // 6. Final Aggregated Response
//     // ─────────────────────────────────────────
//     return {
//         profile: student,

//         insights: {
//             latestAssessment,
//             trend, // improving | worsening | stable
//             totalSessions: bookingsResult.rows.length,
//             totalEscalations: escalationsResult.rows.length,
//         },

//         bookings: bookingsResult.rows,
//         assessments,
//         escalations: escalationsResult.rows,
//     };
// }
/**
 * Get full student profile (Mongo + Postgres)
 */
export async function getStudentFullProfileService(studentId, institutionId) {
    // ─────────────────────────────────────────
    // 1. Mongo → Find using student_id (NOT _id)
    // ─────────────────────────────────────────
    const student = await Student.findOne({ student_id: studentId })
        .select('-password_hash')
        .populate('assigned_peer_id', 'name email phone department');

    if (!student) {
        throw new ApiError(404, 'Student not found');
    }

    // ─────────────────────────────────────────
    // 2. Postgres → Booking History
    // ─────────────────────────────────────────
    const bookingsResult = await query(
        `SELECT b.id, b.status, b.booking_type, b.student_notes, b.counsellor_notes,
                b.booked_at, b.cancelled_at,
                s.slot_date, s.slot_start, s.slot_end, s.mode, s.counsellor_id
         FROM slot_bookings b
         JOIN counsellor_slots s ON b.slot_id = s.id
         WHERE b.student_id = $1 AND b.institution_id = $2
         ORDER BY s.slot_date DESC, s.slot_start DESC`,
        [student.student_id, institutionId]
    );

    // ─────────────────────────────────────────
    // 3. Postgres → PHQ / Assessment History
    // ─────────────────────────────────────────
    const assessmentsResult = await query(
        `SELECT id, tool_used, total_score, severity_level, taken_at
         FROM phq_assessments
         WHERE student_id = $1 AND institution_id = $2
         ORDER BY taken_at DESC`,
        [student.student_id, institutionId]
    );

    // ─────────────────────────────────────────
    // 4. Postgres → Escalations
    // ─────────────────────────────────────────
    const escalationsResult = await query(
        `SELECT e.*, p.total_score AS phq_score, p.severity_level AS phq_severity
         FROM escalations e
         LEFT JOIN phq_assessments p ON e.phq_assessment_id = p.id
         WHERE e.student_id = $1 AND e.institution_id = $2
         ORDER BY e.escalated_at DESC`,
        [student.student_id, institutionId]
    );

    // ─────────────────────────────────────────
    // 5. Derived Insights
    // ─────────────────────────────────────────
    const assessments = assessmentsResult.rows;

    let trend = null;
    if (assessments.length >= 2) {
        const latest = assessments[0].total_score;
        const previous = assessments[1].total_score;

        if (latest > previous) trend = 'worsening';
        else if (latest < previous) trend = 'improving';
        else trend = 'stable';
    }

    const latestAssessment = assessments[0] || null;

    // ─────────────────────────────────────────
    // 6. Final Response
    // ─────────────────────────────────────────
    return {
        profile: student,
        insights: {
            latestAssessment,
            trend,
            totalSessions: bookingsResult.rows.length,
            totalEscalations: escalationsResult.rows.length,
        },
        bookings: bookingsResult.rows,
        assessments,
        escalations: escalationsResult.rows,
    };
}

/**
 * Update student profile (only allowed fields).
 */
export async function updateStudentProfileService(mongoId, updateData) {
    // Whitelist of updatable fields — prevent password/email/student_id mutation
    const allowed = ['name', 'phone', 'date_of_birth', 'department', 'year_of_study', 'gender', 'preferred_language', 'is_anonymous', 'roll_number', 'emergency_contacts'];
    const updates = {};

    for (const key of allowed) {
        if (updateData[key] !== undefined) {
            updates[key] = updateData[key];
        }
    }

    if (Object.keys(updates).length === 0) {
        throw new ApiError(400, 'No valid fields to update');
    }

    const student = await Student.findByIdAndUpdate(
        mongoId,
        { $set: updates },
        { new: true, runValidators: true }
    ).select('-password_hash');

    if (!student) {
        throw new ApiError(404, 'Student not found');
    }

    return student;
}

/**
 * Get emergency contacts.
 */
export async function getEmergencyContactsService(mongoId) {
    const student = await Student.findById(mongoId).select('emergency_contacts');
    if (!student) throw new ApiError(404, 'Student not found');
    return student.emergency_contacts;
}

/**
 * Add an emergency contact.
 */
export async function addEmergencyContactService(mongoId, { label, name, phone }) {
    if (!phone) {
        throw new ApiError(400, 'Phone number is required');
    }

    const student = await Student.findByIdAndUpdate(
        mongoId,
        { $push: { emergency_contacts: { label, name, phone } } },
        { new: true }
    ).select('emergency_contacts');

    if (!student) throw new ApiError(404, 'Student not found');
    return student.emergency_contacts;
}

/**
 * Remove an emergency contact by its subdocument ID.
 */
export async function removeEmergencyContactService(mongoId, contactId) {
    const student = await Student.findByIdAndUpdate(
        mongoId,
        { $pull: { emergency_contacts: { _id: contactId } } },
        { new: true }
    ).select('emergency_contacts');

    if (!student) throw new ApiError(404, 'Student not found');
    return student.emergency_contacts;
}

/**
 * Deactivate student account.
 */
export async function deactivateStudentService(mongoId) {
    const student = await Student.findByIdAndUpdate(
        mongoId,
        { $set: { is_active: false } },
        { new: true }
    ).select('-password_hash');

    if (!student) throw new ApiError(404, 'Student not found');
    return student;
}

/**
 * Get longitudinal mental-health progress for a student.
 * Combines PostgreSQL assessments/bookings/escalations + MongoDB chat sentiment history.
 */
export async function getStudentProgressService(studentId, mongoId, institutionId) {
    const [assessmentsRes, bookingsRes, escalationsRes, sessions] = await Promise.all([
        query(
            `SELECT id, tool_used, total_score, severity_level, domain_scores,
                    ml_risk_level, ml_risk_score, sentiment_score, feedback,
                    recommendations, triggered_by, flagged_for_escalation, taken_at
             FROM phq_assessments
             WHERE institution_id = $1 AND student_id = $2
             ORDER BY taken_at ASC`,
            [institutionId, studentId]
        ),
        query(
            `SELECT status, COUNT(*) AS count
             FROM slot_bookings
             WHERE institution_id = $1 AND student_id = $2
             GROUP BY status`,
            [institutionId, studentId]
        ),
        query(
            `SELECT status, COUNT(*) AS count
             FROM escalations
             WHERE institution_id = $1 AND student_id = $2
             GROUP BY status`,
            [institutionId, studentId]
        ),
        ChatSession.find({ student_id: mongoId, institution_id: institutionId })
            .select('session_type createdAt messages.sentiment_score messages.sent_at messages.sender_role')
            .sort({ createdAt: -1 })
            .limit(15)
            .lean(),
    ]);

    const assessments = assessmentsRes.rows;
    const maslowAssessments = assessments.filter((a) => a.tool_used === 'MASLOW');
    const latestMaslow = maslowAssessments.length > 0 ? maslowAssessments[maslowAssessments.length - 1] : null;

    // Derive sentiment trend across recent student messages
    const sentimentPoints = [];
    sessions.forEach((sess) => {
        const studentMsgs = (sess.messages || []).filter(
            (m) => m.sender_role === 'student' && typeof m.sentiment_score === 'number'
        );
        if (studentMsgs.length > 0) {
            const avg = studentMsgs.reduce((sum, m) => sum + m.sentiment_score, 0) / studentMsgs.length;
            sentimentPoints.push({
                session_id: sess._id,
                session_type: sess.session_type,
                date: sess.createdAt,
                avg_sentiment: Number(avg.toFixed(3)),
                message_count: studentMsgs.length,
            });
        }
    });
    sentimentPoints.sort((a, b) => new Date(a.date) - new Date(b.date));

    // Calculate clinical trend (latest vs previous of same tool, preferring PHQ-9/GAD-7)
    const clinical = assessments.filter((a) => a.tool_used === 'PHQ-9' || a.tool_used === 'GAD-7');
    let trend = 'insufficient_data';
    if (clinical.length >= 2) {
        const latest = clinical[clinical.length - 1];
        const prev = clinical[clinical.length - 2];
        if (latest.total_score < prev.total_score) trend = 'improving';
        else if (latest.total_score > prev.total_score) trend = 'worsening';
        else trend = 'stable';
    }

    const bookingsSummary = bookingsRes.rows.reduce((acc, r) => {
        acc[r.status] = parseInt(r.count, 10);
        acc.total = (acc.total || 0) + parseInt(r.count, 10);
        return acc;
    }, { total: 0 });

    const referralsSummary = escalationsRes.rows.reduce((acc, r) => {
        acc[r.status] = parseInt(r.count, 10);
        acc.total = (acc.total || 0) + parseInt(r.count, 10);
        return acc;
    }, { total: 0 });

    return {
        assessments,
        latestMaslow,
        sentimentTrend: sentimentPoints,
        trend,
        bookingsSummary,
        referralsSummary,
    };
}
