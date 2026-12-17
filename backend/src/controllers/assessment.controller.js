import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { ApiError } from '../utils/ApiError.js';
import {
    submitAssessmentService,
    getAssessmentHistoryService,
    getLatestAssessmentService,
    getAssessmentByIdService,
    getAvailableQuestionnairesService,
} from '../services/assessment.service.js';

// @desc    Get active assessment questionnaires (PHQ-9, GAD-7, MASLOW, custom)
// @route   GET /api/assessments/tools
// @access  Student / Peer
export const getAssessmentTools = asyncHandler(async (_req, res) => {
    const tools = await getAvailableQuestionnairesService();
    res.status(200).json(new ApiResponse(200, tools, 'Assessment tools retrieved'));
});

// @desc    Submit a screening assessment (PHQ-9, GAD-7, MASLOW, custom)
// @route   POST /api/assessments
// @access  Student
export const submitAssessment = asyncHandler(async (req, res) => {
    const { tool_used, responses, triggered_by, student_concern } = req.body;

    if (!tool_used || !responses) {
        throw new ApiError(400, 'tool_used and responses are required');
    }

    const result = await submitAssessmentService({
        studentId: req.studentId,
        institutionId: req.institutionId,
        toolUsed: tool_used,
        responses,
        triggeredBy: triggered_by,
        studentConcern: student_concern,
    });

    res.status(201).json(new ApiResponse(201, result, 'Assessment submitted successfully'));
});

// @desc    Get student's assessment history
// @route   GET /api/assessments/history
// @access  Student
export const getMyAssessments = asyncHandler(async (req, res) => {
    const { limit, offset } = req.query;

    const result = await getAssessmentHistoryService(req.studentId, req.institutionId, {
        limit: limit ? parseInt(limit, 10) : 20,
        offset: offset ? parseInt(offset, 10) : 0,
    });

    res.status(200).json(new ApiResponse(200, result, 'Assessment history'));
});

// @desc    Get the latest assessment
// @route   GET /api/assessments/latest
// @access  Student
export const getLatestAssessment = asyncHandler(async (req, res) => {
    const assessment = await getLatestAssessmentService(req.studentId, req.institutionId);

    if (!assessment) {
        throw new ApiError(404, 'No assessments found');
    }

    res.status(200).json(new ApiResponse(200, assessment, 'Latest assessment'));
});

// @desc    Get assessment by ID
// @route   GET /api/assessments/:assessmentId
// @access  Student / Admin
export const getAssessmentById = asyncHandler(async (req, res) => {
    const assessment = await getAssessmentByIdService(
        req.params.assessmentId,
        req.studentId,
        req.userRole,
    );

    res.status(200).json(new ApiResponse(200, assessment, 'Assessment details'));
});
