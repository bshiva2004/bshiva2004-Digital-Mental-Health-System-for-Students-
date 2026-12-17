import api from '../api/axios';

// ─── Assessment API calls ───

export const getAssessmentTools = () =>
    api.get('/assessments/tools');

export const submitAssessment = (data) =>
    api.post('/assessments', data);

export const getAssessmentHistory = (limit = 20, offset = 0) =>
    api.get(`/assessments/history?limit=${limit}&offset=${offset}`);

export const getLatestAssessment = () =>
    api.get('/assessments/latest');

export const getAssessmentById = (id) =>
    api.get(`/assessments/${id}`);
