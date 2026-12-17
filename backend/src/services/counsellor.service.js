import { query } from '../config/postgres.js';
import { Counsellor } from '../models/Counsellor.js';
import { Student } from '../models/Student.js';
import { ApiError } from '../utils/ApiError.js';

/**
 * Get counsellor profile.
 */
export async function getCounsellorProfileService(mongoId) {
    const counsellor = await Counsellor.findById(mongoId).select('-password_hash');
    if (!counsellor) throw new ApiError(404, 'Counsellor not found');
    return counsellor;
}

/**
 * Update counsellor profile (whitelisted fields).
 */
export async function updateCounsellorProfileService(mongoId, updateData) {
    const allowed = ['name', 'phone', 'specialization', 'languages', 'qualifications', 'max_slots_per_day', 'profile_bio'];
    const updates = {};

    for (const key of allowed) {
        if (updateData[key] !== undefined) {
            updates[key] = updateData[key];
        }
    }

    if (Object.keys(updates).length === 0) {
        throw new ApiError(400, 'No valid fields to update');
    }

    const counsellor = await Counsellor.findByIdAndUpdate(
        mongoId,
        { $set: updates },
        { new: true, runValidators: true }
    ).select('-password_hash');

    if (!counsellor) throw new ApiError(404, 'Counsellor not found');
    return counsellor;
}

/**
 * Toggle availability.
 */
export async function toggleAvailabilityService(mongoId) {
    const counsellor = await Counsellor.findById(mongoId);
    if (!counsellor) throw new ApiError(404, 'Counsellor not found');

    counsellor.is_available = !counsellor.is_available;
    await counsellor.save();

    return { is_available: counsellor.is_available };
}

/**
 * Create a new slot (Postgres).
 * Enforces max_slots_per_day from Mongo counsellor doc.
 */
export async function createSlotService({ counsellorId, slotDate, slotStart, slotEnd, mode = 'in_person', institutionId }) {
    // 1. Get max_slots_per_day from Mongo
    const counsellor = await Counsellor.findById(counsellorId);
    if (!counsellor) throw new ApiError(404, 'Counsellor not found');

    // 2. Count existing slots for this date
    const countResult = await query(
        `SELECT COUNT(*) FROM counsellor_slots
         WHERE counsellor_id = $1 AND slot_date = $2 AND is_cancelled = FALSE`,
        [counsellorId, slotDate]
    );

    const currentCount = parseInt(countResult.rows[0].count, 10);
    if (currentCount >= counsellor.max_slots_per_day) {
        throw new ApiError(400, `Maximum slots per day (${counsellor.max_slots_per_day}) reached for ${slotDate}`);
    }

    // 3. Insert slot (with institution_id)
    const result = await query(
        `INSERT INTO counsellor_slots
            (institution_id, counsellor_id, slot_date, slot_start, slot_end, mode)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING *`,
        [institutionId, counsellorId, slotDate, slotStart, slotEnd, mode]
    );

    return result.rows[0];
}

/**
 * Get counsellor's own slots (with optional date filter).
 */
export async function getMySlotsService(counsellorId, { date, includeBooked = true } = {}) {
    let conditions = ['counsellor_id = $1', 'is_cancelled = FALSE'];
    let params = [counsellorId];
    let paramIdx = 2;

    if (date) {
        conditions.push(`slot_date = $${paramIdx++}`);
        params.push(date);
    }

    if (!includeBooked) {
        conditions.push('is_booked = FALSE');
    }

    const result = await query(
        `SELECT * FROM counsellor_slots
         WHERE ${conditions.join(' AND ')}
         ORDER BY slot_date ASC, slot_start ASC`,
        params
    );

    return result.rows;
}

/**
 * Update a slot (only if not booked).
 */
