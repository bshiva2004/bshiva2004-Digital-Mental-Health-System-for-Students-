import { Schema, model, Types } from 'mongoose';

const ResourceSchema = new Schema({
    title:          { type: String, required: true },
    description:    { type: String },
    type:           { type: String, enum: ['video', 'audio', 'article', 'exercise', 'infographic'], required: true },
    language:       { type: String, default: 'en' },
    url:            { type: String, required: true },
    thumbnail_url:  { type: String },
    tags:           [{ type: String }],         // ['anxiety', 'sleep', 'breathing']
    duration_mins:  { type: Number },           // for video/audio

    // PHQ score range this resource targets
    min_phq_score:  { type: Number, default: 0 },
    max_phq_score:  { type: Number, default: 27 },
    target_severity: [{ type: String }],        // ['minimal', 'mild', 'moderate']

    uploaded_by:    { type: Types.ObjectId, ref: 'Admin', required: true },
    is_active:      { type: Boolean, default: true },
    view_count:     { type: Number, default: 0 },

    // Engagement — like system
    like_count:     { type: Number, default: 0 },
    liked_by:       [{ type: Types.ObjectId, ref: 'Student' }],
    save_count:     { type: Number, default: 0 },
    saved_by:       [{ type: Types.ObjectId, ref: 'Student' }],
}, { timestamps: true });

ResourceSchema.index({ tags: 1 });
ResourceSchema.index({ min_phq_score: 1, max_phq_score: 1 });
ResourceSchema.index({ language: 1, is_active: 1 });
ResourceSchema.index({ like_count: -1 });

export const Resource = model('Resource', ResourceSchema);
