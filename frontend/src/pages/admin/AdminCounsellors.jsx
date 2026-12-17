import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Brain, ArrowLeft, Plus, Search, Shield, UserCheck, UserX, Trash2, RefreshCw, X, Phone, Briefcase } from 'lucide-react';
import { createCounsellor, getCounsellors, activateUser, deactivateUser, deleteUser } from '../../services/adminService';

// ── Create Counsellor Modal ───────────────────────────────────────────────
function CreateCounsellorModal({ onClose, onSuccess }) {
    const [form, setForm] = useState({
        name: '', email: '', password: '', phone: '',
        employee_id: '', specialization: '', languages: '',
        qualifications: '', max_slots_per_day: 8, profile_bio: '',
    });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

    const submit = async () => {
        if (!form.name || !form.email || !form.password || !form.phone) {
            setError('Name, email, password, and phone are required.');
            return;
        }
        setError('');
        setLoading(true);
        try {
            const payload = {
                ...form,
                languages: form.languages ? form.languages.split(',').map(l => l.trim()).filter(Boolean) : [],
                qualifications: form.qualifications ? form.qualifications.split(',').map(q => q.trim()).filter(Boolean) : [],
                max_slots_per_day: Number(form.max_slots_per_day),
            };
            await createCounsellor(payload);
            onSuccess();
            onClose();
        } catch (e) {
            setError(e.response?.data?.message || 'Failed to create counsellor.');
        } finally {
            setLoading(false);
        }
    };

    const Field = ({ label, name, type = 'text', placeholder, hint }) => (
        <div>
            <label className="text-xs text-slate-400 font-medium mb-1 block">{label}{hint && <span className="text-slate-600 ml-1">{hint}</span>}</label>
            <input type={type} value={form[name]} onChange={e => set(name, e.target.value)} placeholder={placeholder}
                className="w-full bg-slate-800 border border-slate-700 text-white placeholder-slate-600 text-sm rounded-xl px-4 py-2.5 focus:outline-none focus:border-amber-500" />
        </div>
    );

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-4 py-6 overflow-y-auto">
            <div className="bg-slate-900 border border-slate-700 rounded-2xl p-6 w-full max-w-lg my-auto">
                <div className="flex items-center justify-between mb-5">
                    <h3 className="text-lg font-semibold text-white">Add New Counsellor</h3>
                    <button onClick={onClose} className="text-slate-500 hover:text-white"><X size={18} /></button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                    <Field label="Full Name" name="name" placeholder="Dr. Priya Sharma" />
                    <Field label="Email" name="email" type="email" placeholder="priya@college.edu" />
                    <Field label="Password" name="password" type="password" placeholder="••••••••" />
                    <Field label="Phone" name="phone" placeholder="+91 9876543210" />
                    <Field label="Employee ID" name="employee_id" placeholder="EMP001" hint="(optional)" />
                    <Field label="Specialization" name="specialization" placeholder="Anxiety, Depression" hint="(optional)" />
                    <Field label="Languages" name="languages" placeholder="English, Telugu" hint="(comma-sep)" />
                    <Field label="Qualifications" name="qualifications" placeholder="MSc Psychology, PhD" hint="(comma-sep)" />
                    <div>
                        <label className="text-xs text-slate-400 font-medium mb-1 block">Max Slots / Day</label>
                        <input type="number" min="1" max="20" value={form.max_slots_per_day} onChange={e => set('max_slots_per_day', e.target.value)}
                            className="w-full bg-slate-800 border border-slate-700 text-white text-sm rounded-xl px-4 py-2.5 focus:outline-none focus:border-amber-500" />
                    </div>
                </div>

                <div className="mb-4">
                    <label className="text-xs text-slate-400 font-medium mb-1 block">Profile Bio <span className="text-slate-600">(optional)</span></label>
                    <textarea value={form.profile_bio} onChange={e => set('profile_bio', e.target.value)} rows={3} placeholder="Brief professional bio…"
                        className="w-full bg-slate-800 border border-slate-700 text-white placeholder-slate-600 text-sm rounded-xl px-4 py-2.5 focus:outline-none focus:border-amber-500 resize-none" />
                </div>

                {error && <p className="text-sm text-red-400 mb-4">{error}</p>}

                <div className="flex gap-3">
                    <button onClick={onClose} className="flex-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl py-2.5 text-sm transition-colors">Cancel</button>
                    <button onClick={submit} disabled={loading}
                        className="flex-1 bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-white rounded-xl py-2.5 text-sm font-medium disabled:opacity-50 transition-all">
                        {loading ? 'Creating…' : 'Create Counsellor'}
                    </button>
                </div>
            </div>
        </div>
    );
}

