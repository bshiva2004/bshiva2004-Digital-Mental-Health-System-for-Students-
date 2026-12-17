import { useState, useEffect, useRef } from 'react';
import { Bell, Check, CheckCheck, AlertTriangle, Calendar, Sparkles } from 'lucide-react';
import {
    getMyNotifications,
    markNotificationAsRead,
    markAllNotificationsAsRead,
} from '../services/notificationService';

export default function NotificationBell({ accent = 'indigo' }) {
    const [open, setOpen] = useState(false);
    const [notifications, setNotifications] = useState([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [loading, setLoading] = useState(false);
    const dropdownRef = useRef(null);

    const badgeColor = {
        indigo: 'bg-indigo-500',
        amber: 'bg-amber-500',
        rose: 'bg-rose-500',
        emerald: 'bg-emerald-500',
    }[accent] || 'bg-indigo-500';

    useEffect(() => {
        fetchNotifications();
        const interval = setInterval(fetchNotifications, 30000);
        return () => clearInterval(interval);
    }, []);

    useEffect(() => {
        const handleClickOutside = (e) => {
            if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
                setOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const fetchNotifications = async () => {
        try {
            const res = await getMyNotifications({ limit: 15, offset: 0 });
            const data = res.data?.data;
            if (data) {
                setNotifications(data.notifications || []);
                setUnreadCount(data.unreadCount || 0);
            }
        } catch {
            // Silently ignore polling errors
        }
    };

    const handleToggle = () => {
        const next = !open;
        setOpen(next);
        if (next) {
            setLoading(true);
            fetchNotifications().finally(() => setLoading(false));
        }
    };

    const handleMarkRead = async (id) => {
        try {
            await markNotificationAsRead(id);
            setNotifications((prev) =>
                prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
            );
            setUnreadCount((c) => Math.max(0, c - 1));
        } catch { /* ignore */ }
    };

    const handleMarkAllRead = async () => {
        try {
            await markAllNotificationsAsRead();
            setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
            setUnreadCount(0);
        } catch { /* ignore */ }
    };

    const getIcon = (type) => {
        if (type?.includes('risk') || type?.includes('escalation')) {
            return <AlertTriangle size={14} className="text-rose-400 shrink-0 mt-0.5" />;
        }
        if (type?.includes('booking')) {
            return <Calendar size={14} className="text-amber-400 shrink-0 mt-0.5" />;
        }
        return <Sparkles size={14} className="text-indigo-400 shrink-0 mt-0.5" />;
    };

    return (
        <div className="relative" ref={dropdownRef}>
            <button
                onClick={handleToggle}
                className="relative text-slate-400 hover:text-white transition-colors p-1.5 rounded-lg hover:bg-slate-800/60"
                title="Notifications"
            >
                <Bell size={19} />
                {unreadCount > 0 && (
                    <span className={`absolute -top-1 -right-1 w-4 h-4 ${badgeColor} text-white text-[10px] font-bold rounded-full flex items-center justify-center`}>
                        {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                )}
            </button>

            {open && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl z-50 overflow-hidden">
                    <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
                        <span className="text-sm font-semibold text-white">Notifications</span>
                        {unreadCount > 0 && (
                            <button
                                onClick={handleMarkAllRead}
                                className="text-xs text-indigo-400 hover:text-indigo-300 flex items-center gap-1"
                            >
                                <CheckCheck size={13} /> Mark all read
                            </button>
                        )}
                    </div>

                    <div className="max-h-80 overflow-y-auto divide-y divide-slate-800/70">
                        {loading ? (
                            <div className="py-8 text-center text-xs text-slate-500">Loading...</div>
                        ) : notifications.length === 0 ? (
                            <div className="py-8 text-center text-xs text-slate-500">No notifications yet.</div>
                        ) : (
                            notifications.map((n) => (
                                <div
                                    key={n.id}
                                    className={`px-4 py-3 flex items-start gap-3 transition-colors ${n.is_read ? 'opacity-65' : 'bg-slate-800/40'}`}
                                >
                                    {getIcon(n.type)}
                                    <div className="flex-1 min-w-0">
                                        <p className="text-xs text-slate-200 leading-relaxed">{n.content}</p>
                                        <p className="text-[10px] text-slate-500 mt-1">
                                            {new Date(n.sent_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                                        </p>
                                    </div>
                                    {!n.is_read && (
                                        <button
                                            onClick={() => handleMarkRead(n.id)}
                                            className="text-slate-500 hover:text-emerald-400 p-1"
                                            title="Mark as read"
                                        >
                                            <Check size={13} />
                                        </button>
                                    )}
                                </div>
                            ))
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
