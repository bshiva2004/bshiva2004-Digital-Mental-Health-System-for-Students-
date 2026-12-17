import api from '../api/axios';

export const getMyNotifications = (params = {}) =>
    api.get('/notifications', { params });

export const getUnreadCount = () =>
    api.get('/notifications/unread-count');

export const markNotificationAsRead = (notificationId) =>
    api.patch(`/notifications/${notificationId}/read`);

export const markAllNotificationsAsRead = () =>
    api.patch('/notifications/read-all');
