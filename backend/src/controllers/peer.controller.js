import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { ApiError } from '../utils/ApiError.js';
import { Student } from '../models/Student.js';
import {
    getPeerSessionsService,
    flagMessageService,
} from '../services/chat.service.js';

// @desc    Register as a peer (existing student applies)
// @route   POST /api/peers/register
// @access  REMOVED — admin promotes student to peer via POST /api/admin/peers
export const registerAsPeer = asyncHandler(async (_req, res) => {
    throw new ApiError(400, 'Self-registration disabled. Admin must promote you to peer via /api/admin/peers');
});

// @desc    Get peer's own profile (peer-specific fields from Student)
// @route   GET /api/peers/profile
// @access  Peer
export const getPeerProfile = asyncHandler(async (req, res) => {
    const student = await Student.findById(req.user._id)
        .select('name email phone department year_of_study roles is_trained training_completed_at languages_spoken availability_notes total_sessions_handled peer_rating institution_id')
        .lean();

    if (!student) throw new ApiError(404, 'Profile not found');

    res.status(200).json(new ApiResponse(200, student, 'Peer profile'));
});

// @desc    Update peer profile (availability, languages)
// @route   PUT /api/peers/profile
// @access  Peer
export const updatePeerProfile = asyncHandler(async (req, res) => {
    const { availability_notes, languages_spoken } = req.body;

    const update = {};
    if (availability_notes !== undefined) update.availability_notes = availability_notes;
    if (languages_spoken !== undefined) update.languages_spoken = languages_spoken;

    const student = await Student.findByIdAndUpdate(
        req.user._id,
        { $set: update },
        { new: true }
    ).select('-password_hash');

    if (!student) throw new ApiError(404, 'Profile not found');

    res.status(200).json(new ApiResponse(200, student, 'Profile updated'));
});

// @desc    Get students assigned to this peer
// @route   GET /api/peers/assigned-students
// @access  Peer
export const getAssignedStudents = asyncHandler(async (req, res) => {
    const students = await Student.find({
        assigned_peer_id: req.user._id,
        institution_id: req.institutionId,
    })
    .select('name email department year_of_study latest_phq_severity last_active_at')
    .sort({ latest_phq_severity: -1 })   // most severe first
    .lean();

    res.status(200).json(new ApiResponse(200, students, 'Assigned students'));
});

// @desc    Get chat sessions for this peer
// @route   GET /api/peers/sessions
// @access  Peer
export const getPeerSessions = asyncHandler(async (req, res) => {
    const { status, limit = 20, offset = 0 } = req.query;

    const result = await getPeerSessionsService(
        req.user._id,
        req.institutionId,
        { status, limit: parseInt(limit), offset: parseInt(offset) }
    );

    res.status(200).json(new ApiResponse(200, result, 'Peer sessions'));
});

// @desc    Flag a message in a peer chat session
// @route   PATCH /api/peers/sessions/:sessionId/messages/:messageId/flag
// @access  Peer
export const flagMessage = asyncHandler(async (req, res) => {
    const { flag_reason } = req.body;

    const message = await flagMessageService(
        req.params.sessionId,
        req.params.messageId,
        {
            flagReason: flag_reason || 'Concerning content observed by peer',
            flaggedBy: req.user._id,
        }
    );

    res.status(200).json(new ApiResponse(200, message, 'Message flagged'));
});
