import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { createSlot, getMySlots, deleteSlot, toggleAvailability, getCounsellorProfile } from '../../services/counsellorService';
import toast from 'react-hot-toast';
import {
    ChevronLeft, Brain, Plus, Calendar, Clock, Trash2,
    Loader2, Video, Phone, Building, Power, CalendarDays
} from 'lucide-react';

const MODE_ICONS = { in_person: Building, online: Video, phone: Phone };
const MODE_LABELS = { in_person: 'In-Person', online: 'Online', phone: 'Phone' };

export default function CounsellorSlotsPage() {
    const navigate = useNavigate();

    const [slots, setSlots] = useState([]);
    const [loading, setLoading] = useState(true);
    const [isAvailable, setIsAvailable] = useState(true);
    const [filterDate, setFilterDate] = useState('');
    const [deletingId, setDeletingId] = useState(null);

    // Create form
    const [showForm, setShowForm] = useState(false);
    const [creating, setCreating] = useState(false);
    const [form, setForm] = useState({
        slot_date: '',
        slot_start: '',
        slot_end: '',
        mode: 'in_person',
    });

    useEffect(() => {
        loadProfile();
        loadSlots();
    }, []);

    useEffect(() => {
        loadSlots();
    }, [filterDate]);

    const loadProfile = async () => {
        try {
            const res = await getCounsellorProfile();
            setIsAvailable(res.data?.data?.is_available ?? true);
        } catch { /* ignore */ }
    };

    const loadSlots = async () => {
        setLoading(true);
        try {
            const params = {};
            if (filterDate) params.date = filterDate;
            const res = await getMySlots(params);
            setSlots(res.data?.data || []);
        } catch {
            toast.error('Failed to load slots');
        } finally {
            setLoading(false);
        }
    };

    const handleToggle = async () => {
        try {
            const res = await toggleAvailability();
            const newVal = res.data?.data?.is_available;
            setIsAvailable(newVal);
            toast.success(newVal ? 'You are now available' : 'You are now unavailable');
        } catch {
            toast.error('Toggle failed');
        }
    };

    const handleCreate = async (e) => {
        e.preventDefault();
        if (!form.slot_date || !form.slot_start || !form.slot_end) {
            toast.error('Date, start time and end time are required');
            return;
        }
        setCreating(true);
        try {
            await createSlot(form);
            toast.success('Slot created! 🎉');
            setShowForm(false);
            setForm({ slot_date: '', slot_start: '', slot_end: '', mode: 'in_person' });
            loadSlots();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to create slot');
        } finally {
            setCreating(false);
        }
    };

    const handleDelete = async (slotId) => {
        setDeletingId(slotId);
        try {
            await deleteSlot(slotId, 'Cancelled by counsellor');
            toast.success('Slot cancelled');
            loadSlots();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to cancel slot');
        } finally {
            setDeletingId(null);
        }
    };

    // Group by date
    const grouped = useMemo(() => {
        const g = {};
        slots.forEach(s => {
            const d = s.slot_date?.split('T')[0] || s.slot_date;
            if (!g[d]) g[d] = [];
            g[d].push(s);
        });
        return Object.entries(g).sort(([a], [b]) => a.localeCompare(b));
    }, [slots]);

    const formatTime = (t) => {
        if (!t) return '';
        const [h, m] = t.split(':');
        const hr = parseInt(h);
        return `${hr > 12 ? hr - 12 : hr || 12}:${m} ${hr >= 12 ? 'PM' : 'AM'}`;
    };

    const formatDate = (d) => new Date(d).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

    const inputClass = "px-3 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white text-sm focus:outline-none focus:ring-2 focus:ring-amber-500";

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-950 via-amber-950/20 to-slate-950">
            {/* Navbar */}
            <nav className="border-b border-slate-800 bg-slate-950/80 backdrop-blur-xl sticky top-0 z-50">
                <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <button onClick={() => navigate('/counsellor')} className="text-slate-400 hover:text-white"><ChevronLeft size={20} /></button>
                        <Brain className="w-6 h-6 text-amber-400" />
                        <span className="text-lg font-bold text-white">My Slots</span>
                    </div>
                    <div className="flex items-center gap-3">
                        {/* Availability Toggle */}
                        <button onClick={handleToggle}
                            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all border ${
                                isAvailable
                                    ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/25'
                                    : 'bg-rose-500/15 text-rose-400 border-rose-500/30 hover:bg-rose-500/25'
                            }`}>
                            <Power size={14} />
                            {isAvailable ? 'Available' : 'Unavailable'}
                        </button>
                        {/* Create Slot */}
                        <button onClick={() => setShowForm(!showForm)}
                            className="flex items-center gap-2 px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-sm font-semibold transition-all">
                            <Plus size={16} /> New Slot
                        </button>
                    </div>
                </div>
            </nav>

            <main className="max-w-5xl mx-auto px-6 py-8 space-y-6">

                {/* Create Slot Form */}
                {showForm && (
                    <form onSubmit={handleCreate}
                        className="bg-slate-900/80 border border-amber-500/20 rounded-2xl p-6 space-y-4 animate-in slide-in-from-top duration-200">
                        <h2 className="text-lg font-semibold text-white">Create New Slot</h2>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                            <div>
                                <label className="block text-xs text-slate-400 mb-1">Date *</label>
                                <input type="date" value={form.slot_date} onChange={(e) => setForm({ ...form, slot_date: e.target.value })}
                                    min={new Date().toISOString().split('T')[0]} required className={inputClass + ' w-full'} />
                            </div>
                            <div>
                                <label className="block text-xs text-slate-400 mb-1">Start Time *</label>
                                <input type="time" value={form.slot_start} onChange={(e) => setForm({ ...form, slot_start: e.target.value })}
                                    required className={inputClass + ' w-full'} />
                            </div>
                            <div>
                                <label className="block text-xs text-slate-400 mb-1">End Time *</label>
                                <input type="time" value={form.slot_end} onChange={(e) => setForm({ ...form, slot_end: e.target.value })}
                                    required className={inputClass + ' w-full'} />
                            </div>
                            <div>
                                <label className="block text-xs text-slate-400 mb-1">Mode</label>
                                <select value={form.mode} onChange={(e) => setForm({ ...form, mode: e.target.value })} className={inputClass + ' w-full'}>
                                    <option value="in_person">In-Person</option>
                                    <option value="online">Online</option>
                                    <option value="phone">Phone</option>
                                </select>
                            </div>
                        </div>
                        <div className="flex gap-3 justify-end">
                            <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 text-slate-400 text-sm hover:text-white">Cancel</button>
                            <button type="submit" disabled={creating}
                                className="px-5 py-2 bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white rounded-xl text-sm font-semibold flex items-center gap-2">
                                {creating ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
                                Create Slot
                            </button>
                        </div>
                    </form>
                )}

                {/* Filter */}
                <div className="flex items-center gap-3">
                    <label className="text-xs text-slate-500">Filter by date:</label>
                    <input type="date" value={filterDate} onChange={(e) => setFilterDate(e.target.value)}
                        className="px-3 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-amber-500" />
                    {filterDate && (
                        <button onClick={() => setFilterDate('')} className="text-xs text-slate-500 hover:text-rose-400 underline">Clear</button>
                    )}
                </div>

                {/* Slots */}
                {loading ? (
                    <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 text-amber-500 animate-spin" /></div>
                ) : slots.length === 0 ? (
                    <div className="text-center py-20">
                        <CalendarDays className="w-14 h-14 text-slate-600 mx-auto mb-4" />
                        <p className="text-slate-400 text-lg">No slots found</p>
                        <p className="text-sm text-slate-600 mt-1">Create your first availability slot</p>
                    </div>
                ) : (
                    <div className="space-y-8">
                        {grouped.map(([date, dateSlots]) => (
                            <div key={date}>
                                <div className="flex items-center gap-3 mb-4">
                                    <Calendar className="w-5 h-5 text-amber-400" />
                                    <h2 className="text-lg font-semibold text-white">{formatDate(date)}</h2>
                                    <span className="text-xs text-slate-500 bg-slate-800 px-2 py-0.5 rounded-full">
                                        {dateSlots.length} slot{dateSlots.length > 1 ? 's' : ''}
                                    </span>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                                    {dateSlots.map(slot => {
                                        const ModeIcon = MODE_ICONS[slot.mode] || Building;
                                        return (
                                            <div key={slot.id}
                                                className={`bg-slate-900/70 border rounded-2xl p-5 transition-all ${
                                                    slot.is_booked
                                                        ? 'border-indigo-500/30 bg-indigo-500/5'
                                                        : 'border-slate-800 hover:border-amber-500/30'
                                                }`}>
                                                <div className="flex items-center justify-between mb-3">
                                                    <div className="flex items-center gap-2">
                                                        <Clock className="w-4 h-4 text-amber-400" />
                                                        <span className="text-white font-semibold text-sm">
                                                            {formatTime(slot.slot_start)} — {formatTime(slot.slot_end)}
                                                        </span>
                                                    </div>
                                                    <div className="flex items-center gap-1.5 text-xs text-slate-400 bg-slate-800 px-2 py-1 rounded-full">
                                                        <ModeIcon size={12} />
                                                        {MODE_LABELS[slot.mode]}
                                                    </div>
                                                </div>

                                                {/* Status */}
                                                <div className="flex items-center justify-between">
                                                    <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${
                                                        slot.is_booked
                                                            ? 'bg-indigo-500/15 text-indigo-400'
                                                            : 'bg-emerald-500/15 text-emerald-400'
                                                    }`}>
                                                        {slot.is_booked ? '📅 Booked' : '✅ Available'}
                                                    </span>

                                                    {!slot.is_booked && (
                                                        <button onClick={() => handleDelete(slot.id)} disabled={deletingId === slot.id}
                                                            className="text-slate-600 hover:text-rose-400 transition-colors p-1">
                                                            {deletingId === slot.id
                                                                ? <Loader2 size={14} className="animate-spin" />
                                                                : <Trash2 size={14} />}
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </main>
        </div>
    );
}
