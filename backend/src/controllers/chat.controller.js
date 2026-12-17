import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { ApiError } from '../utils/ApiError.js';
import { ChatSession } from '../models/ChatSession.js';
import {
    createSessionService,
    getMySessionsService,
    getSessionByIdService,
    sendMessageService,
    sendChatbotMessageService,
    closeSessionService,
    escalateSessionService,
    getCounsellorSessionsService,
} from '../services/chat.service.js';

// @desc    Create a new chat session
// @route   POST /api/chat/sessions
// @access  Student
export const createSession = asyncHandler(async (req, res) => {
    const { session_type, peer_id, counsellor_id } = req.body;

    if (!session_type) {
        throw new ApiError(400, 'session_type is required (chatbot | peer | counsellor)');
    }

    const session = await createSessionService({
        studentId: req.studentId,            // UUID string  
        studentMongoId: req.user._id,        // Mongo ObjectId
        institutionId: req.institutionId,
        sessionType: session_type,
        peerId: peer_id || null,
        counsellorId: counsellor_id || null,
    });

    res.status(201).json(new ApiResponse(201, session, 'Chat session created'));
});

// @desc    Get student's chat sessions (list view, no messages)
// @route   GET /api/chat/sessions
// @access  Student
export const getMySessions = asyncHandler(async (req, res) => {
    const { status, session_type, limit = 20, offset = 0 } = req.query;
    // console.log("body", req.query);
    const result = await getMySessionsService(
        req.user._id,
        req.institutionId,
        { status, sessionType: session_type, limit: parseInt(limit), offset: parseInt(offset) }
    );

    res.status(200).json(new ApiResponse(200, result, 'Sessions retrieved'));
});

// @desc    Get counsellor's chat sessions (list view)
// @route   GET /api/chat/sessions/counsellor
// @access  Counsellor
export const getCounsellorSessions = asyncHandler(async (req, res) => {
    const { status, limit = 20, offset = 0 } = req.query;
    const result = await getCounsellorSessionsService(
        req.user._id,
        req.institutionId,
        { status, limit: parseInt(limit), offset: parseInt(offset) }
    );

    res.status(200).json(new ApiResponse(200, result, 'Counsellor sessions retrieved'));
});

// @desc    Get a single session with all messages
// @route   GET /api/chat/sessions/:sessionId
// @access  Student / Peer / Counsellor (ownership enforced in service)
export const getSessionById = asyncHandler(async (req, res) => {
    const session = await getSessionByIdService(
        req.params.sessionId,
        req.user._id.toString(),
        req.userRole
    );

    res.status(200).json(new ApiResponse(200, session, 'Session retrieved'));
});

// @desc    Send a message in a session
// @route   POST /api/chat/sessions/:sessionId/messages
// @access  Student / Peer / Counsellor
export const sendMessage = asyncHandler(async (req, res) => {
    const { content } = req.body;

    if (!content || !content.trim()) {
        throw new ApiError(400, 'Message content is required');
    }

    // Check session type to decide the flow
    const session = await ChatSession.findById(req.params.sessionId).select('session_type').lean();
    if (!session) throw new ApiError(404, 'Session not found');

    // ─── CHATBOT SESSION: proxy to Python AI service ───
    if (session.session_type === 'chatbot') {
        const result = await sendChatbotMessageService(
            req.params.sessionId,
            {
                senderId: req.user._id,
                content: content.trim(),
                studentId: req.studentId,        // UUID for Postgres
                institutionId: req.institutionId,
            }
        );
        console.log("result", result);
        return res.status(201).json(new ApiResponse(201, result, 'Chatbot response received'));
    }

    // ─── HUMAN CHAT (peer / counsellor / group): just store message ───
    const result = await sendMessageService(
        req.params.sessionId,
        {
            senderRole: req.userRole === 'peer' ? 'peer' : req.userRole,
            senderId: req.user._id,
            content: content.trim(),
        }
    );

    res.status(201).json(new ApiResponse(201, result, 'Message sent'));
});

// @desc    Close a chat session
// @route   PATCH /api/chat/sessions/:sessionId/close
// @access  Student / Peer / Counsellor
export const closeSession = asyncHandler(async (req, res) => {
    const session = await closeSessionService(
        req.params.sessionId,
        req.user._id
    );

    res.status(200).json(new ApiResponse(200, session, 'Session closed'));
});

// @desc    Escalate a chat session (creates Postgres escalation + alerts)
// @route   PATCH /api/chat/sessions/:sessionId/escalate
// @access  Student / Peer
export const escalateSession = asyncHandler(async (req, res) => {
    const { severity_level, notes, target } = req.body;

    // Resolve student_id — if peer is escalating, get student_id from session
    let studentId = req.studentId;  // works if student is escalating

    // For peer-triggered escalation: get student_id from the session
    if (req.userRole === 'peer') {
        const { ChatSession } = await import('../models/ChatSession.js');
        const session = await ChatSession.findById(req.params.sessionId)
            .populate('student_id', 'student_id');
        if (!session) throw new ApiError(404, 'Session not found');
        studentId = session.student_id?.student_id;  // UUID string for Postgres
    }

    if (!studentId) {
        throw new ApiError(400, 'Could not resolve student_id for escalation');
    }

    const result = await escalateSessionService(
        req.params.sessionId,
        {
            userId: req.user._id,
            studentId,
            institutionId: req.institutionId,
            triggerSource: req.userRole === 'peer' ? 'peer' : 'manual',
            severityLevel: severity_level || 3,
            notes: notes || null,
            target: target || 'counsellor',   // 'counsellor' | 'admin'
        }
    );

    res.status(200).json(new ApiResponse(200, result, 'Session escalated successfully'));
});
