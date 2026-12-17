import { ChatSession } from '../models/ChatSession.js';
import { Student } from '../models/Student.js';
import { Counsellor } from '../models/Counsellor.js';
import { ApiError } from '../utils/ApiError.js';
import { createEscalationService } from './escalation.service.js';
import { Resource } from '../models/Resource.js';
import { ObjectId } from 'mongodb';

// ─── Create Session ───

/**
 * Create a new chat session.
 * session_type: 'peer' | 'counsellor' | 'chatbot'
 * For peer/counsellor: requires the other party's ID.
 */
export async function createSessionService({ studentId, studentMongoId, institutionId, sessionType, peerId, counsellorId }) {
    // Validate session type
    const validTypes = ['chatbot', 'peer', 'counsellor'];
    if (!validTypes.includes(sessionType)) {
        throw new ApiError(400, `Invalid session_type: ${sessionType}. Valid: ${validTypes.join(', ')}`);
    }

    // For peer sessions — verify peer exists, has peer role, same institution
    if (sessionType === 'peer') {
        if (!peerId) throw new ApiError(400, 'peer_id required for peer session');
        const peer = await Student.findOne({ _id: new ObjectId(peerId), institution_id: institutionId, roles: { $in: ['peer'] } });
        if (!peer) throw new ApiError(404, 'Peer not found in your institution');
    }

    // For counsellor sessions — verify counsellor exists, same institution
    if (sessionType === 'counsellor') {
        if (!counsellorId) throw new ApiError(400, 'counsellor_id required for counsellor session');
        const counsellor = await Counsellor.findOne({ _id: counsellorId, institution_id: institutionId });
        if (!counsellor) throw new ApiError(404, 'Counsellor not found in your institution');
    }

    // Get student's current PHQ score for context
    const student = await Student.findById(studentMongoId).select('latest_phq_score');

    const session = await ChatSession.create({
        student_id: studentMongoId,
        session_type: sessionType,
        institution_id: institutionId,
        peer_id: sessionType === 'peer' ? peerId : null,
        counsellor_id: sessionType === 'counsellor' ? counsellorId : null,
        phq_score_at_start: student?.latest_phq_score || null,
        messages: [],
    });

    return session;
}


// ─── Get My Sessions ───

/**
 * Get all sessions for a student (list view — no messages, just metadata).
 */
export async function getMySessionsService(studentMongoId, institutionId, { status, sessionType, limit = 20, offset = 0 } = {}) {
    let filter = { student_id: studentMongoId, institution_id: institutionId };
    if (status) filter.status = status;
    if (sessionType) filter.session_type = sessionType;

    const [sessions, total] = await Promise.all([
        ChatSession.find(filter)
            .select('-messages')   // exclude messages for list view
            .populate('peer_id', 'name email')
            .populate('counsellor_id', 'name email')
            .sort({ updatedAt: -1 })
            .skip(offset)
            .limit(limit)
            .lean(),
        ChatSession.countDocuments(filter),
    ]);

    return { sessions, total, limit, offset };
}


// ─── Get Session by ID ───

/**
 * Get full session with messages.
 * Ownership check: student, peer, or counsellor assigned to this session.
 */
export async function getSessionByIdService(sessionId, userId, userRole) {
    const session = await ChatSession.findById(sessionId)
        .populate('student_id', 'name email student_id')
        .populate('peer_id', 'name email')
        .populate('counsellor_id', 'name email')
        .lean();

    if (!session) throw new ApiError(404, 'Session not found');

    // Ownership check
    const isOwner =
        session.student_id?._id?.toString() === userId ||
        session.peer_id?._id?.toString() === userId ||
        session.counsellor_id?._id?.toString() === userId;

    if (!isOwner && userRole !== 'admin') {
        throw new ApiError(403, 'You do not have access to this session');
    }

    return session;
}


// ─── Send Message ───

/**
 * Send a human message in a session (peer / counsellor / group).
 * For chatbot sessions, use sendChatbotMessageService instead.
 */
