import api from '../api/axios';

// ─── Analytics ───
export const getAdminDashboard = () => api.get('/admin/dashboard');

export const getAdminWeeklyAnalytics = (weeks) =>
    api.get('/admin/analytics/weekly', { params: { weeks } });

export const getAdminTrends = (days) =>
    api.get('/admin/analytics/trends', { params: { days } });

// ─── Students ───
export const getStudents = (params = {}) =>
    api.get('/admin/students', { params });

export const searchStudents = (search, limit = 10) =>
    api.get('/admin/students', { params: { search, limit } });

export const assignPeerToStudent = (studentId, peerId) =>
    api.patch(`/admin/students/${studentId}/assign-peer`, { peer_id: peerId });

// ─── Peers ───
export const getPeers = () => api.get('/admin/peers');

export const createPeer = (data) => api.post('/admin/peers', data);

// ─── Counsellors ───
export const getCounsellors = () => api.get('/admin/counsellors');

export const createCounsellor = (data) => api.post('/admin/counsellors', data);

// ─── Escalations ───
export const getEscalations = (params = {}) =>
    api.get('/admin/escalations', { params });

export const assignEscalationCounsellor = (escalationId, counsellorId) =>
    api.patch(`/escalations/${escalationId}/assign`, { counsellor_id: counsellorId });

export const updateEscalationStatusAdmin = (escalationId, status) =>
    api.patch(`/escalations/${escalationId}/status`, { status });

export const resolveEscalationAdmin = (escalationId, resolutionNotes, status = 'resolved') =>
    api.patch(`/escalations/${escalationId}/resolve`, { resolution_notes: resolutionNotes, status });

// ─── Resources & RAG Knowledge Base ───
export const createResourceAdmin = (data) =>
    api.post('/resources', data);

export const updateResourceAdmin = (resourceId, data) =>
    api.put(`/resources/${resourceId}`, data);

export const deleteResourceAdmin = (resourceId) =>
    api.delete(`/resources/${resourceId}`);

export const uploadRagKnowledgePdf = (payload) =>
    api.post('/chatbot-documents/upload', payload);

export const getRagStatus = () =>
    api.get('/chatbot-documents');

// ─── Questionnaires ───
export const getAdminQuestionnaires = () =>
    api.get('/admin/questionnaires');

export const createQuestionnaireAdmin = (data) =>
    api.post('/admin/questionnaires', data);

export const updateQuestionnaireAdmin = (id, data) =>
    api.put(`/admin/questionnaires/${id}`, data);

export const deleteQuestionnaireAdmin = (id) =>
    api.delete(`/admin/questionnaires/${id}`);

// ─── System Monitoring ───
export const getSystemStatusAdmin = () =>
    api.get('/admin/system-status');

// ─── Generalized User Management (Activate/Deactivate/Delete) ───
export const activateUser = (userId, role) =>
    api.patch(`/admin/users/${userId}/activate`, { role });

export const deactivateUser = (userId, role) =>
    api.patch(`/admin/users/${userId}/deactivate`, { role });

export const deleteUser = (userId, role) =>
    api.delete(`/admin/users/${userId}`, { data: { role } });
