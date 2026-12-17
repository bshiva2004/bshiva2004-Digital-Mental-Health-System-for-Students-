// peerService.js
import api from '../api/axios';

// ─── Peer Profile ───
export const getPeerProfile = () =>
    api.get('/peers/profile');

export const updatePeerProfile = (data) =>
    api.put('/peers/profile', data);

// ─── Assigned Students ───
export const getAssignedStudents = () =>
    api.get('/peers/assigned-students');

// ─── Peer Sessions ───
export const getPeerSessions = (params = {}) =>
    api.get('/peers/sessions', { params });

// ─── Flag Message ───
export const flagMessage = (sessionId, messageId, data = {}) =>
    api.patch(`/peers/sessions/${sessionId}/messages/${messageId}/flag`, data);