export async function sendMessageService(sessionId, { senderRole, senderId, content }) {
    // console.log("sender role: ", senderRole);
    // console.log("sender id: ", senderId);
    // console.log("content: ", content);
    const session = await ChatSession.findById(sessionId);
    if (!session) throw new ApiError(404, 'Session not found');

    if (session.status === 'closed') {
        throw new ApiError(400, `Cannot send message in a closed session`);
    }

    // Verify sender is part of this session
    const senderStr = senderId.toString();
    const isParticipant =
        session.student_id.toString() === senderStr ||
        (session.peer_id && session.peer_id.toString() === senderStr) ||
        (session.counsellor_id && session.counsellor_id.toString() === senderStr);

    if (!isParticipant) {
        throw new ApiError(403, 'You are not a participant in this session');
    }

    // Best-effort sentiment & crisis scan for student messages in human chat
    let sentimentScore = null;
    let autoFlagged = false;
    let flagReason = null;
    if (senderRole === 'student') {
        try {
            const resp = await fetch(`${AI_SERVICE_URL}/chat/analyze`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    message: content,
                    student_id: senderStr,
                    session_id: sessionId.toString(),
                }),
            });
            if (resp.ok) {
                const analysis = await resp.json();
                sentimentScore = analysis.sentiment_score ?? null;
                if (analysis.should_notify_peer) {
                    autoFlagged = true;
                    flagReason = analysis.crisis?.reason || 'Automated distress detection';
                }
            }
        } catch {
            // Do not block human chat if AI service is unavailable
        }
    }

    // Push message
    const message = {
        sender_role: senderRole,
        sender_id: senderId,
        content,
        sentiment_score: sentimentScore,
        flagged: autoFlagged,
        flag_reason: flagReason,
        sent_at: new Date(),
    };

    session.messages.push(message);
    await session.save();

    // Return the newly added message (last in array)
    const savedMessage = session.messages[session.messages.length - 1];
    return { message: savedMessage, session_type: session.session_type };
}


// ─── Send Chatbot Message (Node.js → Python → MongoDB) ───

const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://localhost:8001';

/**
 * Chatbot flow:
 * 1. Save student message to MongoDB
 * 2. Build payload with student context + chat history
 * 3. POST to Python AI service /chat/message
 * 4. Save bot reply to MongoDB
 * 5. If crisis → create escalation in Postgres + console alert
 * 6. Return both messages + crisis info to controller
 */
