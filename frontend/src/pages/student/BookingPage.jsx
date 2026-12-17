import { useState, useEffect, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useTranslation } from 'react-i18next';
import i18n from '../../i18n';
import {
    getAvailableSlots, createBooking, getMyBookings, cancelBooking,
    getAvailableCounsellors,
} from '../../services/bookingService';
import toast from 'react-hot-toast';
import {
    ChevronLeft, Brain, Calendar, Clock, MapPin, User, Star,
    Check, X, Loader2, CalendarDays, Video, Phone, Building,
    ChevronRight, AlertCircle, MessageSquare,
} from 'lucide-react';

const MODE_ICONS = {
    in_person: Building,
    online: Video,
    phone: Phone,
};

const STATUS_STYLES = {
    confirmed: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    cancelled: 'bg-slate-500/15 text-slate-400 border-slate-500/30',
    completed: 'bg-indigo-500/15 text-indigo-400 border-indigo-500/30',
    no_show: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
};

export default function BookingPage() {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const referralEscalationId = searchParams.get('escalationId') || '';
    const initialCounsellorId = searchParams.get('counsellorId') || '';
    const { language } = useAuth();
    const { t } = useTranslation();

    useEffect(() => {
        if (language) i18n.changeLanguage(language);
    }, [language]);

    // MODE_LABELS is derived via t() so it reacts to language changes
    const MODE_LABELS = {
        in_person: t('mode_in_person'),
        online: t('mode_online'),
        phone: t('mode_phone'),
    };

    const [view, setView] = useState('slots');
    const [slots, setSlots] = useState([]);
    const [counsellors, setCounsellors] = useState([]);
    const [loading, setLoading] = useState(true);

    // Filters
    const [filterDate, setFilterDate] = useState('');
    const [filterCounsellor, setFilterCounsellor] = useState(initialCounsellorId);
    const [filterMode, setFilterMode] = useState('');
    // Hover card
    const [hoveredCounsellor, setHoveredCounsellor] = useState(null);

    // Confirmation
    const [selectedSlot, setSelectedSlot] = useState(null);
    const [studentNotes, setStudentNotes] = useState('');
    const [isBooking, setIsBooking] = useState(false);

    // My bookings
    const [bookings, setBookings] = useState([]);
    const [bookingsLoading, setBookingsLoading] = useState(false);
    const [cancellingId, setCancellingId] = useState(null);

    useEffect(() => {
        loadInitial();
    }, []);

    const loadInitial = async () => {
        setLoading(true);
        try {
            const [slotsRes, counsellorsRes] = await Promise.all([
                getAvailableSlots(),
                getAvailableCounsellors(),
            ]);
            setSlots(slotsRes.data?.data?.slots || []);
            setCounsellors(counsellorsRes.data?.data || []);
        } catch {
            toast.error(t('toast_slots_fail'));
        } finally {
            setLoading(false);
        }
    };

    const loadFilteredSlots = async () => {
        setLoading(true);
        try {
            const params = {};
            if (filterDate) params.date = filterDate;
            if (filterCounsellor) params.counsellor_id = filterCounsellor;
            if (filterMode) params.mode = filterMode;
            const res = await getAvailableSlots(params);
            setSlots(res.data?.data?.slots || []);
        } catch {
            toast.error(t('toast_slots_fail'));
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (view === 'slots') loadFilteredSlots();
    }, [filterDate, filterCounsellor, filterMode]);

    const loadMyBookings = async () => {
        setBookingsLoading(true);
        try {
            const res = await getMyBookings(50, 0);
            setBookings(res.data?.data?.bookings || []);
        } catch {
            toast.error(t('toast_bookings_fail'));
        } finally {
            setBookingsLoading(false);
        }
    };

    const groupedSlots = useMemo(() => {
        const groups = {};
        slots.forEach(slot => {
            const date = slot.slot_date?.split('T')[0] || slot.slot_date;
            if (!groups[date]) groups[date] = [];
            groups[date].push(slot);
        });
        return Object.entries(groups).sort(([a], [b]) => a.localeCompare(b));
    }, [slots]);

    const counsellorMap = useMemo(() => {
        const map = {};
        counsellors.forEach(c => { map[c._id] = c; });
        return map;
    }, [counsellors]);

    const handleBook = async () => {
        if (!selectedSlot) return;
        setIsBooking(true);
        try {
            await createBooking({
                slot_id: selectedSlot.id,
                student_notes: studentNotes || undefined,
                booking_type: referralEscalationId ? 'escalation' : 'self',
                escalation_id: referralEscalationId || undefined,
            });
            toast.success(t('toast_booking_success'));
            setSelectedSlot(null);
            setStudentNotes('');
            setView('bookings');
            loadMyBookings();
            loadFilteredSlots();
        } catch (err) {
            toast.error(err.response?.data?.message || t('toast_booking_fail'));
        } finally {
            setIsBooking(false);
        }
    };

    const handleCancel = async (bookingId) => {
        setCancellingId(bookingId);
        try {
            await cancelBooking(bookingId, 'Cancelled by student');
            toast.success(t('toast_cancel_success'));
            loadMyBookings();
        } catch (err) {
            toast.error(err.response?.data?.message || t('toast_cancel_fail'));
        } finally {
            setCancellingId(null);
        }
    };

    const formatTime = (time) => {
        if (!time) return '';
        const [h, m] = time.split(':');
        const hour = parseInt(h);
        const ampm = hour >= 12 ? 'PM' : 'AM';
        return `${hour > 12 ? hour - 12 : hour || 12}:${m} ${ampm}`;
    };

    const formatDate = (d) => {
        const date = new Date(d);
        return date.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
    };

    const formatFullDate = (d) => {
        const date = new Date(d);
        return date.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-950">
            {/* Navbar */}
            <nav className="border-b border-slate-800 bg-slate-950/80 backdrop-blur-xl sticky top-0 z-50">
                <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <button onClick={() => navigate('/student')} className="text-slate-400 hover:text-white transition-colors">
                            <ChevronLeft size={20} />
                        </button>
                        <Brain className="w-6 h-6 text-indigo-400" />
                        <span className="text-lg font-bold text-white">{t('booking_title')}</span>
                    </div>
                    {/* View toggle */}
                    <div className="flex bg-slate-800 rounded-lg p-0.5">
                        <button onClick={() => setView('slots')}
                            className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all ${view === 'slots' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`}>
                            {t('available_slots')}
                        </button>
                        <button onClick={() => { setView('bookings'); loadMyBookings(); }}
                            className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all ${view === 'bookings' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`}>
                            {t('my_bookings')}
                        </button>
                    </div>
                </div>
            </nav>

            <main className="max-w-5xl mx-auto px-6 py-8">

                {/* ═══ AVAILABLE SLOTS ═══ */}
                {view === 'slots' && (
                    <div className="space-y-6">
                        {/* Filters */}
                        <div className="flex flex-wrap gap-3 items-end">
                            <div>
                                <label className="block text-xs text-slate-500 mb-1">{t('filter_date')}</label>
                                <input type="date" value={filterDate} onChange={(e) => setFilterDate(e.target.value)}
                                    min={new Date().toISOString().split('T')[0]}
                                    className="px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                            </div>
                            <div>
                                <label className="block text-xs text-slate-500 mb-1">{t('filter_counsellor')}</label>
                                <select value={filterCounsellor} onChange={(e) => setFilterCounsellor(e.target.value)}
                                    className="px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500">
                                    <option value="">{t('filter_all_counsellors')}</option>
                                    {counsellors.map(c => <option key={c._id} value={c._id}>{c.name}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="block text-xs text-slate-500 mb-1">{t('filter_mode')}</label>
                                <select value={filterMode} onChange={(e) => setFilterMode(e.target.value)}
                                    className="px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500">
                                    <option value="">{t('filter_all_modes')}</option>
                                    <option value="in_person">{t('mode_in_person')}</option>
                                    <option value="online">{t('mode_online')}</option>
                                    <option value="phone">{t('mode_phone')}</option>
                                </select>
                            </div>
                            {(filterDate || filterCounsellor || filterMode) && (
                                <button onClick={() => { setFilterDate(''); setFilterCounsellor(''); setFilterMode(''); }}
                                    className="text-xs text-slate-500 hover:text-rose-400 underline pb-2">
                                    {t('filter_clear')}
                                </button>
                            )}
                        </div>

                        {loading ? (
                            <div className="flex justify-center py-20">
                                <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
                            </div>
                        ) : slots.length === 0 ? (
                            <div className="text-center py-20">
                                <CalendarDays className="w-14 h-14 text-slate-600 mx-auto mb-4" />
                                <p className="text-slate-400 text-lg">{t('slots_empty_title')}</p>
                                <p className="text-sm text-slate-600 mt-1">{t('slots_empty_sub')}</p>
                            </div>
                        ) : (
                            <div className="space-y-8">
                                {groupedSlots.map(([date, dateSlots]) => (
                                    <div key={date}>
                                        {/* Date Header */}
                                        <div className="flex items-center gap-3 mb-4">
                                            <Calendar className="w-5 h-5 text-indigo-400" />
                                            <h2 className="text-lg font-semibold text-white">{formatFullDate(date)}</h2>
                                            <span className="text-xs text-slate-500 bg-slate-800 px-2 py-0.5 rounded-full">
                                                {dateSlots.length > 1
                                                    ? t('slot_count_many', { count: dateSlots.length })
                                                    : t('slot_count_one', { count: dateSlots.length })}
                                            </span>
                                        </div>

                                        {/* Slot Cards */}
                                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                                            {dateSlots.map(slot => {
                                                const counsellor = slot.counsellor || counsellorMap[slot.counsellor_id];
                                                const ModeIcon = MODE_ICONS[slot.mode] || Building;

                                                return (
                                                    <div key={slot.id}
                                                        className="group relative bg-slate-900/70 border border-slate-800 rounded-2xl p-5 hover:border-indigo-500/40 hover:shadow-lg hover:shadow-indigo-500/5 transition-all duration-300"
                                                        onMouseEnter={() => setHoveredCounsellor(slot.id)}
                                                        onMouseLeave={() => setHoveredCounsellor(null)}
                                                    >
                                                        {/* Time + Mode */}
                                                        <div className="flex items-center justify-between mb-4">
                                                            <div className="flex items-center gap-2">
                                                                <Clock className="w-4 h-4 text-indigo-400" />
                                                                <span className="text-white font-semibold">
                                                                    {formatTime(slot.slot_start)} — {formatTime(slot.slot_end)}
                                                                </span>
                                                            </div>
                                                            <div className="flex items-center gap-1 text-xs text-slate-400 bg-slate-800 px-2 py-1 rounded-full">
                                                                <ModeIcon size={12} />
                                                                {MODE_LABELS[slot.mode]}
                                                            </div>
                                                        </div>

                                                        {/* Counsellor Info */}
                                                        {counsellor && (
                                                            <div className="mb-4">
                                                                <div className="flex items-center gap-2 mb-1">
                                                                    <div className="w-8 h-8 bg-gradient-to-br from-indigo-500 to-violet-500 rounded-full flex items-center justify-center text-white text-xs font-bold">
                                                                        {counsellor.name?.[0]?.toUpperCase()}
                                                                    </div>
                                                                    <div>
                                                                        <p className="text-sm font-medium text-white">{counsellor.name}</p>
                                                                        {counsellor.specialization?.length > 0 && (
                                                                            <p className="text-xs text-slate-500">
                                                                                {counsellor.specialization.slice(0, 2).join(', ')}
                                                                            </p>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        )}

                                                        {/* Hover Card — Counsellor Details */}
                                                        {hoveredCounsellor === slot.id && counsellor && (
                                                            <div className="absolute z-20 left-0 right-0 -bottom-2 translate-y-full bg-slate-800 border border-slate-700 rounded-xl p-4 shadow-2xl animate-in fade-in duration-200">
                                                                <div className="flex items-center gap-3 mb-3">
                                                                    <div className="w-10 h-10 bg-gradient-to-br from-indigo-500 to-violet-500 rounded-full flex items-center justify-center text-white font-bold">
                                                                        {counsellor.name?.[0]?.toUpperCase()}
                                                                    </div>
                                                                    <div>
                                                                        <p className="font-semibold text-white">{counsellor.name}</p>
                                                                        <p className="text-xs text-slate-400">{counsellor.employee_id || t('staff_counsellor')}</p>
                                                                    </div>
                                                                </div>
                                                                {counsellor.specialization?.length > 0 && (
                                                                    <div className="mb-2">
                                                                        <p className="text-xs text-slate-500 mb-1">{t('specialization_label')}</p>
                                                                        <div className="flex flex-wrap gap-1">
                                                                            {counsellor.specialization.map(s => (
                                                                                <span key={s} className="text-xs bg-indigo-500/15 text-indigo-400 px-2 py-0.5 rounded-full">{s}</span>
                                                                            ))}
                                                                        </div>
                                                                    </div>
                                                                )}
                                                                {counsellor.languages?.length > 0 && (
                                                                    <div className="mb-2">
                                                                        <p className="text-xs text-slate-500 mb-1">{t('languages_label')}</p>
                                                                        <p className="text-xs text-slate-300">{counsellor.languages.join(', ')}</p>
                                                                    </div>
                                                                )}
                                                                {counsellor.qualifications?.length > 0 && (
                                                                    <div>
                                                                        <p className="text-xs text-slate-500 mb-1">{t('qualifications_label')}</p>
                                                                        <p className="text-xs text-slate-300">{counsellor.qualifications.join(' · ')}</p>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        )}

                                                        {/* Book Button */}
                                                        <button
                                                            onClick={() => { setSelectedSlot(slot); setView('confirm'); }}
                                                            className="w-full mt-2 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold rounded-xl transition-all opacity-0 group-hover:opacity-100 duration-300"
                                                        >
                                                            {t('book_this_slot')}
                                                        </button>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {/* ═══ CONFIRM BOOKING ═══ */}
                {view === 'confirm' && selectedSlot && (
                    <div className="max-w-md mx-auto space-y-6">
                        <button onClick={() => setView('slots')} className="flex items-center gap-1 text-sm text-slate-400 hover:text-white">
                            <ChevronLeft size={16} /> {t('confirm_back')}
                        </button>

                        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-6 space-y-5">
                            <h2 className="text-xl font-bold text-white">{t('confirm_title')}</h2>

                            {/* Slot Summary */}
                            <div className="bg-slate-800/60 rounded-xl p-4 space-y-3">
                                <div className="flex items-center gap-3">
                                    <Calendar className="w-5 h-5 text-indigo-400" />
                                    <span className="text-white font-medium">{formatFullDate(selectedSlot.slot_date)}</span>
                                </div>
                                <div className="flex items-center gap-3">
                                    <Clock className="w-5 h-5 text-indigo-400" />
                                    <span className="text-white">{formatTime(selectedSlot.slot_start)} — {formatTime(selectedSlot.slot_end)}</span>
                                </div>
                                <div className="flex items-center gap-3">
                                    {(() => {
                                        const ModeIcon = MODE_ICONS[selectedSlot.mode] || Building;
                                        return <><ModeIcon className="w-5 h-5 text-indigo-400" /><span className="text-white">{MODE_LABELS[selectedSlot.mode]}</span></>;
                                    })()}
                                </div>

                                {/* Counsellor */}
                                {(selectedSlot.counsellor || counsellorMap[selectedSlot.counsellor_id]) && (() => {
                                    const c = selectedSlot.counsellor || counsellorMap[selectedSlot.counsellor_id];
                                    return (
                                        <div className="flex items-center gap-3 pt-2 border-t border-slate-700">
                                            <div className="w-9 h-9 bg-gradient-to-br from-indigo-500 to-violet-500 rounded-full flex items-center justify-center text-white text-sm font-bold">
                                                {c.name?.[0]?.toUpperCase()}
                                            </div>
                                            <div>
                                                <p className="text-white font-medium">{c.name}</p>
                                                <p className="text-xs text-slate-400">{c.specialization?.join(', ') || t('staff_counsellor')}</p>
                                            </div>
                                        </div>
                                    );
                                })()}
                            </div>

                            {/* Notes */}
                            <div>
                                <label className="block text-sm text-slate-300 mb-1.5">{t('notes_label')}</label>
                                <textarea
                                    value={studentNotes}
                                    onChange={(e) => setStudentNotes(e.target.value)}
                                    placeholder={t('notes_placeholder')}
                                    rows={3}
                                    className="w-full px-4 py-3 bg-slate-800/50 border border-slate-700 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
                                />
                            </div>

                            {/* Actions */}
                            <div className="flex gap-3">
                                <button onClick={() => setView('slots')}
                                    className="flex-1 py-3 bg-slate-800 hover:bg-slate-700 text-white rounded-xl transition-colors font-medium">
                                    {t('btn_cancel')}
                                </button>
                                <button onClick={handleBook} disabled={isBooking}
                                    className="flex-1 py-3 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-xl transition-colors font-semibold flex items-center justify-center gap-2">
                                    {isBooking ? (
                                        <Loader2 className="w-5 h-5 animate-spin" />
                                    ) : (
                                        <><Check size={18} /> {t('btn_confirm')}</>
                                    )}
                                </button>
                            </div>
                        </div>

                        <div className="bg-indigo-500/10 border border-indigo-500/20 rounded-xl p-4 flex items-start gap-3">
                            <AlertCircle className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
                            <p className="text-xs text-slate-400">{t('confirm_info')}</p>
                        </div>
                    </div>
                )}

                {/* ═══ MY BOOKINGS ═══ */}
                {view === 'bookings' && (
                    <div className="space-y-6">
                        <h1 className="text-2xl font-bold text-white">{t('my_bookings_title')}</h1>

                        {bookingsLoading ? (
                            <div className="flex justify-center py-20">
                                <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
                            </div>
                        ) : bookings.length === 0 ? (
                            <div className="text-center py-20">
                                <CalendarDays className="w-14 h-14 text-slate-600 mx-auto mb-4" />
                                <p className="text-slate-400 text-lg">{t('bookings_empty_title')}</p>
                                <button onClick={() => setView('slots')}
                                    className="mt-4 px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-sm">
                                    {t('browse_slots')}
                                </button>
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {bookings.map(booking => {
                                    const counsellor = counsellorMap[booking.counsellor_id];
                                    const statusClass = STATUS_STYLES[booking.status] || STATUS_STYLES.confirmed;
                                    const ModeIcon = MODE_ICONS[booking.mode] || Building;

                                    return (
                                        <div key={booking.id}
                                            className="bg-slate-900/70 border border-slate-800 rounded-2xl p-5 hover:border-slate-700 transition-all">
                                            <div className="flex items-start justify-between gap-4">
                                                <div className="flex-1 space-y-2">
                                                    {/* Date + Time */}
                                                    <div className="flex items-center gap-4">
                                                        <div className="flex items-center gap-2">
                                                            <Calendar className="w-4 h-4 text-indigo-400" />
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

                                                    {/* Counsellor */}
                                                    {counsellor && (
                                                        <div className="flex items-center gap-2">
                                                            <User className="w-4 h-4 text-slate-500" />
                                                            <span className="text-sm text-slate-300">{counsellor.name}</span>
                                                            {counsellor.specialization?.length > 0 && (
                                                                <span className="text-xs text-slate-600">({counsellor.specialization[0]})</span>
                                                            )}
                                                        </div>
                                                    )}

                                                    {/* Student notes */}
                                                    {booking.student_notes && (
                                                        <div className="flex items-start gap-2 mt-1">
                                                            <MessageSquare className="w-3.5 h-3.5 text-slate-600 mt-0.5" />
                                                            <p className="text-xs text-slate-500 italic">"{booking.student_notes}"</p>
                                                        </div>
                                                    )}
                                                </div>

                                                {/* Status + Actions */}
                                                <div className="flex flex-col items-end gap-2">
                                                    <span className={`text-xs px-3 py-1 rounded-full border ${statusClass} capitalize`}>
                                                        {t(`status_${booking.status}`) || booking.status}
                                                    </span>

                                                    {booking.status === 'confirmed' && (
                                                        <button
                                                            onClick={() => handleCancel(booking.id)}
                                                            disabled={cancellingId === booking.id}
                                                            className="text-xs text-rose-400 hover:text-rose-300 flex items-center gap-1"
                                                        >
                                                            {cancellingId === booking.id ? (
                                                                <Loader2 size={12} className="animate-spin" />
                                                            ) : (
                                                                <X size={12} />
                                                            )}
                                                            {t('cancel_booking')}
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                )}
            </main>
        </div>
    );
}