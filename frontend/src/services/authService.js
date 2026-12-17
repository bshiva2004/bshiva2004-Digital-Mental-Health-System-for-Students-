import api from '../api/axios';

// ─── Login (role-specific routes) ───

export const loginStudent = (email, password) =>
    api.post('/auth/student/login', { email, password });

export const loginPeer = (email, password) =>
    api.post('/auth/peer/login', { email, password });

export const loginCounsellor = (email, password) =>
    api.post('/auth/counsellor/login', { email, password });

export const loginAdmin = (email, password) =>
    api.post('/auth/admin/login', { email, password });

// Map for convenience
export const loginByRole = {
    student: loginStudent,
    peer: loginPeer,
    counsellor: loginCounsellor,
    admin: loginAdmin,
};

// ─── Register (role-specific routes) ───

export const registerStudent = (data) =>
    api.post('/auth/student/register', data);

export const registerCounsellor = (data) =>
    api.post('/auth/counsellor/register', data);

export const registerAdmin = (data) =>
    api.post('/auth/admin/register', data);

// ─── Token / Session ───

export const refreshToken = () =>
    api.post('/auth/refresh');

export const logoutUser = () =>
    api.post('/auth/logout');

export const getCurrentUser = () =>
    api.get('/auth/me');