export async function sendChatbotMessageService(sessionId, {
    senderId,
    content,
    studentId,       // UUID string for Postgres
    institutionId,
}) {
    const session = await ChatSession.findById(sessionId);
    if (!session) throw new ApiError(404, 'Session not found');

    if (session.session_type !== 'chatbot') {
        throw new ApiError(400, 'This is not a chatbot session');
    }
    if (session.status === 'closed') {
        throw new ApiError(400, `Cannot send message in a closed session`);
    }

    // 1. Save student message to MongoDB
    session.messages.push({
        sender_role: 'student',
        sender_id: senderId,
        content,
        sent_at: new Date(),
    });
    await session.save();

    // 2. Get student context from MongoDB
    const student = await Student.findById(senderId).select(
        'name latest_phq_score latest_phq_severity preferred_language department year_of_study'
    ).lean();

    // 3. Build chat history (last 10 messages for context)
    const recentMessages = session.messages.slice(-10).map(m => ({
        role: m.sender_role,
        content: m.content,
        sent_at: m.sent_at?.toISOString() || null,
    }));

    // 4. Call Python AI service
    const payload = {
        message: content,
        student_id: studentId,
        institution_id: institutionId,
        session_id: sessionId,
        student_context: {
            name: student?.name || null,
            latest_phq_score: student?.latest_phq_score || null,
            latest_phq_severity: student?.latest_phq_severity || null,
            preferred_language: student?.preferred_language || 'en',
            department: student?.department || null,
            year_of_study: student?.year_of_study || null,
        },
        chat_history: recentMessages,
    };

    // console.log("payload", payload);

    let aiResponse;
    try {
        const resp = await fetch(`${AI_SERVICE_URL}/chat/message`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
        });

        if (!resp.ok) {
            const errText = await resp.text();
            throw new Error(`AI service returned ${resp.status}: ${errText}`);
        }

        aiResponse = await resp.json();
    } catch (err) {
        console.error('❌ AI Service call failed:', err.message);
        // Graceful fallback — don't crash the chat
        aiResponse = {
            reply: "I'm sorry, I'm having trouble responding right now. Please try again in a moment, or reach out to your college counsellor if you need immediate support.",
            crisis: { is_crisis: false, severity: 1, reason: 'ai_service_unavailable', flagged_keywords: [] },
            resources: [],
            retrieved_docs: [],
            metadata: { model_used: 'fallback', error: err.message },
        };
    }

    // 5. Fetch resources from MongoDB based on Python's intent_tags
    let resources = [];
    try {
        const phqScore = student?.latest_phq_score ?? 0;
        const intentTags = aiResponse.intent_tags || [];

        if (intentTags.length > 0) {
            resources = await Resource.find({
                is_active: true,
                tags: { $in: intentTags },
                min_phq_score: { $lte: phqScore },
                max_phq_score: { $gte: phqScore },
            })
            .sort({ like_count: -1, view_count: -1 })
            .limit(3)
            .select('title description type url thumbnail_url tags duration_mins target_severity')
            .lean();
        }

        // Fallback — no tag match → return top 2 most liked
        if (resources.length === 0) {
            resources = await Resource.find({ is_active: true })
                .sort({ like_count: -1, view_count: -1 })
                .limit(2)
                .select('title description type url thumbnail_url tags duration_mins target_severity')
                .lean();
        }
    } catch (resErr) {
        console.error('⚠️ Resource fetch failed:', resErr.message);
    }

    // 6. Update student message sentiment_score & save bot reply to MongoDB
    const studentMsg = session.messages[session.messages.length - 1];
    if (studentMsg && studentMsg.sender_role === 'student' && aiResponse.sentiment_score !== undefined) {
        studentMsg.sentiment_score = aiResponse.sentiment_score;
    }

    session.messages.push({
        sender_role: 'chatbot',
        sender_id: null,     // chatbot has no MongoDB user ID
        content: aiResponse.reply,
        retrieved_doc_ids: (aiResponse.retrieved_docs || []).map(d => d.source),
        sentiment_score: aiResponse.sentiment_score ?? null,
        sent_at: new Date(),
        resources: resources,
    });

    // 7. Handle crisis → escalation
    let escalation = null;
    if (aiResponse.crisis && aiResponse.crisis.is_crisis) {
        session.escalation_level = aiResponse.crisis.severity;

        // Auto-escalate for severity >= 4
        if (aiResponse.crisis.severity >= 4) {
            try {
                escalation = await createEscalationService({
                    studentId,
                    institutionId,
                    triggerSource: 'chatbot',
                    severityLevel: aiResponse.crisis.severity,
                    sessionId,
                });
                session.status = 'escalated';
                session.escalation_ref = escalation.id;

                console.log('');
                console.log('══════════════════════════════════════════════');
                console.log('🚨 CHATBOT AUTO-ESCALATION');
                console.log('══════════════════════════════════════════════');
                console.log(`  Student:     ${student?.name || studentId}`);
                console.log(`  Severity:    ${aiResponse.crisis.severity}/5`);
                console.log(`  Reason:      ${aiResponse.crisis.reason}`);
                console.log(`  Keywords:    ${aiResponse.crisis.flagged_keywords?.join(', ') || 'none'}`);
                console.log(`  Escalation:  ${escalation.id}`);
                console.log('══════════════════════════════════════════════');
                console.log('');
            } catch (escErr) {
                console.error('⚠️ Escalation creation failed:', escErr.message);
            }
        }
    }

    await session.save();

    const studentMessage = session.messages[session.messages.length - 2];
    const botMessage = session.messages[session.messages.length - 1];

    return {
        student_message: studentMessage,
        bot_message: botMessage,
        crisis: aiResponse.crisis,
        resources,
        escalation: escalation ? { id: escalation.id, severity: escalation.severity_level } : null,
        metadata: aiResponse.metadata,
        session_type: 'chatbot',
    };
}


// ─── Close Session ───

/**
 * Close a chat session — sets status='closed' and ended_at.
 */
export async function closeSessionService(sessionId, userId) {
    const session = await ChatSession.findById(sessionId);
    if (!session) throw new ApiError(404, 'Session not found');

    if (session.status === 'closed') {
        throw new ApiError(400, 'Session is already closed');
    }

    // Only participants can close
    const senderStr = userId.toString();
    const isParticipant =
        session.student_id.toString() === senderStr ||
        (session.peer_id && session.peer_id.toString() === senderStr) ||
        (session.counsellor_id && session.counsellor_id.toString() === senderStr);

    if (!isParticipant) {
        throw new ApiError(403, 'You are not a participant in this session');
    }

    session.status = 'closed';
    session.ended_at = new Date();

    // Update peer session count if peer was involved
    if (session.peer_id) {
        await Student.findByIdAndUpdate(session.peer_id, { $inc: { total_sessions_handled: 1 } });
    }

    await session.save();
    return session;
}


// ─── Escalate Session ───

/**
 * Escalate a chat session.
 * - Updates session status to 'escalated'
 * - Creates escalation record in Postgres
 * - Logs emergency contact alert (placeholder for Twilio)
 *
 * Can be triggered by: student (self-escalate) or peer (observed distress).
 * target: 'counsellor' | 'admin' — who to escalate TO
 */
