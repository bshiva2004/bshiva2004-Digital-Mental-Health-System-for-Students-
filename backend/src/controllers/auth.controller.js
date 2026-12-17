import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { ApiError } from '../utils/ApiError.js';
import { setAuthCookies, clearAuthCookies } from '../utils/jwt.js';
import {
    registerStudentService,
    registerCounsellorService,
    registerAdminService,
    loginUserService,
    refreshTokenService,
} from '../services/auth.service.js';

// @desc    Register a new student
// @route   POST /api/auth/student/register
// @access  Public
export const registerStudent = asyncHandler(async (req, res) => {
    const { name, email, password, phone, roll_number, department, year_of_study, gender, preferred_language, institution_id } = req.body;

    if (!name || !email || !password || !institution_id) {
        throw new ApiError(400, 'name, email, password, and institution_id are required');
    }

    const { user, accessToken, refreshToken } = await registerStudentService({
        name, email, password, phone, roll_number, department,
        year_of_study, gender, preferred_language, institution_id,
    });

    setAuthCookies(res, accessToken, refreshToken);

    res.status(201).json(new ApiResponse(201, {
        user,
        accessToken,
    }, 'Student registered successfully'));
});

// @desc    Register a new counsellor
// @route   POST /api/auth/counsellor/register
// @access  Public
export const registerCounsellor = asyncHandler(async (req, res) => {
    const { name, email, password, phone, employee_id, institution_id, specialization, languages, qualifications, max_slots_per_day, profile_bio } = req.body;

    if (!name || !email || !password || !phone || !institution_id) {
        throw new ApiError(400, 'name, email, password, phone, and institution_id are required');
    }

    const { user, accessToken, refreshToken } = await registerCounsellorService({
        name, email, password, phone, employee_id, institution_id,
        specialization, languages, qualifications, max_slots_per_day, profile_bio,
    });

    setAuthCookies(res, accessToken, refreshToken);
    // console.log("you are : ", req.userRole);
    res.status(201).json(new ApiResponse(201, { user, accessToken }, 'Counsellor registered successfully'));
});

// @desc    Register a new admin
// @route   POST /api/auth/admin/register
// @access  Public
export const registerAdmin = asyncHandler(async (req, res) => {
    const { name, email, password, institution_id, role, permissions } = req.body;

    if (!name || !email || !password || !institution_id) {
        throw new ApiError(400, 'name, email, password, and institution_id are required');
    }

    const { user, accessToken, refreshToken } = await registerAdminService({
        name, email, password, institution_id, role, permissions,
    });

    setAuthCookies(res, accessToken, refreshToken);

    res.status(201).json(new ApiResponse(201, { user, accessToken }, 'Admin registered successfully'));
});

// @desc    Student login
// @route   POST /api/auth/student/login
// @access  Public
export const loginStudent = asyncHandler(async (req, res) => {
    const { email, password } = req.body;

    if (!email || !password) {
        throw new ApiError(400, 'Email and password are required');
    }

    const { user, accessToken, refreshToken } = await loginUserService('student', email, password);
    setAuthCookies(res, accessToken, refreshToken);
    console.log("user at auth controller near login: ", user);
    console.log("role at auth controller near login: ", req.userRole);

    res.status(200).json(new ApiResponse(200, {
        user,
        accessToken,
    }, 'Login successful'));
});

// @desc    Peer login (student with peer role)
// @route   POST /api/auth/peer/login
// @access  Public
export const loginPeer = asyncHandler(async (req, res) => {
    const { email, password } = req.body;

    if (!email || !password) {
        throw new ApiError(400, 'Email and password are required');
    }

    // loginUserService('peer', ...) resolves to Student model and validates roles.includes('peer')
    const { user, accessToken, refreshToken } = await loginUserService('peer', email, password);
    setAuthCookies(res, accessToken, refreshToken);

    res.status(200).json(new ApiResponse(200, { user, accessToken }, 'Peer login successful'));
});

// @desc    Counsellor login
// @route   POST /api/auth/counsellor/login
// @access  Public
export const loginCounsellor = asyncHandler(async (req, res) => {
    const { email, password } = req.body;

    if (!email || !password) {
        throw new ApiError(400, 'Email and password are required');
    }

    const { user, accessToken, refreshToken } = await loginUserService('counsellor', email, password);
    setAuthCookies(res, accessToken, refreshToken);

    res.status(200).json(new ApiResponse(200, { user, accessToken }, 'Login successful'));
});

// @desc    Admin login
// @route   POST /api/auth/admin/login
// @access  Public
export const loginAdmin = asyncHandler(async (req, res) => {
    const { email, password } = req.body;

    if (!email || !password) {
        throw new ApiError(400, 'Email and password are required');
    }

    const { user, accessToken, refreshToken } = await loginUserService('admin', email, password);
    setAuthCookies(res, accessToken, refreshToken);

    res.status(200).json(new ApiResponse(200, { user, accessToken }, 'Login successful'));
});

// @desc    Logout (clear cookies)
// @route   POST /api/auth/logout
// @access  Any authenticated
export const logout = asyncHandler(async (req, res) => {
    clearAuthCookies(res);
    res.status(200).json(new ApiResponse(200, null, 'Logged out successfully'));
});

// @desc    Refresh access token using refresh token
// @route   POST /api/auth/refresh
// @access  Public (needs valid refresh cookie)
export const refreshAccessToken = asyncHandler(async (req, res) => {
    const token = req.signedCookies?.RefreshToken || req.body?.refreshToken;

    const { accessToken, user, role } = await refreshTokenService(token);
    setAuthCookies(res, accessToken, null); // only refresh the access token cookie

    res.status(200).json(new ApiResponse(200, {
        user,
        role,
        accessToken,
    }, 'Token refreshed'));
});

// @desc    Get current authenticated user profile
// @route   GET /api/auth/me
// @access  Any authenticated
export const getCurrentUser = asyncHandler(async (req, res) => {
    res.status(200).json(new ApiResponse(200, {
        user: req.user,
        role: req.userRole,
    }, 'Current user'));
});
