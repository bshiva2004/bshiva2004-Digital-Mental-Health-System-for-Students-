import { Router } from 'express';
import {
    registerAsPeer,
    getPeerProfile,
    updatePeerProfile,
    getAssignedStudents,
    getPeerSessions,
    flagMessage,
} from '../controllers/peer.controller.js';
import { verifyJWT } from '../middleware/auth.middleware.js';
import { requireRole } from '../middleware/role.middleware.js';

const router = Router();

router.use(verifyJWT);

// NOTE: No self-register — admin promotes student to peer via POST /api/admin/peers

// Peer-only routes
router.get('/profile', requireRole('peer'), getPeerProfile);
router.put('/profile', requireRole('peer'), updatePeerProfile);
router.get('/assigned-students', requireRole('peer'), getAssignedStudents);
router.get('/sessions', requireRole('peer'), getPeerSessions);
router.patch('/sessions/:sessionId/messages/:messageId/flag', requireRole('peer'), flagMessage);

export default router;
