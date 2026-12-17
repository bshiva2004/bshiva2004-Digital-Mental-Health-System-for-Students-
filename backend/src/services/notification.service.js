import { query } from '../config/postgres.js';
import { ApiError } from '../utils/ApiError.js';

/**
 * Create an in-app (or multi-channel) notification record in PostgreSQL.
 */
export async function createNotificationService({
    institutionId,
    recipientId,
    recipientRole,
    channel = 'in_app',
    type,
    content,
    metadata = null,
}) {
    if (!institutionId || !recipientId || !recipientRole || !type || !content) {
        return null;
    }

    try {
        const result = await query(
            `INSERT INTO notifications
                (institution_id, recipient_id, recipient_role, channel, type, content, metadata)
             VALUES ($1, $2, $3, $4, $5, $6, $7)
             RETURNING *`,
            [
                institutionId,
                recipientId.toString(),
                recipientRole,
                channel,
                type,
                content,
                metadata ? JSON.stringify(metadata) : null,
            ]
        );
        return result.rows[0] || null;
    } catch (err) {
        console.error('⚠️ Failed to create notification:', err.message);
        return null;
    }
}

/**
 * Bulk-create notifications for multiple recipients safely.
 */
export async function createBulkNotificationsService(items = []) {
    const validItems = items.filter(
        (item) => item && item.institutionId && item.recipientId && item.recipientRole && item.type && item.content
    );
    if (validItems.length === 0) return [];

    const results = await Promise.all(validItems.map((item) => createNotificationService(item)));
    return results.filter(Boolean);
}

/**
 * Get paginated notifications for the authenticated user.
 */
export async function getMyNotificationsService(recipientIds, institutionId, { limit = 20, offset = 0, unreadOnly = false } = {}) {
    const ids = Array.isArray(recipientIds) ? recipientIds.filter(Boolean).map(String) : [String(recipientIds)];
    if (ids.length === 0) return { notifications: [], total: 0, unreadCount: 0, limit, offset };

    const conditions = [`institution_id = $1`, `recipient_id = ANY($2)`];
    const params = [institutionId, ids];

    if (unreadOnly) {
        conditions.push(`is_read = FALSE`);
    }

    const whereClause = conditions.join(' AND ');

    const [listRes, countRes, unreadRes] = await Promise.all([
        query(
            `SELECT * FROM notifications
             WHERE ${whereClause}
             ORDER BY sent_at DESC
             LIMIT $3 OFFSET $4`,
            [...params, limit, offset]
        ),
        query(`SELECT COUNT(*) FROM notifications WHERE ${whereClause}`, params),
        query(
            `SELECT COUNT(*) FROM notifications
             WHERE institution_id = $1 AND recipient_id = ANY($2) AND is_read = FALSE`,
            [institutionId, ids]
        ),
    ]);

    return {
        notifications: listRes.rows,
        total: parseInt(countRes.rows[0]?.count || '0', 10),
        unreadCount: parseInt(unreadRes.rows[0]?.count || '0', 10),
        limit,
        offset,
    };
}

/**
 * Get unread notification count.
 */
export async function getUnreadCountService(recipientIds, institutionId) {
    const ids = Array.isArray(recipientIds) ? recipientIds.filter(Boolean).map(String) : [String(recipientIds)];
    if (ids.length === 0) return { unreadCount: 0 };

    const result = await query(
        `SELECT COUNT(*) FROM notifications
         WHERE institution_id = $1 AND recipient_id = ANY($2) AND is_read = FALSE`,
        [institutionId, ids]
    );

    return { unreadCount: parseInt(result.rows[0]?.count || '0', 10) };
}

/**
 * Mark a single notification as read.
 */
export async function markAsReadService(notificationId, recipientIds, institutionId) {
    const ids = Array.isArray(recipientIds) ? recipientIds.filter(Boolean).map(String) : [String(recipientIds)];

    const result = await query(
        `UPDATE notifications
         SET is_read = TRUE
         WHERE id = $1 AND institution_id = $2 AND recipient_id = ANY($3)
         RETURNING *`,
        [notificationId, institutionId, ids]
    );

    if (result.rows.length === 0) {
        throw new ApiError(404, 'Notification not found');
    }

    return result.rows[0];
}

/**
 * Mark all notifications as read for user.
 */
export async function markAllAsReadService(recipientIds, institutionId) {
    const ids = Array.isArray(recipientIds) ? recipientIds.filter(Boolean).map(String) : [String(recipientIds)];

    const result = await query(
        `UPDATE notifications
         SET is_read = TRUE
         WHERE institution_id = $1 AND recipient_id = ANY($2) AND is_read = FALSE`,
        [institutionId, ids]
    );

    return { updatedCount: result.rowCount || 0 };
}