export async function updateSlotService(slotId, counsellorId, updateData) {
    // Check ownership + not booked
    const checkResult = await query(
        `SELECT * FROM counsellor_slots WHERE id = $1 AND counsellor_id = $2`,
        [slotId, counsellorId]
    );

    if (checkResult.rows.length === 0) {
        throw new ApiError(404, 'Slot not found or does not belong to you');
    }

    if (checkResult.rows[0].is_booked) {
        throw new ApiError(400, 'Cannot update a booked slot');
    }

    const allowed = ['slot_start', 'slot_end', 'mode'];
    const setClauses = [];
    const params = [];
    let paramIdx = 1;

    for (const key of allowed) {
        if (updateData[key] !== undefined) {
            setClauses.push(`${key} = $${paramIdx++}`);
            params.push(updateData[key]);
        }
    }

    if (setClauses.length === 0) {
        throw new ApiError(400, 'No valid fields to update');
    }

    setClauses.push(`updated_at = NOW()`);
    params.push(slotId);

    const result = await query(
        `UPDATE counsellor_slots
         SET ${setClauses.join(', ')}
         WHERE id = $${paramIdx}
         RETURNING *`,
        params
    );

    return result.rows[0];
}

/**
 * Cancel a slot (soft delete).
 */
export async function deleteSlotService(slotId, counsellorId, cancelReason) {
    const result = await query(
        `UPDATE counsellor_slots
         SET is_cancelled = TRUE, cancel_reason = $1, updated_at = NOW()
         WHERE id = $2 AND counsellor_id = $3 AND is_booked = FALSE
         RETURNING *`,
        [cancelReason || null, slotId, counsellorId]
    );

    if (result.rows.length === 0) {
        throw new ApiError(404, 'Slot not found, does not belong to you, or is already booked');
    }

    return result.rows[0];
}

/**
 * Get bookings for this counsellor (joined with slot + student info).
 */
export async function getCounsellorBookingsService(counsellorId, { status, limit = 20, offset = 0 } = {}) {
    let conditions = ['s.counsellor_id = $1'];
    let params = [counsellorId];
    let paramIdx = 2;

    if (status) {
        conditions.push(`b.status = $${paramIdx++}`);
        params.push(status);
    }

    const result = await query(
        `SELECT b.*, s.slot_date, s.slot_start, s.slot_end, s.mode
         FROM slot_bookings b
         JOIN counsellor_slots s ON b.slot_id = s.id
         WHERE ${conditions.join(' AND ')}
         ORDER BY s.slot_date DESC, s.slot_start DESC
         LIMIT $${paramIdx++} OFFSET $${paramIdx++}`,
        [...params, limit, offset]
    );

    const rows = result.rows;
    const studentIds = [...new Set(rows.map((r) => r.student_id).filter(Boolean))];
    let studentMap = new Map();
    if (studentIds.length > 0) {
        const students = await Student.find({ student_id: { $in: studentIds } })
            .select('student_id name email department latest_phq_score latest_phq_severity')
            .lean();
        studentMap = new Map(students.map((st) => [st.student_id, st]));
    }

    const enriched = rows.map((r) => {
        const st = studentMap.get(r.student_id);
        return {
            ...r,
            student_name: st?.name || null,
            student_email: st?.email || null,
            student_department: st?.department || null,
            latest_phq_severity: st?.latest_phq_severity || null,
        };
    });

    return { bookings: enriched };
}

/**
 * Derive students assigned to this counsellor from bookings & escalations.
 */
export async function getAssignedStudentsService(counsellorId, institutionId) {
    const [bookingsRes, escalationsRes] = await Promise.all([
        query(
            `SELECT DISTINCT b.student_id
             FROM slot_bookings b
             JOIN counsellor_slots s ON b.slot_id = s.id
             WHERE s.counsellor_id = $1 AND b.institution_id = $2`,
            [counsellorId, institutionId]
        ),
        query(
            `SELECT DISTINCT student_id
             FROM escalations
             WHERE assigned_counsellor_id = $1 AND institution_id = $2`,
            [counsellorId, institutionId]
        ),
    ]);

    const studentIds = [...new Set([
        ...bookingsRes.rows.map((r) => r.student_id),
        ...escalationsRes.rows.map((r) => r.student_id),
    ].filter(Boolean))];

    if (studentIds.length === 0) return [];

    return Student.find({ student_id: { $in: studentIds }, institution_id: institutionId })
        .select('student_id name email roll_number department year_of_study latest_phq_score latest_phq_severity last_active_at')
        .sort({ latest_phq_score: -1 })
        .lean();
}

