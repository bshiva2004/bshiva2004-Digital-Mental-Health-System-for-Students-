import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { ApiError } from '../utils/ApiError.js';
import {
    getDashboardStatsService,
    getWeeklySummaryService,
    getSeverityTrendsService,
    getAllStudentsService,
    getAllCounsellorsService,
    getAllPeersService,
    createCounsellorByAdminService,
    createAdminByAdminService,
    createPeerByAdminService,
    assignPeerService,
    toggleUserActiveService,
    deleteUserService,
    getAllEscalationsAdminService,
    getAllBookingsAdminService,
    getAllQuestionnairesAdminService,
    createQuestionnaireAdminService,
    updateQuestionnaireAdminService,
    deleteQuestionnaireAdminService,
    getSystemStatusService,
} from '../services/admin.service.js';

// ─── Dashboard & Analytics ───

// @desc    Get dashboard stats (counts, severity breakdown, recent escalations)
// @route   GET /api/admin/dashboard
// @access  Admin
export const getDashboardStats = asyncHandler(async (req, res) => {
    const stats = await getDashboardStatsService(req.institutionId);
    res.status(200).json(new ApiResponse(200, stats, 'Dashboard stats'));
});

// @desc    Get weekly assessment summary (Postgres view)
// @route   GET /api/admin/analytics/weekly
// @access  Admin
export const getWeeklySummary = asyncHandler(async (req, res) => {
    const { weeks } = req.query;
    const data = await getWeeklySummaryService(req.institutionId, {
        weeks: weeks ? parseInt(weeks, 10) : 12,
    });
    res.status(200).json(new ApiResponse(200, data, 'Weekly assessment summary'));
});

// @desc    Get severity trends over time
// @route   GET /api/admin/analytics/trends
// @access  Admin
export const getSeverityTrends = asyncHandler(async (req, res) => {
    const { days } = req.query;
    const data = await getSeverityTrendsService(req.institutionId, {
        days: days ? parseInt(days, 10) : 30,
    });
    res.status(200).json(new ApiResponse(200, data, 'Severity trends'));
});

// ─── User Management ───

// @desc    List all students (with optional filters)
// @route   GET /api/admin/students
// @access  Admin
export const getAllStudents = asyncHandler(async (req, res) => {
    const { department, severity, search, limit, offset } = req.query;
    const result = await getAllStudentsService(req.institutionId, {
        department,
        severity,
        search,
        limit: limit ? parseInt(limit, 10) : 20,
        offset: offset ? parseInt(offset, 10) : 0,
    });
    res.status(200).json(new ApiResponse(200, result, 'All students'));
});

// @desc    List all counsellors
// @route   GET /api/admin/counsellors
// @access  Admin
export const getAllCounsellors = asyncHandler(async (req, res) => {
    const counsellors = await getAllCounsellorsService(req.institutionId);
    res.status(200).json(new ApiResponse(200, counsellors, 'All counsellors'));
});

// @desc    List all peers
// @route   GET /api/admin/peers
// @access  Admin
export const getAllPeers = asyncHandler(async (req, res) => {
    const peers = await getAllPeersService(req.institutionId);
    res.status(200).json(new ApiResponse(200, peers, 'All peers'));
});

// @desc    Create a new counsellor account
// @route   POST /api/admin/counsellors
// @access  Admin
export const createCounsellor = asyncHandler(async (req, res) => {
    const { name, email, password, phone, employee_id, specialization, languages, qualifications, max_slots_per_day, profile_bio } = req.body;

    if (!name || !email || !password || !phone) {
        throw new ApiError(400, 'name, email, password, and phone are required');
    }

    const counsellor = await createCounsellorByAdminService({
        name, email, password, phone, employee_id,
        institution_id: req.institutionId,
        specialization, languages, qualifications, max_slots_per_day, profile_bio,
    });

    res.status(201).json(new ApiResponse(201, counsellor, 'Counsellor created'));
});

// @desc    Create a new admin account
// @route   POST /api/admin/admins
// @access  Super Admin
export const createAdmin = asyncHandler(async (req, res) => {
    const { name, email, password, role, permissions } = req.body;

    if (!name || !email || !password) {
        throw new ApiError(400, 'name, email, and password are required');
    }

    // req.user.role comes from Mongo admin doc
    const admin = await createAdminByAdminService(
        { name, email, password, institution_id: req.institutionId, role, permissions },
        req.user.role // 'super_admin' check happens in service
    );

    res.status(201).json(new ApiResponse(201, admin, 'Admin created'));
});

// @desc    Promote a student to peer
// @route   POST /api/admin/peers
// @access  Admin
export const createPeer = asyncHandler(async (req, res) => {
    const { student_id, languages_spoken } = req.body;

    if (!student_id) {
        throw new ApiError(400, 'student_id is required');
    }

    const student = await createPeerByAdminService({
        student_id,
        institution_id: req.institutionId,
        languages_spoken,
    });

    res.status(201).json(new ApiResponse(201, student, 'Student promoted to peer'));
});

