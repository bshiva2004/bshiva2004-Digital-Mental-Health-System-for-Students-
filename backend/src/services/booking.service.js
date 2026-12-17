import { query, pool } from '../config/postgres.js';
import { Counsellor } from '../models/Counsellor.js';
import { ApiError } from '../utils/ApiError.js';
import { Student } from '../models/Student.js';
import { createNotificationService } from './notification.service.js';

/**
 * Get available slots — filtered by institution (join with Mongo counsellors).
 */
export async function getAvailableSlotsService({ institutionId, date, counsellorId, mode, limit = 50, offset = 0 }) {
    // 1. Get counsellor IDs for this institution from Mongo
    const counsellorFilter = { institution_id: institutionId, is_available: true };
    if (counsellorId) counsellorFilter._id = counsellorId;

    const counsellors = await Counsellor.find(counsellorFilter)
        .select('_id name specialization languages')
        .lean();

    if (counsellors.length === 0) {
        return { slots: [], counsellors: [], total: 0 };
    }

    const counsellorIds = counsellors.map((c) => c._id.toString());
    const counsellorMap = {};
    counsellors.forEach((c) => { counsellorMap[c._id.toString()] = c; });

    // 2. Query Postgres for available slots (institution_id enforced)
    let conditions = [
        `institution_id = $1`,
        'is_booked = FALSE',
        'is_cancelled = FALSE',
        `counsellor_id = ANY($2)`,
    ];
    let params = [institutionId, counsellorIds];
    let paramIdx = 3;

    if (date) {
        conditions.push(`slot_date = $${paramIdx++}`);
        params.push(date);
    } else {
        // Only show future slots by default
        conditions.push(`slot_date >= CURRENT_DATE`);
    }

    if (mode) {
        conditions.push(`mode = $${paramIdx++}`);
        params.push(mode);
    }

    const whereClause = conditions.join(' AND ');

    const result = await query(
        `SELECT id, counsellor_id, slot_date, slot_start, slot_end, mode
         FROM counsellor_slots
         WHERE ${whereClause}
         ORDER BY slot_date ASC, slot_start ASC
         LIMIT $${paramIdx++} OFFSET $${paramIdx++}`,
        [...params, limit, offset]
    );

    // 3. Enrich with counsellor info from Mongo
    const slots = result.rows.map((slot) => ({
        ...slot,
        counsellor: counsellorMap[slot.counsellor_id] || null,
    }));

    return { slots, total: slots.length };
}

/**
 * Create a booking — TRANSACTIONAL (no double-booking).
 * BEGIN → check slot available → insert booking → mark slot booked → COMMIT
 */
export async function createBookingService({ slotId, studentId, institutionId, bookingType = 'self', studentNotes = null, escalationId = null }) {
    const client = await pool.connect();

    try {
        await client.query('BEGIN');

        // 1. Lock the slot for update (prevents race condition)
        const slotResult = await client.query(
            `SELECT * FROM counsellor_slots
             WHERE id = $1
             FOR UPDATE`,
            [slotId]
        );

        if (slotResult.rows.length === 0) {
            throw new ApiError(404, 'Slot not found');
        }

        const slot = slotResult.rows[0];

        if (slot.is_booked) {
            throw new ApiError(409, 'Slot is already booked');
        }

        if (slot.is_cancelled) {
            throw new ApiError(400, 'Slot has been cancelled');
        }

        // 2. Insert booking (with institution_id)
        const bookingResult = await client.query(
            `INSERT INTO slot_bookings
                (institution_id, slot_id, student_id, booking_type, student_notes, escalation_id, status)
             VALUES ($1, $2, $3, $4, $5, $6, 'confirmed')
             RETURNING *`,
            [institutionId, slotId, studentId, bookingType, studentNotes, escalationId]
        );

        // 3. Mark slot as booked
        await client.query(
            `UPDATE counsellor_slots SET is_booked = TRUE, updated_at = NOW() WHERE id = $1`,
            [slotId]
        );

        await client.query('COMMIT');

        // Send in-app notification to counsellor (best-effort)
        const booking = bookingResult.rows[0];
        await createNotificationService({
            institutionId,
            recipientId: slot.counsellor_id,
            recipientRole: 'counsellor',
            type: 'booking_created',
            content: `New ${slot.mode} counselling session booked for ${slot.slot_date} at ${slot.slot_start}.`,
            metadata: { booking_id: booking.id, slot_id: slotId, student_id: studentId },
        });

        return {
            booking,
            slot,
        };
    } catch (err) {
        await client.query('ROLLBACK');
        throw err;
    } finally {
        client.release();
    }
}

/**
 * Get student's bookings (joined with slot data).
 */
// export async function getMyBookingsService(
//   studentId,
//   { limit = 20, offset = 0 } = {}
// ) {
//   // Correct method (mongoose-style)
//   const user = await Student.findById(studentId);

//   // Optional: handle case where student doesn't exist
//   if (!user) {
//     throw new Error('Student not found');
//   }

