import express, { Router } from 'express';
import { verifyJWT } from '../middleware/auth.middleware.js';
import { requireRole } from '../middleware/role.middleware.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { ApiError } from '../utils/ApiError.js';

const router = Router();
const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://localhost:8001';

router.use(verifyJWT);

router.get('/', asyncHandler(async (_req, res) => {
    try {
        const resp = await fetch(`${AI_SERVICE_URL}/health`, { signal: AbortSignal.timeout(4000) });
        const data = resp.ok ? await resp.json() : null;
        return res.status(200).json(new ApiResponse(200, data?.chroma || { doc_count: 0 }, 'RAG status'));
    } catch {
        return res.status(200).json(new ApiResponse(200, { doc_count: 0, status: 'unreachable' }, 'RAG status'));
    }
}));

// Admin PDF ingestion proxy -> FastAPI POST /ingest/knowledge
router.post(
    '/upload',
    requireRole('admin'),
    express.json({ limit: '25mb' }),
    asyncHandler(async (req, res) => {
        const { filename, source_name, reset = false, content_base64 } = req.body;

        if (!filename || !source_name || !content_base64) {
            throw new ApiError(400, 'filename, source_name, and content_base64 are required');
        }
        if (!filename.toLowerCase().endsWith('.pdf')) {
            throw new ApiError(400, 'Only PDF files are supported');
        }

        const buffer = Buffer.from(content_base64, 'base64');
        const formData = new FormData();
        formData.append('file', new Blob([buffer], { type: 'application/pdf' }), filename);
        formData.append('source_name', source_name);
        formData.append('reset', String(Boolean(reset)));

        const resp = await fetch(`${AI_SERVICE_URL}/ingest/knowledge`, {
            method: 'POST',
            body: formData,
        });

        const text = await resp.text();
        let parsed;
        try {
            parsed = JSON.parse(text);
        } catch {
            parsed = { raw: text };
        }

        if (!resp.ok) {
            throw new ApiError(resp.status, parsed?.detail || 'Knowledge ingestion failed');
        }

        res.status(201).json(new ApiResponse(201, parsed, 'Knowledge PDF ingested into ChromaDB'));
    })
);

export default router;