// @desc    Assign a peer to a student
// @route   PATCH /api/admin/students/:studentId/assign-peer
// @access  Admin
export const assignPeer = asyncHandler(async (req, res) => {
    const { peer_id } = req.body;

    if (!peer_id) {
        throw new ApiError(400, 'peer_id is required');
    }

    const student = await assignPeerService(req.params.studentId, peer_id, req.institutionId);
    res.status(200).json(new ApiResponse(200, student, 'Peer assigned to student'));
});

// @desc    Assign a counsellor to a student (session-based — no permanent assignment)
// @route   PATCH /api/admin/students/:studentId/assign-counsellor
// @access  Admin
export const assignCounsellor = asyncHandler(async (req, res) => {
    // In our architecture, counsellor assignment is session-based via bookings,
    // not a permanent field. This endpoint is kept for backward compat but
    // admins should use the booking system instead.
    throw new ApiError(400,
        'Counsellor assignment is session-based. Use the booking system to assign a counsellor to a student via slot booking.'
    );
});

// @desc    Activate a user account
// @route   PATCH /api/admin/users/:userId/activate
// @access  Admin
export const activateUser = asyncHandler(async (req, res) => {
    const { role } = req.body;

    if (!role) {
        throw new ApiError(400, 'role is required (student, counsellor, peer, admin)');
    }

    const user = await toggleUserActiveService(req.params.userId, role, true, req.institutionId);
    res.status(200).json(new ApiResponse(200, user, 'User activated'));
});

// @desc    Deactivate a user account
// @route   PATCH /api/admin/users/:userId/deactivate
// @access  Admin
export const deactivateUser = asyncHandler(async (req, res) => {
    const { role } = req.body;

    if (!role) {
        throw new ApiError(400, 'role is required (student, counsellor, peer, admin)');
    }

    const user = await toggleUserActiveService(req.params.userId, role, false, req.institutionId);
    res.status(200).json(new ApiResponse(200, user, 'User deactivated'));
});

// @desc    Delete a user account
// @route   DELETE /api/admin/users/:userId
// @access  Admin
export const deleteUser = asyncHandler(async (req, res) => {
    const { role } = req.body;

    if (!role) {
        throw new ApiError(400, 'role is required (student, counsellor, peer, admin)');
    }

    const result = await deleteUserService(req.params.userId, role, req.institutionId);
    res.status(200).json(new ApiResponse(200, result, 'User deleted'));
});

// ─── Escalation Management ───

// @desc    Get all escalations (filterable by status, severity)
// @route   GET /api/admin/escalations
// @access  Admin
export const getAllEscalations = asyncHandler(async (req, res) => {
    const { status, severity_level, limit, offset } = req.query;
    const result = await getAllEscalationsAdminService(req.institutionId, {
        status,
        severity_level: severity_level ? parseInt(severity_level, 10) : undefined,
        limit: limit ? parseInt(limit, 10) : 30,
        offset: offset ? parseInt(offset, 10) : 0,
    });
    res.status(200).json(new ApiResponse(200, result, 'All escalations'));
});

// ─── Booking Oversight ───

// @desc    Get all bookings across all counsellors
// @route   GET /api/admin/bookings
// @access  Admin
export const getAllBookings = asyncHandler(async (req, res) => {
    const { status, counsellor_id, limit, offset } = req.query;
    const result = await getAllBookingsAdminService(req.institutionId, {
        status,
        counsellor_id,
        limit: limit ? parseInt(limit, 10) : 30,
        offset: offset ? parseInt(offset, 10) : 0,
    });
    res.status(200).json(new ApiResponse(200, result, 'All bookings'));
});

// ─── Questionnaires ───

export const getAdminQuestionnaires = asyncHandler(async (_req, res) => {
    const questionnaires = await getAllQuestionnairesAdminService();
    res.status(200).json(new ApiResponse(200, questionnaires, 'Questionnaires retrieved'));
});

export const createAdminQuestionnaire = asyncHandler(async (req, res) => {
    const questionnaire = await createQuestionnaireAdminService(req.body);
    res.status(201).json(new ApiResponse(201, questionnaire, 'Questionnaire created'));
});

export const updateAdminQuestionnaire = asyncHandler(async (req, res) => {
    const questionnaire = await updateQuestionnaireAdminService(req.params.id, req.body);
    res.status(200).json(new ApiResponse(200, questionnaire, 'Questionnaire updated'));
});

export const deleteAdminQuestionnaire = asyncHandler(async (req, res) => {
    const result = await deleteQuestionnaireAdminService(req.params.id);
    res.status(200).json(new ApiResponse(200, result, 'Questionnaire deleted'));
});

// ─── System Monitoring ───

export const getAdminSystemStatus = asyncHandler(async (_req, res) => {
    const status = await getSystemStatusService();
    res.status(200).json(new ApiResponse(200, status, 'System status retrieved'));
});
