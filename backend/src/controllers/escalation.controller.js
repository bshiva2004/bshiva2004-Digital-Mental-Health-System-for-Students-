import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { ApiError } from '../utils/ApiError.js';
import {
    createEscalationService,
    getEscalationsService,
    getMyEscalationsService,
    getEscalationByIdService,
    assignEscalationCounsellorService,
    updateEscalationStatusService,
    resolveEscalationService,
} from '../services/escalation.service.js';

// @desc    Create a new escalation
// @route   POST /api/escalations
// @access  Internal (chatbot flow, peer, or auto-trigger)
export const createEscalation = asyncHandler(async (req, res) => {
    const { student_id, trigger_source, severity_level, session_id, phq_assessment_id } = req.body;

    if (!student_id || !trigger_source || !severity_level) {
        throw new ApiError(400, 'student_id, trigger_source, and severity_level are required');
    }

    const escalation = await createEscalationService({
        studentId: student_id,
        institutionId: req.institutionId,
        triggerSource: trigger_source,
        severityLevel: severity_level,
        sessionId: session_id,
        phqAssessmentId: phq_assessment_id,
    });

    res.status(201).json(new ApiResponse(201, escalation, 'Escalation created'));
});

// @desc    Get current student's referrals/escalations
// @route   GET /api/escalations/my
// @access  Student / Peer
export const getMyEscalations = asyncHandler(async (req, res) => {
    const referrals = await getMyEscalationsService(req.studentId, req.institutionId);
    res.status(200).json(new ApiResponse(200, referrals, 'My counselling referrals'));
});

// @desc    Get escalations (filterable)
// @route   GET /api/escalations
// @access  Admin / Counsellor
export const getEscalations = asyncHandler(async (req, res) => {
    const { status, severity_level, assigned_to_me, limit, offset } = req.query;

    const result = await getEscalationsService({
        status,
        severityLevel: severity_level ? parseInt(severity_level, 10) : undefined,
        assignedCounsellorId: assigned_to_me === 'true' && req.userRole === 'counsellor'
            ? req.user._id.toString()
            : undefined,
        limit: limit ? parseInt(limit, 10) : 20,
        offset: offset ? parseInt(offset, 10) : 0,
        institutionId: req.institutionId,
    });

    res.status(200).json(new ApiResponse(200, result, 'Escalations'));
});

// @desc    Get single escalation by ID
// @route   GET /api/escalations/:escalationId
// @access  Admin / Counsellor
export const getEscalationById = asyncHandler(async (req, res) => {
    const escalation = await getEscalationByIdService(req.params.escalationId);
    res.status(200).json(new ApiResponse(200, escalation, 'Escalation details'));
});

// @desc    Assign a counsellor to an escalation
// @route   PATCH /api/escalations/:escalationId/assign
// @access  Admin / Counsellor
export const assignEscalationCounsellor = asyncHandler(async (req, res) => {
    const counsellorId = req.body.counsellor_id || (req.userRole === 'counsellor' ? req.user._id.toString() : null);

    if (!counsellorId) {
        throw new ApiError(400, 'counsellor_id is required');
    }

    const escalation = await assignEscalationCounsellorService(
        req.params.escalationId,
        counsellorId,
        req.institutionId
    );
    res.status(200).json(new ApiResponse(200, escalation, 'Counsellor assigned to escalation'));
});

// @desc    Update escalation status
// @route   PATCH /api/escalations/:escalationId/status
// @access  Admin / Counsellor
export const updateEscalationStatus = asyncHandler(async (req, res) => {
    const { status } = req.body;

    if (!status) {
        throw new ApiError(400, 'status is required');
    }

    const counsellorId = req.userRole === 'counsellor' ? req.user._id.toString() : null;
    const escalation = await updateEscalationStatusService(req.params.escalationId, status, counsellorId);
    res.status(200).json(new ApiResponse(200, escalation, 'Escalation status updated'));
});

// @desc    Resolve an escalation with notes
// @route   PATCH /api/escalations/:escalationId/resolve
// @access  Admin / Counsellor
export const resolveEscalation = asyncHandler(async (req, res) => {
    const { resolution_notes, status } = req.body;

    if (!resolution_notes) {
        throw new ApiError(400, 'resolution_notes are required');
    }

    const escalation = await resolveEscalationService(
        req.params.escalationId,
        resolution_notes,
        req.user._id.toString(),
        status
    );

    res.status(200).json(new ApiResponse(200, escalation, 'Escalation resolved'));
});
