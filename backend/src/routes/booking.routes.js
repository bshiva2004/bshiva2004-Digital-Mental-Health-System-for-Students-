import { Router } from 'express';
import {
    getAvailableSlots,
    createBooking,
    getMyBookings,
    getBookingById,
    cancelBooking,
    updateBookingStatus,
    addCounsellorNotes,
} from '../controllers/booking.controller.js';
import { verifyJWT } from '../middleware/auth.middleware.js';
import { requireRole } from '../middleware/role.middleware.js';

const router = Router();

// All routes require auth
router.use(verifyJWT);

// Student / Peer routes (peer IS a student)
router.get('/available-slots', requireRole('student', 'peer'), getAvailableSlots);
router.post('/', requireRole('student', 'peer'), createBooking);
router.get('/my', requireRole('student', 'peer'), getMyBookings);

// Shared
router.get('/:bookingId', getBookingById);

// Student / Counsellor
router.patch('/:bookingId/cancel', requireRole('student', 'counsellor'), cancelBooking);

// Counsellor / Admin
router.patch('/:bookingId/status', requireRole('counsellor', 'admin'), updateBookingStatus);
router.patch('/:bookingId/notes', requireRole('counsellor'), addCounsellorNotes);

export default router;