//   const result = await query(
//     `SELECT 
//         b.*, 
//         s.counsellor_id, 
//         s.slot_date, 
//         s.slot_start, 
//         s.slot_end, 
//         s.mode
//      FROM slot_bookings b
//      JOIN counsellor_slots s 
//        ON b.slot_id = s.id
//      WHERE b.student_id = $1
//      ORDER BY s.slot_date DESC, s.slot_start DESC
//      LIMIT $2 OFFSET $3`,
//     [studentId, limit, offset]
//   );

//   return { bookings: result.rows };
// }
/**
 * Get student's bookings (joined with slot data).
 */
export async function getMyBookingsService(
  studentId,
  { limit = 20, offset = 0 } = {}
) {
  const user = await Student.findOne({ student_id: studentId }).select('_id student_id').lean();
  if (!user) {
    throw new ApiError(404, 'Student not found');
  }

  const result = await query(
    `SELECT 
        b.*, 
        s.counsellor_id, 
        s.slot_date, 
        s.slot_start, 
        s.slot_end, 
        s.mode
     FROM slot_bookings b
     JOIN counsellor_slots s 
       ON b.slot_id = s.id
     WHERE b.student_id = $1
     ORDER BY s.slot_date DESC, s.slot_start DESC
     LIMIT $2 OFFSET $3`,
    [studentId, limit, offset]
  );

  return { bookings: result.rows };
}

/**
 * Get booking by ID with ownership check.
 */
export async function getBookingByIdService(bookingId, userId, role) {
    const result = await query(
        `SELECT b.*, s.counsellor_id, s.slot_date, s.slot_start, s.slot_end, s.mode
         FROM slot_bookings b
         JOIN counsellor_slots s ON b.slot_id = s.id
         WHERE b.id = $1`,
        [bookingId]
    );

    if (result.rows.length === 0) {
        throw new ApiError(404, 'Booking not found');
    }

    const booking = result.rows[0];

    // Ownership: students see only their own, counsellors see their slots
    if (role === 'student' && booking.student_id !== userId) {
        throw new ApiError(403, 'Access denied');
    }
    if (role === 'counsellor' && booking.counsellor_id !== userId) {
        throw new ApiError(403, 'Access denied');
    }

    return booking;
}

/**
 * Cancel a booking — TRANSACTIONAL (free up the slot).
 */
export async function cancelBookingService(bookingId, userId, role, cancelReason) {
    const client = await pool.connect();

    try {
        await client.query('BEGIN');

        const bookingResult = await client.query(
            `SELECT * FROM slot_bookings WHERE id = $1 FOR UPDATE`,
            [bookingId]
        );

        if (bookingResult.rows.length === 0) {
            throw new ApiError(404, 'Booking not found');
        }

        const booking = bookingResult.rows[0];

        if (booking.status === 'cancelled') {
            throw new ApiError(400, 'Booking is already cancelled');
        }
        if (booking.status === 'completed') {
            throw new ApiError(400, 'Cannot cancel a completed booking');
        }

        // Ownership check
        if (role === 'student' && booking.student_id !== userId) {
            throw new ApiError(403, 'Access denied');
        }

        // 1. Update booking
        await client.query(
            `UPDATE slot_bookings
             SET status = 'cancelled', cancelled_at = NOW(), cancel_reason = $1, updated_at = NOW()
             WHERE id = $2`,
            [cancelReason || null, bookingId]
        );

        // 2. Free up the slot
        await client.query(
            `UPDATE counsellor_slots SET is_booked = FALSE, updated_at = NOW() WHERE id = $1`,
            [booking.slot_id]
        );

        await client.query('COMMIT');

        return { message: 'Booking cancelled, slot freed' };
    } catch (err) {
        await client.query('ROLLBACK');
        throw err;
    } finally {
        client.release();
    }
}

/**
 * Update booking status (completed, no_show).
 */
export async function updateBookingStatusService(bookingId, newStatus) {
    const validStatuses = ['completed', 'no_show'];
    if (!validStatuses.includes(newStatus)) {
        throw new ApiError(400, `Invalid status: ${newStatus}. Valid: ${validStatuses.join(', ')}`);
    }

    const result = await query(
        `UPDATE slot_bookings
         SET status = $1, updated_at = NOW()
         WHERE id = $2 AND status = 'confirmed'
         RETURNING *`,
        [newStatus, bookingId]
    );

    if (result.rows.length === 0) {
        throw new ApiError(404, 'Booking not found or not in confirmed status');
    }

    return result.rows[0];
}

/**
 * Add counsellor notes to a booking.
 */
export async function addCounsellorNotesService(bookingId, notes, counsellorId) {
    // Verify the booking belongs to this counsellor's slot
    const checkResult = await query(
        `SELECT b.id FROM slot_bookings b
         JOIN counsellor_slots s ON b.slot_id = s.id
         WHERE b.id = $1 AND s.counsellor_id = $2`,
        [bookingId, counsellorId]
    );

    if (checkResult.rows.length === 0) {
        throw new ApiError(403, 'This booking does not belong to your slot');
    }

    const result = await query(
        `UPDATE slot_bookings
         SET counsellor_notes = $1, updated_at = NOW()
         WHERE id = $2
         RETURNING *`,
        [notes, bookingId]
    );

    return result.rows[0];
}
