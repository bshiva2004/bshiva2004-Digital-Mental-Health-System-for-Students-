import api from '../api/axios';

// ─── Booking API calls ───

export const getAvailableSlots = (params = {}) =>
    api.get('/bookings/available-slots', { params });

export const createBooking = (data) =>
    api.post('/bookings', data);

export const getMyBookings = (limit = 20, offset = 0) =>
    api.get(`/bookings/my?limit=${limit}&offset=${offset}`);

export const getBookingById = (id) =>
    api.get(`/bookings/${id}`);

export const cancelBooking = (id, cancelReason) =>
    api.patch(`/bookings/${id}/cancel`, { cancel_reason: cancelReason });

// ─── Counsellor API calls (from student perspective) ───

export const getAvailableCounsellors = () =>
    api.get('/counsellors/available');

export const getCounsellorById = (id) =>
    api.get(`/counsellors/${id}`);
