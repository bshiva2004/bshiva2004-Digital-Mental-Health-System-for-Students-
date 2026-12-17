import { Schema, model, Types } from 'mongoose';

const StudentSchema = new Schema({
    student_id:             { type: String, required: true, unique: true, index: true },
    name:                   { type: String, required: true },
    email:                  { type: String, required: true, unique: true, lowercase: true, index: true },
    phone:                  { type: String },
    date_of_birth:          { type: Date, default: null },
    password_hash:          { type: String, required: true },
    roll_number:            { type: String, unique: true, sparse: true },
    department:             { type: String },
    year_of_study:          { type: Number, min: 1, max: 6 },
    gender:                 { type: String, enum: ['male', 'female', 'non_binary', 'prefer_not_to_say'] },
    preferred_language:     { type: String, default: 'en' },
    is_anonymous:           { type: Boolean, default: false },
    institution_id:         { type: String, required: true, index: true },

    // Multi-role: student can also be a peer
    roles:                  { type: [String], enum: ['student', 'peer'], default: ['student'] },

    // Soft references — peer is now another Student with roles=['student','peer']
    assigned_peer_id:       { type: Types.ObjectId, ref: 'Student', default: null },

    // ─── Peer-specific fields (only populated when roles includes 'peer') ───
    is_trained:             { type: Boolean, default: false },
    training_completed_at:  { type: Date, default: null },
    languages_spoken:       [{ type: String }],
    availability_notes:     { type: String, default: null },
    total_sessions_handled: { type: Number, default: 0 },
    peer_rating:            { type: Number, min: 0, max: 5, default: null },

    // Denormalized cache — source of truth is Postgres phq_assessments
    latest_phq_score:       { type: Number, default: null },
    latest_phq_severity:    { type: String, default: null },
    latest_phq_taken_at:    { type: Date, default: null },

    // Emergency contacts for escalation SMS (frozen at escalation time)
    emergency_contacts: [{
        label:  { type: String },   // 'parent', 'guardian', 'friend'
        name:   { type: String },
        phone:  { type: String, required: true },
    }],

    is_active:              { type: Boolean, default: true },
    last_active_at:         { type: Date, default: Date.now },
}, { timestamps: true });


StudentSchema.index({ department: 1, year_of_study: 1 });
StudentSchema.index({ latest_phq_severity: 1 });
StudentSchema.index({ roles: 1 });

export const Student = model('Student', StudentSchema);
