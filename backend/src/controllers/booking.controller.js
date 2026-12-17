import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { ApiError } from '../utils/ApiError.js';
import {
    getAvailableSlotsService,
    createBookingService,
    getMyBookingsService,
    getBookingByIdService,
    cancelBookingService,
    updateBookingStatusService,
    addCounsellorNotesService,
} from '../services/booking.service.js';

// @desc    Get available slots for booking
// @route   GET /api/bookings/available-slots
// @access  Student
export const getAvailableSlots = asyncHandler(async (req, res) => {
    const { date, counsellor_id, mode, limit, offset } = req.query;

    const result = await getAvailableSlotsService({
        institutionId: req.institutionId,
        date,
        counsellorId: counsellor_id,
        mode,
        limit: limit ? parseInt(limit, 10) : 50,
        offset: offset ? parseInt(offset, 10) : 0,
    });

    res.status(200).json(new ApiResponse(200, result, 'Available slots'));
});

// @desc    Create a booking (transactional)
// @route   POST /api/bookings
// @access  Student
export const createBooking = asyncHandler(async (req, res) => {
    const { slot_id, student_notes, booking_type, escalation_id } = req.body;

    if (!slot_id) {
        throw new ApiError(400, 'slot_id is required');
    }

    const result = await createBookingService({
        slotId: slot_id,
        studentId: req.studentId,
        institutionId: req.institutionId,
        bookingType: booking_type,
        studentNotes: student_notes,
        escalationId: escalation_id,
    });

    res.status(201).json(new ApiResponse(201, result, 'Booking confirmed'));
});

// @desc    Get student's own bookings
// @route   GET /api/bookings/my
// @access  Student
export const getMyBookings = asyncHandler(async (req, res) => {
    const { limit, offset } = req.query;
    const result = await getMyBookingsService(req.studentId, {
        limit: limit ? parseInt(limit, 10) : 20,
        offset: offset ? parseInt(offset, 10) : 0,
    });

    res.status(200).json(new ApiResponse(200, result, 'My bookings'));
});

// @desc    Get booking by ID
// @route   GET /api/bookings/:bookingId
// @access  Student / Counsellor / Admin
export const getBookingById = asyncHandler(async (req, res) => {
    const userId = req.userRole === 'student'
        ? req.studentId
        : req.user._id.toString();

    const booking = await getBookingByIdService(req.params.bookingId, userId, req.userRole);
    res.status(200).json(new ApiResponse(200, booking, 'Booking details'));
});

// @desc    Cancel a booking
// @route   PATCH /api/bookings/:bookingId/cancel
// @access  Student / Counsellor
export const cancelBooking = asyncHandler(async (req, res) => {
    const userId = req.userRole === 'student'
        ? req.studentId
        : req.user._id.toString();

    const result = await cancelBookingService(
        req.params.bookingId,
        userId,
        req.userRole,
        req.body.cancel_reason,
    );

    res.status(200).json(new ApiResponse(200, result, 'Booking cancelled'));
});

// @desc    Update booking status (completed, no_show)
// @route   PATCH /api/bookings/:bookingId/status
// @access  Counsellor / Admin
export const updateBookingStatus = asyncHandler(async (req, res) => {
    const { status } = req.body;

    if (!status) {
        throw new ApiError(400, 'status is required');
    }

    const booking = await updateBookingStatusService(req.params.bookingId, status);
    res.status(200).json(new ApiResponse(200, booking, 'Booking status updated'));
});

// @desc    Add counsellor notes to a booking
// @route   PATCH /api/bookings/:bookingId/notes
// @access  Counsellor
export const addCounsellorNotes = asyncHandler(async (req, res) => {
    const { notes } = req.body;

    if (!notes) {
        throw new ApiError(400, 'notes are required');
    }

    const booking = await addCounsellorNotesService(
        req.params.bookingId,
        notes,
        req.user._id.toString(),
    );

    res.status(200).json(new ApiResponse(200, booking, 'Notes added'));
});
