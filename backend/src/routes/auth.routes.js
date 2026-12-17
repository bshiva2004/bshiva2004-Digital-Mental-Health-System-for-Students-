import { Router } from 'express';
import {
    registerStudent,
    registerCounsellor,
    registerAdmin,
    loginStudent,
    loginPeer,
    loginCounsellor,
    loginAdmin,
    logout,
    refreshAccessToken,
    getCurrentUser,
} from '../controllers/auth.controller.js';
import { verifyJWT } from '../middleware/auth.middleware.js';

const router = Router();

// Public — Register (no peer register — admin promotes student to peer)
router.post('/student/register', registerStudent);
router.post('/counsellor/register', registerCounsellor);
router.post('/admin/register', registerAdmin);

// Public — Login
router.post('/student/login', loginStudent);    // student login
router.post('/peer/login', loginPeer);          // peer login (same Student model, validates peer role)
router.post('/counsellor/login', loginCounsellor);
router.post('/admin/login', loginAdmin);
router.post('/refresh', refreshAccessToken);

// Authenticated
router.post('/logout', verifyJWT, logout);
router.get('/me', verifyJWT, getCurrentUser);

export default router;
