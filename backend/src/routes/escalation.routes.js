import { Router } from 'express';
import {
    createEscalation,
    getEscalations,
    getMyEscalations,
    getEscalationById,
    assignEscalationCounsellor,
    updateEscalationStatus,
    resolveEscalation,
} from '../controllers/escalation.controller.js';
import { verifyJWT } from '../middleware/auth.middleware.js';
import { requireRole } from '../middleware/role.middleware.js';

const router = Router();

router.use(verifyJWT);

// Student / Peer referrals
router.get('/my', requireRole('student', 'peer'), getMyEscalations);

// Create (internal use — triggered by chatbot/peer/auto)
router.post('/', requireRole('student', 'peer', 'counsellor', 'admin'), createEscalation);

// Admin / Counsellor
router.get('/', requireRole('admin', 'counsellor'), getEscalations);
router.get('/:escalationId', requireRole('admin', 'counsellor'), getEscalationById);
router.patch('/:escalationId/assign', requireRole('admin', 'counsellor'), assignEscalationCounsellor);
router.patch('/:escalationId/status', requireRole('admin', 'counsellor'), updateEscalationStatus);
router.patch('/:escalationId/resolve', requireRole('admin', 'counsellor'), resolveEscalation);

export default router;
