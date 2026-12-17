import api from '../api/axios';

// ─── Counsellor Profile ───
export const getCounsellorProfile = () =>
    api.get('/counsellors/profile');

export const updateCounsellorProfile = (data) =>
    api.put('/counsellors/profile', data);

export const toggleAvailability = () =>
    api.patch('/counsellors/availability');

// ─── Slot Management (Postgres) ───
export const createSlot = (data) =>
    api.post('/counsellors/slots', data);

export const getMySlots = (params = {}) =>
    api.get('/counsellors/slots', { params });

export const updateSlot = (slotId, data) =>
    api.put(`/counsellors/slots/${slotId}`, data);

export const deleteSlot = (slotId, cancelReason) =>
    api.delete(`/counsellors/slots/${slotId}`, { data: { cancel_reason: cancelReason } });

export const getStudentbyId = (studentId) =>
    api.get(`/counsellors/student/${studentId}`);

// ─── Counsellor Bookings ───
export const getCounsellorBookings = (params = {}) =>{
    return api.get('/counsellors/bookings', { params });
}

// ─── Booking actions (from booking routes) ───
export const updateBookingStatus = (bookingId, status) =>
    api.patch(`/bookings/${bookingId}/status`, { status });

export const addCounsellorNotes = (bookingId, notes) =>
    api.patch(`/bookings/${bookingId}/notes`, { notes });

export const cancelBookingAsCounsellor = (bookingId, cancelReason) =>
    api.patch(`/bookings/${bookingId}/cancel`, { cancel_reason: cancelReason });

// ─── Assigned Students ───
export const getAssignedStudents = () =>
    api.get('/counsellors/assigned-students');

// ─── Escalations (Counsellor) ───
export const getCounsellorEscalations = (params = {}) =>
    api.get('/escalations', { params });

export const assignEscalationToSelf = (escalationId) =>
    api.patch(`/escalations/${escalationId}/assign`, {});

export const updateEscalationStatus = (escalationId, status) =>
    api.patch(`/escalations/${escalationId}/status`, { status });

export const resolveEscalation = (escalationId, resolutionNotes, status = 'resolved') =>
    api.patch(`/escalations/${escalationId}/resolve`, { resolution_notes: resolutionNotes, status });

// ─── Case Notes ───
export const getCaseNotes = (params = {}) =>
    api.get('/counsellors/notes', { params });

export const createCaseNote = (data) =>
    api.post('/counsellors/notes', data);

export const updateCaseNote = (noteId, data) =>
    api.put(`/counsellors/notes/${noteId}`, data);

export const deleteCaseNote = (noteId) =>
    api.delete(`/counsellors/notes/${noteId}`);
