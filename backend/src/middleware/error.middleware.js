import { ApiError } from '../utils/ApiError.js';

/**
 * Global error handler — catches ApiError and unexpected errors.
 * Must be registered LAST with app.use().
 */
// eslint-disable-next-line no-unused-vars
const errorHandler = (err, _req, res, _next) => {
    // If it's our custom ApiError
    if (err instanceof ApiError) {
        return res.status(err.statusCode).json({
            success: false,
            statusCode: err.statusCode,
            message: err.message,
            errors: err.errors,
            data: null,
        });
    }

    // Mongoose validation error
    if (err.name === 'ValidationError') {
        const messages = Object.values(err.errors).map((e) => e.message);
        return res.status(400).json({
            success: false,
            statusCode: 400,
            message: 'Validation failed',
            errors: messages,
            data: null,
        });
    }

    // Mongoose duplicate key
    if (err.code === 11000) {
        const field = Object.keys(err.keyValue).join(', ');
        return res.status(409).json({
            success: false,
            statusCode: 409,
            message: `Duplicate value for: ${field}`,
            errors: [],
            data: null,
        });
    }

    // PostgreSQL unique violation
    if (err.code === '23505') {
        return res.status(409).json({
            success: false,
            statusCode: 409,
            message: `Database constraint violation: ${err.detail || err.message}`,
            errors: [],
            data: null,
        });
    }

    // Fallback — unexpected error
    console.error(' Unhandled Error:', err);
    return res.status(500).json({
        success: false,
        statusCode: 500,
        message: process.env.NODE_ENV === 'production' ? 'Internal server error' : err.message,
        errors: [],
        data: null,
    });
};

export default errorHandler;
