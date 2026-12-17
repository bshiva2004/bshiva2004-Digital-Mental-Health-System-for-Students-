import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import {
    getMyNotificationsService,
    getUnreadCountService,
    markAsReadService,
    markAllAsReadService,
} from '../services/notification.service.js';

function getRecipientIds(req) {
    return [req.user?._id?.toString(), req.studentId].filter(Boolean);
}

// @desc    Get notifications for authenticated user
// @route   GET /api/notifications
// @access  Any authenticated
export const getMyNotifications = asyncHandler(async (req, res) => {
    const { limit = 20, offset = 0, unread_only } = req.query;
    const result = await getMyNotificationsService(getRecipientIds(req), req.institutionId, {
        limit: parseInt(limit, 10),
        offset: parseInt(offset, 10),
        unreadOnly: unread_only === 'true',
    });
    res.status(200).json(new ApiResponse(200, result, 'Notifications retrieved'));
});

// @desc    Get unread notification count
// @route   GET /api/notifications/unread-count
// @access  Any authenticated
export const getUnreadCount = asyncHandler(async (req, res) => {
    const result = await getUnreadCountService(getRecipientIds(req), req.institutionId);
    res.status(200).json(new ApiResponse(200, result, 'Unread notification count'));
});

// @desc    Mark a single notification as read
// @route   PATCH /api/notifications/:notificationId/read
// @access  Any authenticated
export const markAsRead = asyncHandler(async (req, res) => {
    const notification = await markAsReadService(
        req.params.notificationId,
        getRecipientIds(req),
        req.institutionId
    );
    res.status(200).json(new ApiResponse(200, notification, 'Notification marked as read'));
});

// @desc    Mark all notifications as read
// @route   PATCH /api/notifications/read-all
// @access  Any authenticated
export const markAllAsRead = asyncHandler(async (req, res) => {
    const result = await markAllAsReadService(getRecipientIds(req), req.institutionId);
    res.status(200).json(new ApiResponse(200, result, 'All notifications marked as read'));
});
