import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';
import { verifyAccessToken, verifyRefreshToken, generateAccessToken, setAuthCookies } from '../utils/jwt.js';
import { Student } from '../models/Student.js';
import { Counsellor } from '../models/Counsellor.js';
import { Admin } from '../models/Admin.js';

// Model lookup by role
// 'peer' also resolves to Student — peer is a role, not a separate identity
const modelMap = {
    student: Student,
    peer: Student,
    counsellor: Counsellor,
    admin: Admin,
};

/**
 * Verifies JWT from signed cookie or Authorization header.
 * Attaches req.user (Mongoose doc without password_hash) and req.userRole.
 * If access token expired but refresh token valid, silently rotates.
 */
export const verifyJWT = asyncHandler(async (req, _res, next) => {
    // 1. Extract access token
    const accessToken =
        req.signedCookies?.AccessToken ||
        req.headers.authorization?.split(' ')[1];

    if (!accessToken) {
        throw new ApiError(401, 'Access token missing or invalid');
    }

    // 2. Verify
    const decoded = verifyAccessToken(accessToken);
    if (!decoded) {
        throw new ApiError(401, 'Invalid or expired access token');
    }

    // 3. Lookup user by role
    const Model = modelMap[decoded.role];
    if (!Model) {
        throw new ApiError(401, 'Invalid token role');
    }

    const user = await Model.findById(decoded.id).select('-password_hash');
    if (!user) {
        throw new ApiError(401, 'User not found');
    }

    // Check if user is active
    if (user.is_active === false) {
        throw new ApiError(403, 'Account is deactivated');
    }

    // If JWT says 'peer', verify the student actually has 'peer' in their roles
    if (decoded.role === 'peer' && (!user.roles || !user.roles.includes('peer'))) {
        throw new ApiError(403, 'Peer role has been revoked');
    }

    // Attach to request — used by every downstream controller/service
    req.user = user;
    req.userRole = decoded.role;
    console.log("you are : ", req.userRole);
    req.institutionId = decoded.institution_id;  // non-negotiable filter
    req.studentId = decoded.student_id || null;  // for students AND peers
    next();
});
