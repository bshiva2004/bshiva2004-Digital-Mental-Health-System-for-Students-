import { ApiError } from '../utils/ApiError.js';

/**
 * Factory middleware — restricts route to specific roles.
 * Supports multi-role students (e.g., a student who is also a peer).
 *
 * Usage: router.get('/admin-only', verifyJWT, requireRole('admin'), handler);
 *        router.get('/staff', verifyJWT, requireRole('admin', 'counsellor'), handler);
 *        router.get('/peer-only', verifyJWT, requireRole('peer'), handler);
 */
export const requireRole = (...allowedRoles) => {
    return (req, _res, next) => {
        // Primary check: JWT role (set by auth middleware)
        if (allowedRoles.includes(req.userRole)) {
            return next();
        }

        // Secondary check: student's roles array (supports multi-role like student+peer)
        // This allows a student logged in as 'student' to also access 'peer' endpoints
        // if their roles array includes 'peer'
        if (req.user?.roles && allowedRoles.some(role => req.user.roles.includes(role))) {
            return next();
        }

        throw new ApiError(403, `Access denied. Required role(s): ${allowedRoles.join(', ')}`);
    };
};
