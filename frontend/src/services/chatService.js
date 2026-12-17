import api from '../api/axios';

// Create a new session
export const createSession = (data) =>
    api.post('/chat/sessions', data);

// Get my sessions
export const getMySessions = (params = {}) =>
    api.get('/chat/sessions', { params });

// Get single session with messages
export const getSessionById = (sessionId) =>
    api.get(`/chat/sessions/${sessionId}`);

// Get Counsellor sessions
export const getCounsellorSessions = (params = {}) =>
    api.get('/chat/sessions/counsellor', { params });

// Get Peer sessions
export const getPeerSessions = (params = {}) =>
    api.get('/peers/sessions', { params });

// Send human message
export const sendMessage = (sessionId, content) =>
    api.post(`/chat/sessions/${sessionId}/messages`, { content });

// Close session
export const closeSession = (sessionId) =>
    api.patch(`/chat/sessions/${sessionId}/close`);

// Escalate session
export const escalateSession = (sessionId, data) =>
    api.patch(`/chat/sessions/${sessionId}/escalate`, data);
