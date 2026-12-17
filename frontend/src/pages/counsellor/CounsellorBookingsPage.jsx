import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getCounsellorBookings, updateBookingStatus, addCounsellorNotes, cancelBookingAsCounsellor } from '../../services/counsellorService';
import toast from 'react-hot-toast';
import {
    ChevronLeft, Brain, Check, X, Loader2, Calendar, Clock,
    FileText, Video, Phone, Building, User, MessageSquare,
    CheckCircle2, XCircle, AlertCircle, ChevronRight
} from 'lucide-react';

const MODE_ICONS = { in_person: Building, online: Video, phone: Phone };
const MODE_LABELS = { in_person: 'In-Person', online: 'Online', phone: 'Phone' };
const STATUS_STYLES = {
    confirmed: { bg: 'bg-amber-500/15', text: 'text-amber-400', border: 'border-amber-500/30', label: 'Upcoming' },
    completed: { bg: 'bg-emerald-500/15', text: 'text-emerald-400', border: 'border-emerald-500/30', label: 'Completed' },
    cancelled: { bg: 'bg-slate-500/15', text: 'text-slate-400', border: 'border-slate-500/30', label: 'Cancelled' },
    no_show: { bg: 'bg-rose-500/15', text: 'text-rose-400', border: 'border-rose-500/30', label: 'No Show' },
};

