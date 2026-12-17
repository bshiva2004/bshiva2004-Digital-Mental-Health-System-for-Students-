import { createContext, useContext, useState, useEffect } from 'react';
import { loginByRole, logoutUser as logoutApi } from '../services/authService';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [role, setRole] = useState(null);
    const [language, setLanguage] = useState('en'); // default here
    const [loading, setLoading] = useState(true);

    // Restore from localStorage
    useEffect(() => {
        const savedUser = localStorage.getItem('user');
        const savedRole = localStorage.getItem('role');
        const savedLanguage = localStorage.getItem('language');
        const savedToken = localStorage.getItem('accessToken');

        if (savedUser && savedRole && savedToken) {
            try {
                const parsedUser = JSON.parse(savedUser);
                setUser(parsedUser);
                setRole(savedRole);
                setLanguage(savedLanguage ?? 'en'); // safer fallback
            } catch {
                localStorage.clear();
            }
        }
        setLoading(false);
    }, []);

    const login = async (email, password, loginRole) => {
        const loginFn = loginByRole[loginRole];
        if (!loginFn) throw new Error(`Unknown role: ${loginRole}`);

        const res = await loginFn(email, password);
        const data = res.data?.data;

        let effectiveRole = loginRole;
        const userRoles = data.user?.roles || [];

        if (loginRole === 'student' && userRoles.includes('peer')) {
            effectiveRole = 'peer';
        }

        // ✅ Resolve language properly
        const resolvedLanguage = data.user?.preferred_language ?? 'en';

        // Store
        if (data?.accessToken) {
            localStorage.setItem('accessToken', data.accessToken);
        }
        localStorage.setItem('user', JSON.stringify(data.user));
        localStorage.setItem('role', effectiveRole);
        localStorage.setItem('language', resolvedLanguage);

        // ✅ Sync state (THIS WAS MISSING)
        setUser(data.user);
        setRole(effectiveRole);
        setLanguage(resolvedLanguage);

        return { ...data, effectiveRole };
    };

    const logout = async () => {
        try {
            await logoutApi();
        } catch { }

        localStorage.removeItem('accessToken');
        localStorage.removeItem('user');
        localStorage.removeItem('role');
        localStorage.removeItem('language');

        setUser(null);
        setRole(null);
        setLanguage('en'); // reset
    };

    const value = {
        user,
        role,
        loading,
        language,
        isAuthenticated: !!user,
        login,
        logout,
        setUser,
        setLanguage, // optional but useful
    };

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const ctx = useContext(AuthContext);
    if (!ctx) throw new Error('useAuth must be used within AuthProvider');
    return ctx;
}