/**
 * Get case notes written by this counsellor (or for a specific student).
 */
export async function getCaseNotesService(counsellorId, institutionId, { studentId } = {}) {
    const conditions = [`institution_id = $1`, `counsellor_id = $2`];
    const params = [institutionId, counsellorId];
    let idx = 3;

    if (studentId) {
        conditions.push(`student_id = $${idx++}`);
        params.push(studentId);
    }

    const res = await query(
        `SELECT * FROM case_notes
         WHERE ${conditions.join(' AND ')}
         ORDER BY updated_at DESC, created_at DESC`,
        params
    );

    const rows = res.rows;
    const studentIds = [...new Set(rows.map((r) => r.student_id).filter(Boolean))];
    let studentMap = new Map();
    if (studentIds.length > 0) {
        const students = await Student.find({ student_id: { $in: studentIds }, institution_id: institutionId })
            .select('student_id name email roll_number department')
            .lean();
        studentMap = new Map(students.map((s) => [s.student_id, s]));
    }

    return rows.map((row) => {
        const st = studentMap.get(row.student_id);
        return {
            ...row,
            student_name: st?.name || 'Unknown Student',
            student_email: st?.email || null,
            student_roll_number: st?.roll_number || null,
            student_department: st?.department || null,
        };
    });
}

/**
 * Create a new case note.
 */
export async function createCaseNoteService({
    counsellorId,
    institutionId,
    studentId,
    bookingId = null,
    title = null,
    content,
    addedBy,
}) {
    const student = await Student.findOne({ student_id: studentId, institution_id: institutionId })
        .select('student_id name')
        .lean();
    if (!student) {
        throw new ApiError(404, 'Student not found in this institution');
    }

    const res = await query(
        `INSERT INTO case_notes
            (institution_id, student_id, counsellor_id, booking_id, title, content, added_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING *`,
        [institutionId, studentId, counsellorId, bookingId || null, title || null, content, addedBy]
    );

    return { ...res.rows[0], student_name: student.name };
}

/**
 * Update an existing case note.
 */
export async function updateCaseNoteService(noteId, counsellorId, institutionId, { title, content }) {
    const res = await query(
        `UPDATE case_notes
         SET title = COALESCE($1, title),
             content = COALESCE($2, content),
             updated_at = NOW()
         WHERE id = $3 AND counsellor_id = $4 AND institution_id = $5
         RETURNING *`,
        [title ?? null, content ?? null, noteId, counsellorId, institutionId]
    );

    if (res.rows.length === 0) {
        throw new ApiError(404, 'Case note not found');
    }

    return res.rows[0];
}

/**
 * Delete a case note.
 */
export async function deleteCaseNoteService(noteId, counsellorId, institutionId) {
    const res = await query(
        `DELETE FROM case_notes
         WHERE id = $1 AND counsellor_id = $2 AND institution_id = $3
         RETURNING id`,
        [noteId, counsellorId, institutionId]
    );

    if (res.rows.length === 0) {
        throw new ApiError(404, 'Case note not found');
    }

    return { deleted: true, id: noteId };
}

/**
 * List all available counsellors for an institution.
 */
export async function getAvailableCounsellorsService(institutionId) {
    const counsellors = await Counsellor.find({
        institution_id: institutionId,
        is_available: true,
    }).select('-password_hash');

    return counsellors;
}

/**
 * Get counsellor by ID (public-ish).
 */
export async function getCounsellorByIdService(counsellorId) {
    const counsellor = await Counsellor.findById(counsellorId).select('-password_hash');
    if (!counsellor) throw new ApiError(404, 'Counsellor not found');
    return counsellor;
}