export default function CounsellorBookingsPage() {
    const navigate = useNavigate();

    const [bookings, setBookings] = useState([]);
    const [loading, setLoading] = useState(true);
    const [statusFilter, setStatusFilter] = useState('confirmed');
    const [actionLoading, setActionLoading] = useState(null);

    // Notes modal
    const [notesModalId, setNotesModalId] = useState(null);
    const [notesText, setNotesText] = useState('');
    const [notesLoading, setNotesLoading] = useState(false);

    useEffect(() => {
        loadBookings();
    }, [statusFilter]);

    const loadBookings = async () => {
        setLoading(true);
        try {
            const params = {};
            if (statusFilter) params.status = statusFilter;
            const res = await getCounsellorBookings(params);
            setBookings(res.data?.data?.bookings || []);
        } catch {
            toast.error('Failed to load bookings');
        } finally {
            setLoading(false);
        }
    };

    const handleStatusUpdate = async (bookingId, status) => {
        setActionLoading(`${bookingId}-${status}`);
        try {
            await updateBookingStatus(bookingId, status);
            toast.success(status === 'completed' ? 'Marked as completed ✅' : 'Marked as no-show');
            loadBookings();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to update');
        } finally {
            setActionLoading(null);
        }
    };

    const handleCancel = async (bookingId) => {
        setActionLoading(`${bookingId}-cancel`);
        try {
            await cancelBookingAsCounsellor(bookingId, 'Cancelled by counsellor');
            toast.success('Booking cancelled');
            loadBookings();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Cancel failed');
        } finally {
            setActionLoading(null);
        }
    };

    const handleAddNotes = async () => {
        if (!notesText.trim()) return;
        setNotesLoading(true);
        try {
            await addCounsellorNotes(notesModalId, notesText.trim());
            toast.success('Notes saved');
            setNotesModalId(null);
            setNotesText('');
            loadBookings();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to save notes');
        } finally {
            setNotesLoading(false);
        }
    };

    const formatTime = (t) => {
        if (!t) return '';
        const [h, m] = t.split(':');
        const hr = parseInt(h);
        return `${hr > 12 ? hr - 12 : hr || 12}:${m} ${hr >= 12 ? 'PM' : 'AM'}`;
    };

    const formatDate = (d) => new Date(d).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

    const filterTabs = [
        { value: 'confirmed', label: 'Upcoming', icon: AlertCircle, count: null },
        { value: 'completed', label: 'Completed', icon: CheckCircle2, count: null },
        { value: 'cancelled', label: 'Cancelled', icon: XCircle, count: null },
        { value: '', label: 'All', icon: null, count: null },
    ];

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-950 via-amber-950/20 to-slate-950">
            <nav className="border-b border-slate-800 bg-slate-950/80 backdrop-blur-xl sticky top-0 z-50">
                <div className="max-w-5xl mx-auto px-6 py-4 flex items-center gap-4">
                    <button onClick={() => navigate('/counsellor')} className="text-slate-400 hover:text-white"><ChevronLeft size={20} /></button>
                    <Brain className="w-6 h-6 text-amber-400" />
                    <span className="text-lg font-bold text-white">My Bookings</span>
                </div>
            </nav>

            <main className="max-w-5xl mx-auto px-6 py-8 space-y-6">
                {/* Status Filter Tabs */}
                <div className="flex gap-2 overflow-x-auto pb-1">
                    {filterTabs.map(tab => (
                        <button key={tab.value}
                            onClick={() => setStatusFilter(tab.value)}
                            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium whitespace-nowrap transition-all ${statusFilter === tab.value
                                ? 'bg-amber-600 text-white'
                                : 'bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700'
                                }`}>
                            {tab.icon && <tab.icon size={14} />}
                            {tab.label}
                        </button>
                    ))}
                </div>

                {/* Bookings */}
                {loading ? (
                    <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 text-amber-500 animate-spin" /></div>
                ) : bookings.length === 0 ? (
                    <div className="text-center py-20">
                        <Calendar className="w-14 h-14 text-slate-600 mx-auto mb-4" />
                        <p className="text-slate-400 text-lg">No {statusFilter || ''} bookings</p>
                    </div>
                ) : (
                    <div className="space-y-4">
                        {bookings.map(booking => {
                            const status = STATUS_STYLES[booking.status] || STATUS_STYLES.confirmed;
                            const ModeIcon = MODE_ICONS[booking.mode] || Building;

                            return (
                                <div key={booking.id}
                                    className="bg-slate-900/70 border border-slate-800 rounded-2xl p-5 hover:border-slate-700 transition-all">
                                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                                        {/* Left — Details */}
                                        <div className="flex-1 space-y-2">
                                            <div className="flex items-center gap-4 flex-wrap">
                                                <div className="flex items-center gap-2">
                                                    <Calendar className="w-4 h-4 text-amber-400" />
                                                    <span className="text-white font-medium">{formatDate(booking.slot_date)}</span>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <Clock className="w-4 h-4 text-slate-500" />
                                                    <span className="text-slate-300 text-sm">
                                                        {formatTime(booking.slot_start)} — {formatTime(booking.slot_end)}
                                                    </span>
                                                </div>
                                                <div className="flex items-center gap-1 text-xs text-slate-500">
                                                    <ModeIcon size={12} /> {MODE_LABELS[booking.mode]}
                                                </div>
                                            </div>

                                            {/* Student Info */}
                                            {/* <div className="flex items-center gap-2">
                                                <User className="w-4 h-4 text-slate-500" />
                                                <span className="text-sm text-slate-300">Student: {booking.student_id?.substring(0, 8)}...</span>
                                                <span className={`text-xs px-2.5 py-0.5 rounded-full border ${status.bg} ${status.text} ${status.border}`}>{status.label}</span>
                                            </div> */}
                                            {/* Student Info — clickable, navigates to profile */}
                                            <div className="flex items-center gap-2">
                                                <button
                                                    onClick={() => navigate(`/counsellor/students/${booking.student_id}`)}
                                                    className="flex items-center gap-2 group"
                                                >
                                                    <User className="w-4 h-4 text-slate-500 group-hover:text-amber-400 transition-colors" />
                                                    <span className="text-sm text-slate-300 group-hover:text-amber-400 underline underline-offset-2 decoration-slate-600 group-hover:decoration-amber-500 transition-all">
                                                        {booking.student_name || `${booking.student_id?.substring(0, 8)}…`}
                                                    </span>
                                                    <ChevronRight size={12} className="text-slate-600 group-hover:text-amber-400 transition-colors" />
                                                </button>
                                                <span className={`text-xs px-2.5 py-0.5 rounded-full border ${status.bg} ${status.text} ${status.border}`}>
                                                    {status.label}
                                                </span>
                                            </div>

                                            {/* Student Notes */}
                                            {booking.student_notes && (
                                                <div className="flex items-start gap-2">
                                                    <MessageSquare className="w-3.5 h-3.5 text-slate-600 mt-0.5" />
                                                    <p className="text-xs text-slate-500 italic">Student: "{booking.student_notes}"</p>
                                                </div>
                                            )}

                                            {/* Counsellor Notes */}
                                            {booking.counsellor_notes && (
                                                <div className="flex items-start gap-2">
                                                    <FileText className="w-3.5 h-3.5 text-amber-500/60 mt-0.5" />
                                                    <p className="text-xs text-amber-400/70 italic">Your notes: "{booking.counsellor_notes}"</p>
                                                </div>
                                            )}
                                        </div>

                                        {/* Right — Actions (only for confirmed bookings) */}
                                        {booking.status === 'confirmed' && (
                                            <div className="flex items-center gap-2 shrink-0">
                                                {/* Mark Completed */}
                                                <button onClick={() => handleStatusUpdate(booking.id, 'completed')}
                                                    disabled={actionLoading === `${booking.id}-completed`}
                                                    className="flex items-center gap-1.5 px-3 py-2 bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25 border border-emerald-500/30 rounded-xl text-xs font-medium transition-all">
                                                    {actionLoading === `${booking.id}-completed`
                                                        ? <Loader2 size={12} className="animate-spin" />
                                                        : <Check size={12} />}
                                                    Completed
                                                </button>
                                                {/* No Show */}
                                                <button onClick={() => handleStatusUpdate(booking.id, 'no_show')}
                                                    disabled={actionLoading === `${booking.id}-no_show`}
                                                    className="flex items-center gap-1.5 px-3 py-2 bg-rose-500/15 text-rose-400 hover:bg-rose-500/25 border border-rose-500/30 rounded-xl text-xs font-medium transition-all">
                                                    {actionLoading === `${booking.id}-no_show`
                                                        ? <Loader2 size={12} className="animate-spin" />
                                                        : <X size={12} />}
                                                    No Show
                                                </button>
                                                {/* Cancel */}
                                                <button onClick={() => handleCancel(booking.id)}
                                                    disabled={actionLoading === `${booking.id}-cancel`}
                                                    className="flex items-center gap-1.5 px-3 py-2 bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700 rounded-xl text-xs font-medium transition-all">
                                                    {actionLoading === `${booking.id}-cancel`
                                                        ? <Loader2 size={12} className="animate-spin" />
                                                        : <X size={12} />}
                                                    Cancel
                                                </button>
                                                {/* Add Notes */}
                                                <button onClick={() => { setNotesModalId(booking.id); setNotesText(booking.counsellor_notes || ''); }}
                                                    className="flex items-center gap-1.5 px-3 py-2 bg-amber-500/15 text-amber-400 hover:bg-amber-500/25 border border-amber-500/30 rounded-xl text-xs font-medium transition-all">
                                                    <FileText size={12} /> Notes
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}

                {/* Notes Modal */}
                {notesModalId && (
                    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
                        onClick={() => setNotesModalId(null)}>
                        <div className="bg-slate-900 border border-slate-700 rounded-2xl p-6 w-full max-w-md space-y-4"
                            onClick={(e) => e.stopPropagation()}>
                            <h3 className="text-lg font-semibold text-white">Session Notes</h3>
                            <textarea
                                value={notesText}
                                onChange={(e) => setNotesText(e.target.value)}
                                placeholder="Write your session notes here..."
                                rows={5}
                                className="w-full px-4 py-3 bg-slate-800 border border-slate-700 rounded-xl text-white placeholder-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                            />
                            <div className="flex gap-3 justify-end">
                                <button onClick={() => setNotesModalId(null)} className="px-4 py-2 text-slate-400 text-sm hover:text-white">Cancel</button>
                                <button onClick={handleAddNotes} disabled={notesLoading}
                                    className="px-5 py-2 bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white rounded-xl text-sm font-semibold flex items-center gap-2">
                                    {notesLoading ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
                                    Save Notes
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </main>
        </div>
    );
}