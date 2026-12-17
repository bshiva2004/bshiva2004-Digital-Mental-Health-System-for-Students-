import { Router } from 'express';
import {
    getProfile,
    updateProfile,
    getEmergencyContacts,
    addEmergencyContact,
    removeEmergencyContact,
    deactivateAccount,
    getMyProgress,
} from '../controllers/student.controller.js';
import { verifyJWT } from '../middleware/auth.middleware.js';
import { requireRole } from '../middleware/role.middleware.js';

const router = Router();

// All routes require student/peer auth
router.use(verifyJWT, requireRole('student', 'peer'));

router.get('/profile', getProfile);
router.put('/profile', updateProfile);
router.get('/progress', getMyProgress);
router.get('/emergency-contacts', getEmergencyContacts);
router.post('/emergency-contacts', addEmergencyContact);
router.delete('/emergency-contacts/:contactId', removeEmergencyContact);
router.patch('/deactivate', deactivateAccount);

export default router;
