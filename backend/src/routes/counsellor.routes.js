import { Router } from 'express';
import {
    getProfile,
    updateProfile,
    toggleAvailability,
    createSlot,
    getMySlots,
    updateSlot,
    deleteSlot,
    getMyBookings,
    getAssignedStudents,
    getCaseNotes,
    createCaseNote,
    updateCaseNote,
    deleteCaseNote,
    getAvailableCounsellors,
    getCounsellorById,
} from '../controllers/counsellor.controller.js';
import { getStudentById } from '../controllers/student.controller.js';
import { verifyJWT } from '../middleware/auth.middleware.js';
import { requireRole } from '../middleware/role.middleware.js';

const router = Router();

// ─── Counsellor-only routes (static paths BEFORE :id) ───
router.get('/profile', verifyJWT, requireRole('counsellor'), getProfile);
router.put('/profile', verifyJWT, requireRole('counsellor'), updateProfile);
router.patch('/availability', verifyJWT, requireRole('counsellor'), toggleAvailability);

// Slot management (Postgres)
router.post('/slots', verifyJWT, requireRole('counsellor'), createSlot);
router.get('/slots', verifyJWT, requireRole('counsellor'), getMySlots);

// Bookings & students
router.get('/bookings', verifyJWT, requireRole('counsellor'), getMyBookings);
router.get('/assigned-students', verifyJWT, requireRole('counsellor'), getAssignedStudents);

// Case Notes
router.get('/notes', verifyJWT, requireRole('counsellor'), getCaseNotes);
router.post('/notes', verifyJWT, requireRole('counsellor'), createCaseNote);
router.put('/notes/:noteId', verifyJWT, requireRole('counsellor'), updateCaseNote);
router.delete('/notes/:noteId', verifyJWT, requireRole('counsellor'), deleteCaseNote);

// ─── Public-ish (any authenticated — param route LAST) ───
router.get('/available', verifyJWT, getAvailableCounsellors);

router.put('/slots/:slotId', verifyJWT, requireRole('counsellor'), updateSlot);
router.delete('/slots/:slotId', verifyJWT, requireRole('counsellor'), deleteSlot);
router.get('/:id', verifyJWT, getCounsellorById);
router.get('/student/:id', verifyJWT, requireRole('student', 'counsellor', 'admin'), getStudentById);

export default router;
