import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { ApiError } from '../utils/ApiError.js';
import {
    getCounsellorProfileService,
    updateCounsellorProfileService,
    toggleAvailabilityService,
    createSlotService,
    getMySlotsService,
    updateSlotService,
    deleteSlotService,
    getCounsellorBookingsService,
    getAssignedStudentsService,
    getCaseNotesService,
    createCaseNoteService,
    updateCaseNoteService,
    deleteCaseNoteService,
    getAvailableCounsellorsService,
    getCounsellorByIdService,
} from '../services/counsellor.service.js';

// @desc    Get counsellor own profile
// @route   GET /api/counsellors/profile
// @access  Counsellor
export const getProfile = asyncHandler(async (req, res) => {
    const counsellor = await getCounsellorProfileService(req.user._id);
    res.status(200).json(new ApiResponse(200, counsellor, 'Counsellor profile'));
});

// @desc    Update counsellor profile
// @route   PUT /api/counsellors/profile
// @access  Counsellor
export const updateProfile = asyncHandler(async (req, res) => {
    const counsellor = await updateCounsellorProfileService(req.user._id, req.body);
    res.status(200).json(new ApiResponse(200, counsellor, 'Profile updated'));
});

// @desc    Toggle availability
// @route   PATCH /api/counsellors/availability
// @access  Counsellor
export const toggleAvailability = asyncHandler(async (req, res) => {
    const result = await toggleAvailabilityService(req.user._id);
    res.status(200).json(new ApiResponse(200, result, 'Availability toggled'));
});

// @desc    Create a new slot
// @route   POST /api/counsellors/slots
// @access  Counsellor
export const createSlot = asyncHandler(async (req, res) => {
    const { slot_date, slot_start, slot_end, mode } = req.body;

    if (!slot_date || !slot_start || !slot_end) {
        throw new ApiError(400, 'slot_date, slot_start, and slot_end are required');
    }

    const slot = await createSlotService({
        counsellorId: req.user._id.toString(),
        slotDate: slot_date,
        slotStart: slot_start,
        slotEnd: slot_end,
        mode,
        institutionId: req.institutionId,
    });

    res.status(201).json(new ApiResponse(201, slot, 'Slot created'));
});

// @desc    Get own slots
// @route   GET /api/counsellors/slots
// @access  Counsellor
export const getMySlots = asyncHandler(async (req, res) => {
    const { date, include_booked } = req.query;
    const slots = await getMySlotsService(req.user._id.toString(), {
        date,
        includeBooked: include_booked !== 'false',
    });
    res.status(200).json(new ApiResponse(200, slots, 'My slots'));
});

// @desc    Update a slot
// @route   PUT /api/counsellors/slots/:slotId
// @access  Counsellor
export const updateSlot = asyncHandler(async (req, res) => {
    const slot = await updateSlotService(req.params.slotId, req.user._id.toString(), req.body);
    res.status(200).json(new ApiResponse(200, slot, 'Slot updated'));
});

// @desc    Cancel/delete a slot
// @route   DELETE /api/counsellors/slots/:slotId
// @access  Counsellor
export const deleteSlot = asyncHandler(async (req, res) => {
    const slot = await deleteSlotService(req.params.slotId, req.user._id.toString(), req.body.cancel_reason);
    res.status(200).json(new ApiResponse(200, slot, 'Slot cancelled'));
});

// @desc    Get bookings for this counsellor
// @route   GET /api/counsellors/bookings
// @access  Counsellor
export const getMyBookings = asyncHandler(async (req, res) => {
    const { status, limit, offset } = req.query;
    const result = await getCounsellorBookingsService(req.user._id.toString(), {
        status,
        limit: limit ? parseInt(limit, 10) : 20,
        offset: offset ? parseInt(offset, 10) : 0,
    });
    res.status(200).json(new ApiResponse(200, result, 'My bookings'));
});

// @desc    Get students assigned to this counsellor
// @route   GET /api/counsellors/assigned-students
// @access  Counsellor
export const getAssignedStudents = asyncHandler(async (req, res) => {
    const students = await getAssignedStudentsService(req.user._id.toString(), req.institutionId);
    res.status(200).json(new ApiResponse(200, students, 'Assigned students'));
});

// @desc    Get case notes written by counsellor
// @route   GET /api/counsellors/notes
// @access  Counsellor
export const getCaseNotes = asyncHandler(async (req, res) => {
    const { student_id } = req.query;
    const notes = await getCaseNotesService(req.user._id.toString(), req.institutionId, {
        studentId: student_id,
    });
    res.status(200).json(new ApiResponse(200, notes, 'Case notes retrieved'));
});

// @desc    Create a case note
// @route   POST /api/counsellors/notes
// @access  Counsellor
export const createCaseNote = asyncHandler(async (req, res) => {
    const { student_id, booking_id, title, content } = req.body;
    if (!student_id || !content || !content.trim()) {
        throw new ApiError(400, 'student_id and content are required');
    }

    const note = await createCaseNoteService({
        counsellorId: req.user._id.toString(),
        institutionId: req.institutionId,
        studentId: student_id,
        bookingId: booking_id,
        title: title?.trim(),
        content: content.trim(),
        addedBy: req.user.name,
    });
    res.status(201).json(new ApiResponse(201, note, 'Case note added'));
});

// @desc    Update a case note
// @route   PUT /api/counsellors/notes/:noteId
// @access  Counsellor
export const updateCaseNote = asyncHandler(async (req, res) => {
    const { title, content } = req.body;
    if (!title && !content) {
        throw new ApiError(400, 'title or content is required');
    }

    const note = await updateCaseNoteService(
        req.params.noteId,
        req.user._id.toString(),
        req.institutionId,
        { title, content }
    );
    res.status(200).json(new ApiResponse(200, note, 'Case note updated'));
});

// @desc    Delete a case note
// @route   DELETE /api/counsellors/notes/:noteId
// @access  Counsellor
export const deleteCaseNote = asyncHandler(async (req, res) => {
    const result = await deleteCaseNoteService(
        req.params.noteId,
        req.user._id.toString(),
        req.institutionId
    );
    res.status(200).json(new ApiResponse(200, result, 'Case note deleted'));
});

// @desc    List all available counsellors
// @route   GET /api/counsellors/available
// @access  Any authenticated
export const getAvailableCounsellors = asyncHandler(async (req, res) => {
    const counsellors = await getAvailableCounsellorsService(req.institutionId);
    res.status(200).json(new ApiResponse(200, counsellors, 'Available counsellors'));
});

// @desc    Get counsellor by ID
// @route   GET /api/counsellors/:id
// @access  Any authenticated
export const getCounsellorById = asyncHandler(async (req, res) => {
    const counsellor = await getCounsellorByIdService(req.params.id);
    res.status(200).json(new ApiResponse(200, counsellor, 'Counsellor details'));
});
