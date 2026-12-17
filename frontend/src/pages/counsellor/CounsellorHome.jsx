import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { getCounsellorBookings } from '../../services/counsellorService';
import { Brain, Calendar, Users, ClipboardList, AlertTriangle, LogOut, Bell, MessageCircle } from 'lucide-react';
import NotificationBell from '../../components/NotificationBell';

export default function CounsellorHome() {
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const [pendingCount, setPendingCount] = useState(0);

    useEffect(() => {
        loadPendingCount();
    }, []);

    const loadPendingCount = async () => {
        try {
            const res = await getCounsellorBookings({ status: 'confirmed', limit: 100 });
            const bookings = res.data?.data?.bookings || [];
            setPendingCount(bookings.length);
        } catch { /* ignore */ }
    };

    const features = [
        { icon: Calendar, label: 'My Slots', desc: 'Manage availability & time slots', path: '/counsellor/slots', color: 'from-amber-500 to-orange-500' },
        { icon: Users, label: 'Bookings', desc: 'View upcoming student sessions', path: '/counsellor/bookings', color: 'from-indigo-500 to-violet-500', badge: pendingCount },
        { icon: MessageCircle, label: 'Student Chats', desc: 'Message with assigned students', path: '/counsellor/chats', color: 'from-sky-500 to-blue-500' },
        { icon: AlertTriangle, label: 'Escalations', desc: 'Review assigned escalation cases', path: '/counsellor/escalations', color: 'from-rose-500 to-pink-500' },
        { icon: ClipboardList, label: 'Session Notes', desc: 'Write & review counselling notes', path: '/counsellor/notes', color: 'from-emerald-500 to-teal-500' },
    ];

    const handleLogout = async () => {
        await logout();
        navigate('/login');
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-950 via-amber-950/30 to-slate-950">
            <nav className="border-b border-slate-800 bg-slate-950/80 backdrop-blur-xl sticky top-0 z-50">
                <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <Brain className="w-7 h-7 text-amber-400" />
                        <span className="text-xl font-bold text-white">MANAS</span>
                        <span className="text-xs bg-amber-500/20 text-amber-400 px-2 py-0.5 rounded-full font-medium">Counsellor</span>
                    </div>
                    <div className="flex items-center gap-4">
                        <NotificationBell accent="amber" />
                        <span className="text-slate-400 text-sm">Dr. {user?.name?.split(' ')[0]}</span>
                        <button onClick={handleLogout} className="text-slate-500 hover:text-rose-400 transition-colors">
                            <LogOut size={18} />
                        </button>
                    </div>
                </div>
            </nav>

            <main className="max-w-6xl mx-auto px-6 py-10">
                <div className="mb-10">
                    <h1 className="text-3xl font-bold text-white mb-2">Counsellor Dashboard 🩺</h1>
                    <p className="text-slate-400">Manage your slots, bookings, and escalation cases.</p>
                </div>

                {/* Pending Bookings Alert */}
                {pendingCount > 0 && (
                    <button onClick={() => navigate('/counsellor/bookings')}
                        className="w-full bg-amber-500/10 border border-amber-500/25 rounded-2xl p-5 mb-8 flex items-center gap-4 hover:bg-amber-500/15 transition-all text-left">
                        <div className="w-12 h-12 bg-amber-500/20 rounded-xl flex items-center justify-center">
                            <Bell className="w-6 h-6 text-amber-400" />
                        </div>
                        <div className="flex-1">
                            <p className="text-amber-400 font-semibold">{pendingCount} upcoming booking{pendingCount > 1 ? 's' : ''}</p>
                            <p className="text-sm text-slate-400">Review and manage student sessions</p>
                        </div>
                        <span className="text-amber-400 text-sm font-medium">View →</span>
                    </button>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {features.map((f) => (
                        <button
                            key={f.label}
                            onClick={() => navigate(f.path)}
                            className="group relative bg-slate-900/60 border border-slate-800 rounded-2xl p-6 text-left hover:border-slate-700 transition-all duration-300"
                        >
                            {/* Badge for bookings count */}
                            {f.badge > 0 && (
                                <span className="absolute top-4 right-4 w-6 h-6 bg-amber-500 text-white text-xs font-bold rounded-full flex items-center justify-center">
                                    {f.badge > 9 ? '9+' : f.badge}
                                </span>
                            )}
                            <div className={`inline-flex items-center justify-center w-12 h-12 bg-gradient-to-br ${f.color} rounded-xl mb-4 group-hover:scale-110 transition-transform`}>
                                <f.icon className="w-6 h-6 text-white" />
                            </div>
                            <h3 className="text-lg font-semibold text-white mb-1">{f.label}</h3>
                            <p className="text-sm text-slate-400">{f.desc}</p>
                        </button>
                    ))}
                </div>
            </main>
        </div>
    );
}
