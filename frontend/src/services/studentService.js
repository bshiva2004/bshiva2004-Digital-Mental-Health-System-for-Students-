import api from '../api/axios';

export const getStudentProfile = () =>
    api.get('/students/profile');

export const updateStudentProfile = (data) =>
    api.put('/students/profile', data);

export const getEmergencyContacts = () =>
    api.get('/students/emergency-contacts');

export const addEmergencyContact = (data) =>
    api.post('/students/emergency-contacts', data);

export const removeEmergencyContact = (contactId) =>
    api.delete(`/students/emergency-contacts/${contactId}`);

export const getMyProgress = () =>
    api.get('/students/progress');

export const getMyReferrals = () =>
    api.get('/escalations/my');
