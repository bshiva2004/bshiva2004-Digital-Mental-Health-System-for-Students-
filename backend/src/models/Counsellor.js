import { Schema, model } from 'mongoose';

const CounsellorSchema = new Schema({
    name:               { type: String, required: true },
    email:              { type: String, required: true, unique: true, lowercase: true },
    phone:              { type: String, required: true },
    password_hash:      { type: String, required: true },
    employee_id:        { type: String, unique: true, sparse: true },
    institution_id:     { type: String, required: true, index: true },
    specialization:     [{ type: String }],     // ['anxiety', 'depression', 'academic_stress']
    languages:          [{ type: String }],
    qualifications:     [{ type: String }],
    max_slots_per_day:  { type: Number, default: 8 },
    is_available:       { type: Boolean, default: true },
    total_sessions:     { type: Number, default: 0 },
    profile_bio:        { type: String },
}, { timestamps: true });

export const Counsellor = model('Counsellor', CounsellorSchema);
