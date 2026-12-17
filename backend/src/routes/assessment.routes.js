import { Router } from 'express';
import {
    getAssessmentTools,
    submitAssessment,
    getMyAssessments,
    getLatestAssessment,
    getAssessmentById,
} from '../controllers/assessment.controller.js';
import { verifyJWT } from '../middleware/auth.middleware.js';
import { requireRole } from '../middleware/role.middleware.js';

const router = Router();

router.use(verifyJWT);

// Student / Peer (peer IS a student)
router.get('/tools', requireRole('student', 'peer'), getAssessmentTools);
router.post('/', requireRole('student', 'peer'), submitAssessment);
router.get('/history', requireRole('student', 'peer'), getMyAssessments);
router.get('/latest', requireRole('student', 'peer'), getLatestAssessment);

// Student / Peer / Admin
router.get('/:assessmentId', requireRole('student', 'peer', 'admin'), getAssessmentById);

export default router;
