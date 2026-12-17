import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000/api';

const api = axios.create({
    baseURL: API_BASE,
    withCredentials: true,    // sends cookies (JWT signed cookies)
    headers: {
        'Content-Type': 'application/json',
    },
});

// ─── Request interceptor: attach token from localStorage as fallback ───
api.interceptors.request.use((config) => {
    const token = localStorage.getItem('accessToken');
    if (token && !config.headers.authorization) {
        config.headers.authorization = `Bearer ${token}`;
    }
    return config;
});

// ─── Response interceptor: handle 401 (expired token) ───
api.interceptors.response.use(
    (response) => response,
    async (error) => {
        const originalRequest = error.config;
        const url = originalRequest?.url || '';

        // Never intercept 401 from login/register/refresh endpoints — let the form display the error
        if (url.includes('/auth/')) {
            return Promise.reject(error);
        }

        // If 401 and not already retrying → try refresh
        if (error.response?.status === 401 && !originalRequest._retry) {
            originalRequest._retry = true;

            try {
                const res = await axios.post(`${API_BASE}/auth/refresh`, {}, {
                    withCredentials: true,
                });

                const newToken = res.data?.data?.accessToken;
                if (newToken) {
                    localStorage.setItem('accessToken', newToken);
                    originalRequest.headers.authorization = `Bearer ${newToken}`;
                    return api(originalRequest);
                }
            } catch (refreshErr) {
                // Refresh also failed → logout
                localStorage.removeItem('accessToken');
                localStorage.removeItem('user');
                localStorage.removeItem('role');
                if (window.location.pathname !== '/login') {
                    window.location.href = '/login';
                }
                return Promise.reject(refreshErr);
            }
        }

        return Promise.reject(error);
    }
);

export default api;