function ConfirmModal({ title, message, confirmLabel, confirmClass, onConfirm, onClose, loading }) {
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-4">
            <div className="bg-slate-900 border border-slate-700 rounded-2xl p-6 w-full max-w-sm">
                <h3 className="text-lg font-semibold text-white mb-2">{title}</h3>
                <p className="text-sm text-slate-400 mb-6">{message}</p>
                <div className="flex gap-3">
                    <button onClick={onClose} className="flex-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl py-2.5 text-sm transition-colors">Cancel</button>
                    <button onClick={onConfirm} disabled={loading} className={`flex-1 ${confirmClass} text-white rounded-xl py-2.5 text-sm font-medium disabled:opacity-50`}>
                        {loading ? 'Processing…' : confirmLabel}
                    </button>
                </div>
            </div>
        </div>
    );
}

export default function AdminCounsellors() {
    const navigate = useNavigate();
    const [counsellors, setCounsellors] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showCreate, setShowCreate] = useState(false);
    const [search, setSearch] = useState('');
    const [confirmAction, setConfirmAction] = useState(null);
    const [actionLoading, setActionLoading] = useState(false);

    const fetchCounsellors = async () => {
        setLoading(true);
        try {
            const res = await getCounsellors();
            setCounsellors(res.data.data || []);
        } catch (e) { console.error(e); }
        finally { setLoading(false); }
    };

    useEffect(() => { fetchCounsellors(); }, []);

    const handleToggle = async () => {
        const { type, counsellor } = confirmAction;
        setActionLoading(true);
        try {
            if (type === 'activate') {
                await activateUser(counsellor._id || counsellor.id, 'counsellor');
            } else {
                await deactivateUser(counsellor._id || counsellor.id, 'counsellor');
            }
            setConfirmAction(null);
            fetchCounsellors();
        } catch (e) { console.error(e); }
        finally { setActionLoading(false); }
    };

    const handleDelete = async () => {
        setActionLoading(true);
        try {
            await deleteUser(confirmAction.counsellor._id || confirmAction.counsellor.id, 'counsellor');
            setConfirmAction(null);
            fetchCounsellors();
        } catch (e) { console.error(e); }
        finally { setActionLoading(false); }
    };

    const filtered = counsellors.filter(c =>
        c.name?.toLowerCase().includes(search.toLowerCase()) ||
        c.email?.toLowerCase().includes(search.toLowerCase()) ||
        c.specialization?.toLowerCase().includes(search.toLowerCase())
    );

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-950 via-rose-950/20 to-slate-950">
            <nav className="border-b border-slate-800 bg-slate-950/80 backdrop-blur-xl sticky top-0 z-40">
                <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <button onClick={() => navigate('/admin')} className="text-slate-400 hover:text-white transition-colors">
                            <ArrowLeft size={18} />
                        </button>
                        <Brain className="w-7 h-7 text-rose-400" />
                        <span className="text-xl font-bold text-white">MANAS</span>
                        <span className="text-xs bg-amber-500/20 text-amber-400 px-2 py-0.5 rounded-full font-medium">Counsellors</span>
                    </div>
                    <div className="flex items-center gap-3">
                        <button onClick={fetchCounsellors} className="text-slate-400 hover:text-white transition-colors">
                            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
                        </button>
                        <button onClick={() => setShowCreate(true)}
                            className="flex items-center gap-2 bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-white text-sm font-medium px-4 py-2 rounded-xl transition-all">
                            <Plus size={15} /> Add Counsellor
                        </button>
                    </div>
                </div>
            </nav>

            <main className="max-w-6xl mx-auto px-6 py-10 space-y-6">
                <div>
                    <h1 className="text-3xl font-bold text-white mb-1">Manage Counsellors 🧑‍⚕️</h1>
                    <p className="text-slate-400">View, add, and manage counsellor accounts.</p>
                </div>

                <div className="relative max-w-sm">
                    <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                    <input type="text" placeholder="Search counsellors…" value={search} onChange={e => setSearch(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-800 text-white placeholder-slate-600 text-sm rounded-xl pl-9 pr-4 py-2.5 focus:outline-none focus:border-amber-500" />
                </div>

                {loading ? (
                    <div className="flex items-center justify-center py-20">
                        <div className="w-8 h-8 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
                    </div>
                ) : filtered.length === 0 ? (
                    <div className="text-center py-20 bg-slate-900/60 border border-slate-800 rounded-2xl">
                        <Shield className="w-10 h-10 text-slate-700 mx-auto mb-3" />
                        <p className="text-slate-500">No counsellors found. Add one to get started.</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {filtered.map(c => (
                            <div key={c._id || c.id} className="bg-slate-900/60 border border-slate-800 hover:border-slate-700 rounded-2xl p-5 transition-all">
                                <div className="flex items-start justify-between mb-3">
                                    <div className="flex items-center gap-3">
                                        <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-amber-500 to-orange-500 flex items-center justify-center text-white font-bold">
                                            {c.name?.charAt(0)?.toUpperCase() || 'C'}
                                        </div>
                                        <div>
                                            <h3 className="font-semibold text-white">{c.name}</h3>
                                            <p className="text-xs text-slate-500">{c.email}</p>
                                        </div>
                                    </div>
                                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${c.is_active ? 'bg-emerald-500/20 text-emerald-400' : 'bg-slate-700 text-slate-500'}`}>
                                        {c.is_active ? 'Active' : 'Inactive'}
                                    </span>
                                </div>

                                <div className="space-y-1.5 mb-4 text-sm">
                                    {c.specialization && (
                                        <div className="flex items-center gap-2 text-slate-400">
                                            <Briefcase size={13} className="text-slate-600 shrink-0" />
                                            <span>{c.specialization}</span>
                                        </div>
                                    )}
                                    {c.phone && (
                                        <div className="flex items-center gap-2 text-slate-400">
                                            <Phone size={13} className="text-slate-600 shrink-0" />
                                            <span>{c.phone}</span>
                                        </div>
                                    )}
                                    {c.max_slots_per_day && (
                                        <p className="text-xs text-slate-500">
                                            <span className="text-slate-300 font-medium">{c.max_slots_per_day}</span> max slots/day
                                            {c.total_bookings !== undefined && (
                                                <span> · <span className="text-slate-300 font-medium">{c.total_bookings}</span> total bookings</span>
                                            )}
                                        </p>
                                    )}
                                </div>

                                {c.languages?.length > 0 && (
                                    <div className="flex flex-wrap gap-1 mb-4">
                                        {c.languages.map(lang => (
                                            <span key={lang} className="text-xs bg-slate-800 text-slate-400 px-2 py-0.5 rounded-md">{lang}</span>
                                        ))}
                                    </div>
                                )}

                                {c.profile_bio && (
                                    <p className="text-xs text-slate-500 mb-4 line-clamp-2">{c.profile_bio}</p>
                                )}

                                <div className="flex gap-2 pt-3 border-t border-slate-800">
                                    <button
                                        onClick={() => setConfirmAction({ type: c.is_active ? 'deactivate' : 'activate', counsellor: c })}
                                        className={`flex-1 flex items-center justify-center gap-1.5 text-xs py-2 rounded-lg transition-colors ${c.is_active
                                            ? 'bg-amber-500/10 text-amber-400 hover:bg-amber-500/20'
                                            : 'bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20'}`}
                                    >
                                        {c.is_active ? <><UserX size={13} /> Deactivate</> : <><UserCheck size={13} /> Activate</>}
                                    </button>
                                    <button
                                        onClick={() => setConfirmAction({ type: 'delete', counsellor: c })}
                                        className="flex items-center justify-center gap-1.5 text-xs px-3 py-2 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20 transition-colors"
                                    >
                                        <Trash2 size={13} />
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </main>

            {showCreate && <CreateCounsellorModal onClose={() => setShowCreate(false)} onSuccess={fetchCounsellors} />}

            {confirmAction && confirmAction.type !== 'delete' && (
                <ConfirmModal
                    title={`${confirmAction.type === 'activate' ? 'Activate' : 'Deactivate'} Counsellor`}
                    message={`Are you sure you want to ${confirmAction.type} ${confirmAction.counsellor.name}?`}
                    confirmLabel={confirmAction.type === 'activate' ? 'Activate' : 'Deactivate'}
                    confirmClass={confirmAction.type === 'activate' ? 'bg-gradient-to-r from-emerald-600 to-teal-600' : 'bg-gradient-to-r from-amber-600 to-orange-600'}
                    onConfirm={handleToggle}
                    onClose={() => setConfirmAction(null)}
                    loading={actionLoading}
                />
            )}
            {confirmAction && confirmAction.type === 'delete' && (
                <ConfirmModal
                    title="Delete Counsellor"
                    message={`This will permanently delete ${confirmAction.counsellor.name}. This cannot be undone.`}
                    confirmLabel="Delete"
                    confirmClass="bg-gradient-to-r from-red-600 to-rose-600"
                    onConfirm={handleDelete}
                    onClose={() => setConfirmAction(null)}
                    loading={actionLoading}
                />
            )}
        </div>
    );
}
