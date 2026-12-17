import { Router } from 'express';
import {
    createSession,
    getMySessions,
    getSessionById,
    sendMessage,
    closeSession,
    escalateSession,
    getCounsellorSessions,
} from '../controllers/chat.controller.js';
import { verifyJWT } from '../middleware/auth.middleware.js';
import { requireRole } from '../middleware/role.middleware.js';

const router = Router();

router.use(verifyJWT);

// Create session — student initiates chat with peer/counsellor/chatbot
router.post('/sessions', requireRole('student'), createSession);

// List sessions — student sees their own sessions
router.get('/sessions', requireRole('student'), getMySessions);

// List sessions - counsellor sees their assigned sessions
router.get('/sessions/counsellor', requireRole('counsellor'), getCounsellorSessions);

// Single session with messages — any participant (ownership check in service)
router.get('/sessions/:sessionId', getSessionById);

// Send message — any participant
router.post('/sessions/:sessionId/messages', sendMessage);

// Close session — any participant
router.patch('/sessions/:sessionId/close', closeSession);

// Escalate session — student (self) or peer (observed distress)
router.patch('/sessions/:sessionId/escalate', requireRole('student', 'peer'), escalateSession);

export default router;