export async function escalateSessionService(sessionId, {
    userId,
    studentId,         // UUID string (for Postgres)
    institutionId,
    triggerSource,     // 'peer' | 'manual' | 'student_self'
    severityLevel,     // 1-5
    notes,             // reason for escalation
    target,            // 'counsellor' | 'admin'
}) {
    const session = await ChatSession.findById(sessionId);
    if (!session) throw new ApiError(404, 'Session not found');

    if (session.status === 'escalated') {
        throw new ApiError(400, 'Session is already escalated');
    }

    // 1. Create Postgres escalation
    const escalation = await createEscalationService({
        studentId,
        institutionId,
        triggerSource,
        severityLevel: severityLevel || 3,
        sessionId: sessionId,        // cross-DB ref
    });

    // 2. Update MongoDB session
    session.status = 'escalated';
    session.escalation_level = severityLevel || 3;
    session.escalation_ref = escalation.id;   // Postgres UUID stored as string
    await session.save();

    // 3. Emergency alert (placeholder — console log for now)
    // Later: Twilio SMS integration
    const student = await Student.findOne({ student_id: studentId });
    const emergencyContacts = student?.emergency_contacts || [];

    console.log('');
    console.log('══════════════════════════════════════════════');
    console.log('🚨 ESCALATION TRIGGERED');
    console.log('══════════════════════════════════════════════');
    console.log(`  Session ID:    ${sessionId}`);
    console.log(`  Student:       ${student?.name || studentId}`);
    console.log(`  Trigger:       ${triggerSource}`);
    console.log(`  Severity:      ${severityLevel}/5`);
    console.log(`  Escalated to:  ${target || 'counsellor'}`);
    console.log(`  Notes:         ${notes || 'none'}`);
    console.log(`  Postgres ID:   ${escalation.id}`);

    if (emergencyContacts.length > 0) {
        console.log('  ── Emergency Contacts ──');
        emergencyContacts.forEach(c => {
            console.log(`    📞 ${c.label || 'Contact'}: ${c.name || ''} — ${c.phone}`);
        });
        console.log('  ✅ ALERT SENT (simulated — integrate Twilio later)');
    } else {
        console.log('  ⚠️  No emergency contacts configured for this student');
    }
    console.log('══════════════════════════════════════════════');
    console.log('');

    return {
        session,
        escalation,
        alertsSent: emergencyContacts.length,
        target: target || 'counsellor',
    };
}


// ─── Flag Message (Peer) ───

/**
 * Peer flags a message as concerning.
 * Doesn't auto-escalate — just marks the message for review.
 */
export async function flagMessageService(sessionId, messageId, { flagReason, flaggedBy }) {
    const session = await ChatSession.findById(sessionId);
    if (!session) throw new ApiError(404, 'Session not found');

    // Verify flaggedBy is the peer on this session
    if (!session.peer_id || session.peer_id.toString() !== flaggedBy.toString()) {
        throw new ApiError(403, 'Only the assigned peer can flag messages');
    }

    const message = session.messages.id(messageId);
    if (!message) throw new ApiError(404, 'Message not found in this session');

    message.flagged = true;
    message.flag_reason = flagReason || 'Concerning content observed by peer';
    await session.save();

    console.log(`🚩 Message flagged by peer in session ${sessionId}: "${message.content.substring(0, 50)}..." — Reason: ${message.flag_reason}`);

    return message;
}


// ─── Get Peer Sessions ───

/**
 * Get all sessions where this peer is the assigned peer.
 */
export async function getPeerSessionsService(peerMongoId, institutionId, { status, limit = 20, offset = 0 } = {}) {
    let filter = { peer_id: peerMongoId, institution_id: institutionId };
    if (status) filter.status = status;

    const [sessions, total] = await Promise.all([
        ChatSession.find(filter)
            .select('-messages')
            .populate('student_id', 'name email department latest_phq_severity')
            .sort({ updatedAt: -1 })
            .skip(offset)
            .limit(limit)
            .lean(),
        ChatSession.countDocuments(filter),
    ]);

    return { sessions, total, limit, offset };
}

// ─── Get Counsellor Sessions ───

/**
 * Get all sessions where this counsellor is the assigned counsellor.
 */
export async function getCounsellorSessionsService(counsellorMongoId, institutionId, { status, limit = 20, offset = 0 } = {}) {
    let filter = { counsellor_id: counsellorMongoId, institution_id: institutionId };
    if (status) filter.status = status;

    const [sessions, total] = await Promise.all([
        ChatSession.find(filter)
            .select('-messages')
            .populate('student_id', 'name email department latest_phq_severity')
            .sort({ updatedAt: -1 })
            .skip(offset)
            .limit(limit)
            .lean(),
        ChatSession.countDocuments(filter),
    ]);

    return { sessions, total, limit, offset };
}
