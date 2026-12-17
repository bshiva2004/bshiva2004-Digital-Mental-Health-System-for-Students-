import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import config from './config/env.js';
import errorHandler from './middleware/error.middleware.js';
import { pingPostgres } from './config/postgres.js';
import { pingMongo } from './config/mongo.js';
import {
    authRoutes,
    studentRoutes,
    counsellorRoutes,
    adminRoutes,
    bookingRoutes,
    assessmentRoutes,
    escalationRoutes,
    resourceRoutes,
    peerRoutes,
    chatRoutes,
    notificationRoutes,
    chatbotDocumentRoutes,
} from './routes/index.js';

const app = express();

// ─── Global Middleware ───
app.use(helmet());
app.use(cors({
    origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
    credentials: true,
}));
app.use(morgan('dev'));
app.use((req, res, next) => {
    if (req.originalUrl.startsWith('/api/chatbot-documents/upload')) {
        return express.json({ limit: '25mb' })(req, res, next);
    }
    return express.json({ limit: '16kb' })(req, res, next);
});
app.use(express.urlencoded({ extended: true, limit: '16kb' }));
app.use(cookieParser(config.cookieSecret)); // signed cookies

// ─── Health Check ───
app.get('/health', async (_req, res) => {
    try {
        const pgResult = await pingPostgres();
        const mongoResult = pingMongo();

        res.status(200).json({
            success: true,
            service: 'manas-backend',
            uptime: process.uptime(),
            postgres: pgResult ? 'connected' : 'disconnected',
            mongo: mongoResult.connected ? 'connected' : 'disconnected',
            timestamp: new Date().toISOString(),
        });
    } catch (err) {
        res.status(503).json({
            success: false,
            service: 'manas-backend',
            error: err.message,
        });
    }
});

// ─── API Routes ───
app.use('/api/auth', authRoutes);
app.use('/api/students', studentRoutes);
app.use('/api/counsellors', counsellorRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/assessments', assessmentRoutes);
app.use('/api/escalations', escalationRoutes);
app.use('/api/resources', resourceRoutes);
app.use('/api/peers', peerRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/chatbot-documents', chatbotDocumentRoutes);

// ─── 404 ───
app.use((_req, res) => {
    res.status(404).json({
        success: false,
        statusCode: 404,
        message: 'Route not found',
    });
});

// ─── Global Error Handler (must be last) ───
app.use(errorHandler);

export default app;
