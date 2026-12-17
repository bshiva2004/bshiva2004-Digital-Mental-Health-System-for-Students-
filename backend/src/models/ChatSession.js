import { Schema, model, Types } from 'mongoose';

// ─── Embedded Message Schema ───
const MessageSchema = new Schema({
    sender_role:        { type: String, enum: ['student', 'chatbot', 'peer', 'counsellor'], required: true },
    sender_id:          { type: Types.ObjectId, default: null },  // null for chatbot
    content:            { type: String, required: true },
    retrieved_doc_ids:  [{ type: String }],     // chroma_doc_ids used by RAG for this reply
    sentiment_score:    { type: Number, default: null },  // -1 to 1, from AI service
    flagged:            { type: Boolean, default: false },
    flag_reason:        { type: String },
    sent_at:            { type: Date, default: Date.now },
    resources:          [{ type: Schema.Types.Mixed }], // Snapshot of recommended resources
}, { _id: true });

// ─── Chat Session Schema ───
const ChatSessionSchema = new Schema({
    student_id:         { type: Types.ObjectId, ref: 'Student', required: true },
    session_type:       { type: String, enum: ['chatbot', 'peer', 'counsellor', 'group'], required: true },
    status:             { type: String, enum: ['active', 'closed', 'escalated'], default: 'active' },
    escalation_level:   { type: Number, min: 0, max: 5, default: 0 },
    // 0 = normal, 1-2 = mild concern flagged, 3+ = escalation triggered

    peer_id:            { type: Types.ObjectId, ref: 'Student', default: null },  // peer is a Student with role='peer'
    counsellor_id:      { type: Types.ObjectId, ref: 'Counsellor', default: null },
    institution_id:     { type: String, required: true, index: true },

    // Postgres escalation UUID stored as string (cross-DB reference)
    escalation_ref:     { type: String, default: null },

    messages:           [MessageSchema],

    // Session-level metadata
    phq_score_at_start: { type: Number, default: null },
    summary:            { type: String, default: null },  // AI-generated session summary
    ended_at:           { type: Date, default: null },
}, { timestamps: true });

ChatSessionSchema.index({ student_id: 1, createdAt: -1 });
ChatSessionSchema.index({ status: 1 });
ChatSessionSchema.index({ 'messages.flagged': 1 });

export const ChatSession = model('ChatSession', ChatSessionSchema);
