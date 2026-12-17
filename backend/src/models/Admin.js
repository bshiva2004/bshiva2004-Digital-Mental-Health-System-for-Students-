import { Schema, model } from 'mongoose';

const AdminSchema = new Schema({
    name:           { type: String, required: true },
    email:          { type: String, required: true, unique: true, lowercase: true },
    password_hash:  { type: String, required: true },
    role:           { type: String, enum: ['super_admin', 'institution_admin', 'viewer'], default: 'institution_admin' },
    institution_id: { type: String, required: true, index: true },
    permissions:    [{ type: String }],     // fine-grained feature flags
}, { timestamps: true });

export const Admin = model('Admin', AdminSchema);
