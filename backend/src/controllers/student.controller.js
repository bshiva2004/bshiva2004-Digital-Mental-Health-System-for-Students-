import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { ApiError } from '../utils/ApiError.js';
import {
    getStudentProfileService,
    updateStudentProfileService,
    getEmergencyContactsService,
    addEmergencyContactService,
    removeEmergencyContactService,
    deactivateStudentService,
    getStudentFullProfileService,
    getStudentProgressService
} from '../services/student.service.js';

// @desc    Get student profile
// @route   GET /api/students/profile
// @access  Student
export const getProfile = asyncHandler(async (req, res) => {
    const student = await getStudentProfileService(req.user._id);
    res.status(200).json(new ApiResponse(200, student, 'Student profile'));
});

// @desc    Get student by ID
// @route   GET /api/students/:id
// @access  Counsellor / Admin
export const getStudentById = asyncHandler(async (req, res) => {
    const student = await getStudentFullProfileService(req.params.id, req.user.institution_id);

    res.status(200).json(
        new ApiResponse(200, student, 'Student details')
    );
});

// @desc    Update student profile
// @route   PUT /api/students/profile
// @access  Student
export const updateProfile = asyncHandler(async (req, res) => {
    const student = await updateStudentProfileService(req.user._id, req.body);
    res.status(200).json(new ApiResponse(200, student, 'Profile updated'));
});

// @desc    Get emergency contacts
// @route   GET /api/students/emergency-contacts
// @access  Student
export const getEmergencyContacts = asyncHandler(async (req, res) => {
    const contacts = await getEmergencyContactsService(req.user._id);
    res.status(200).json(new ApiResponse(200, contacts, 'Emergency contacts'));
});

// @desc    Add emergency contact
// @route   POST /api/students/emergency-contacts
// @access  Student
export const addEmergencyContact = asyncHandler(async (req, res) => {
    const { label, name, phone } = req.body;
    const contacts = await addEmergencyContactService(req.user._id, { label, name, phone });
    res.status(201).json(new ApiResponse(201, contacts, 'Emergency contact added'));
});

// @desc    Remove emergency contact
// @route   DELETE /api/students/emergency-contacts/:contactId
// @access  Student
export const removeEmergencyContact = asyncHandler(async (req, res) => {
    const contacts = await removeEmergencyContactService(req.user._id, req.params.contactId);
    res.status(200).json(new ApiResponse(200, contacts, 'Emergency contact removed'));
});

// @desc    Deactivate own account
// @route   PATCH /api/students/deactivate
// @access  Student
export const deactivateAccount = asyncHandler(async (req, res) => {
    const student = await deactivateStudentService(req.user._id);
    res.status(200).json(new ApiResponse(200, student, 'Account deactivated'));
});

// @desc    Get student's longitudinal mental-health progress
// @route   GET /api/students/progress
// @access  Student / Peer
export const getMyProgress = asyncHandler(async (req, res) => {
    const progress = await getStudentProgressService(req.studentId, req.user._id, req.institutionId);
    res.status(200).json(new ApiResponse(200, progress, 'Student progress retrieved'));
});
