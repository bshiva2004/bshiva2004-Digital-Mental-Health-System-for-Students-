/**
 * Standardized error class with HTTP status code.
 * Thrown inside asyncHandler — caught by error middleware.
 * Usage: throw new ApiError(404, 'Resource not found');
 */
export class ApiError extends Error {
    constructor(statusCode, message = 'Something went wrong', errors = []) {
        super(message);
        this.statusCode = statusCode;
        this.data = null;
        this.success = false;
        this.errors = errors;
    }
}
