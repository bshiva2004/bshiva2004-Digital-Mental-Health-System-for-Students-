import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

/**
 * PrivateRoute — requires authentication.
 * allowedRoles: array of roles that can access this route.
 * e.g., <PrivateRoute allowedRoles={['student', 'peer']}>
 */
export function PrivateRoute({ children, allowedRoles = [] }) {
    const { isAuthenticated, role, loading } = useAuth();
    const location = useLocation();

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-screen">
                <div className="animate-spin w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full" />
            </div>
        );
    }

    if (!isAuthenticated) {
        return <Navigate to="/login" state={{ from: location }} replace />;
    }

    // Role check — if allowedRoles is empty, any authenticated user can access
    if (allowedRoles.length > 0 && !allowedRoles.includes(role)) {
        return <Navigate to="/unauthorized" replace />;
    }

    return children;
}

/**
 * GuestRoute — only for NOT authenticated users (login, register pages).
 * Redirects to dashboard if already logged in.
 */
export function GuestRoute({ children }) {
    const { isAuthenticated, role, loading } = useAuth();

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-screen">
                <div className="animate-spin w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full" />
            </div>
        );
    }

    if (isAuthenticated) {
        // Redirect to role-specific home
        const homeMap = {
            student: '/student',
            peer: '/peer',
            counsellor: '/counsellor',
            admin: '/admin',
        };
        return <Navigate to={homeMap[role] || '/student'} replace />;
    }

    return children;
}
