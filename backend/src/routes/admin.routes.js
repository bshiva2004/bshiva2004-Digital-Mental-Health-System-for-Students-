import { Router } from 'express';
import {
    getDashboardStats,
    getWeeklySummary,
    getSeverityTrends,
    getAllStudents,
    getAllCounsellors,
    getAllPeers,
    createCounsellor,
    createAdmin,
    createPeer,
    assignPeer,
    assignCounsellor,
    activateUser,
    deactivateUser,
    deleteUser,
    getAllEscalations,
    getAllBookings,
    getAdminQuestionnaires,
    createAdminQuestionnaire,
    updateAdminQuestionnaire,
    deleteAdminQuestionnaire,
    getAdminSystemStatus,
} from '../controllers/admin.controller.js';
import { verifyJWT } from '../middleware/auth.middleware.js';
import { requireRole } from '../middleware/role.middleware.js';

const router = Router();

// All admin routes require admin auth
router.use(verifyJWT, requireRole('admin'));

// Dashboard & Analytics
router.get('/dashboard', getDashboardStats);
router.get('/analytics/weekly', getWeeklySummary);
router.get('/analytics/trends', getSeverityTrends);

// User management
router.get('/students', getAllStudents);
router.get('/counsellors', getAllCounsellors);
router.get('/peers', getAllPeers);
router.post('/counsellors', createCounsellor);
router.post('/admins', createAdmin);
router.post('/peers', createPeer);

// Assignments
router.patch('/students/:studentId/assign-peer', assignPeer);
router.patch('/students/:studentId/assign-counsellor', assignCounsellor);

// Activate / Deactivate / Delete
router.patch('/users/:userId/activate', activateUser);
router.patch('/users/:userId/deactivate', deactivateUser);
router.delete('/users/:userId', deleteUser);

// Oversight
router.get('/escalations', getAllEscalations);
router.get('/bookings', getAllBookings);

// Questionnaires
router.get('/questionnaires', getAdminQuestionnaires);
router.post('/questionnaires', createAdminQuestionnaire);
router.put('/questionnaires/:id', updateAdminQuestionnaire);
router.delete('/questionnaires/:id', deleteAdminQuestionnaire);

// System monitoring
router.get('/system-status', getAdminSystemStatus);

export default router;
