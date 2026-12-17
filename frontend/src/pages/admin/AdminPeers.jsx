import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Brain, ArrowLeft, UserPlus, Search, Shield, UserCheck, UserX, Trash2, RefreshCw, X, Languages } from 'lucide-react';
import { searchStudents, createPeer, getPeers, activateUser, deactivateUser, deleteUser } from '../../services/adminService';

// ── Promote Student Modal ─────────────────────────────────────────────────
function PromoteModal({ onClose, onSuccess }) {
    const [search, setSearch] = useState('');
    const [results, setResults] = useState([]);
    const [selected, setSelected] = useState(null);
    const [languages, setLanguages] = useState('');
    const [loading, setLoading] = useState(false);
    const [searching, setSearching] = useState(false);

    const handleSearch = async () => {
        if (!search.trim()) return;
        setSearching(true);
        try {
            const res = await searchStudents(search, 10);
            setResults(res.data.data.students || res.data.data || []);
        } catch (e) { console.error(e); }
        finally { setSearching(false); }
    };

    const promote = async () => {
        if (!selected) return;
        setLoading(true);
        try {
            const langs = languages.split(',').map(l => l.trim()).filter(Boolean);
            await createPeer({
                student_id: selected._id || selected.id,
                languages_spoken: langs.length ? langs : undefined,
            });
            onSuccess();
            onClose();
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-4">
            <div className="bg-slate-900 border border-slate-700 rounded-2xl p-6 w-full max-w-md">
                <div className="flex items-center justify-between mb-5">
                    <h3 className="text-lg font-semibold text-white">Promote Student to Peer</h3>
                    <button onClick={onClose} className="text-slate-500 hover:text-white"><X size={18} /></button>
                </div>

                {/* Search */}
                <div className="flex gap-2 mb-3">
                    <input
                        type="text"
                        placeholder="Search student by name / email…"
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                        onKeyDown={e => e.key === 'Enter' && handleSearch()}
                        className="flex-1 bg-slate-800 border border-slate-700 text-white placeholder-slate-600 text-sm rounded-xl px-4 py-2.5 focus:outline-none focus:border-emerald-500"
                    />
                    <button onClick={handleSearch} disabled={searching}
                        className="bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 rounded-xl px-3 transition-colors">
                        <Search size={16} />
                    </button>
                </div>

                {/* Results */}
                {results.length > 0 && (
                    <div className="mb-4 max-h-40 overflow-y-auto space-y-1 rounded-xl bg-slate-800/50 p-2">
                        {results.map(s => (
                            <button key={s._id || s.id} onClick={() => { setSelected(s); setResults([]); }}
                                className={`w-full text-left px-3 py-2.5 rounded-lg text-sm transition-colors ${(selected?._id || selected?.id) === (s._id || s.id) ? 'bg-emerald-500/20 text-emerald-300' : 'text-slate-300 hover:bg-slate-700'}`}>
                                <span className="font-medium">{s.name}</span>
                                <span className="text-slate-500 ml-2">{s.email}</span>
                            </button>
                        ))}
                    </div>
                )}

                {/* Selected */}
                {selected && (
                    <div className="mb-4 flex items-center justify-between bg-emerald-500/10 border border-emerald-500/30 rounded-xl px-4 py-3">
                        <div>
                            <p className="text-sm font-medium text-white">{selected.name}</p>
                            <p className="text-xs text-slate-400">{selected.email}</p>
                        </div>
                        <button onClick={() => setSelected(null)} className="text-slate-500 hover:text-white">
                            <X size={15} />
                        </button>
                    </div>
                )}

                {/* Languages */}
                <div className="mb-5">
                    <label className="text-xs text-slate-400 font-medium mb-1.5 block">Languages spoken (comma-separated, optional)</label>
                    <input
                        type="text"
                        placeholder="e.g. English, Telugu, Hindi"
                        value={languages}
                        onChange={e => setLanguages(e.target.value)}
                        className="w-full bg-slate-800 border border-slate-700 text-white placeholder-slate-600 text-sm rounded-xl px-4 py-2.5 focus:outline-none focus:border-emerald-500"
                    />
                </div>

                <div className="flex gap-3">
                    <button onClick={onClose} className="flex-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl py-2.5 text-sm transition-colors">Cancel</button>
                    <button onClick={promote} disabled={!selected || loading}
                        className="flex-1 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl py-2.5 text-sm font-medium transition-all disabled:opacity-50">
                        {loading ? 'Promoting…' : 'Promote to Peer'}
                    </button>
                </div>
            </div>
        </div>
    );
}

// ── Confirm Modal ─────────────────────────────────────────────────────────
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

export default function AdminPeers() {
    const navigate = useNavigate();
    const [peers, setPeers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showPromote, setShowPromote] = useState(false);
    const [search, setSearch] = useState('');
    const [confirmAction, setConfirmAction] = useState(null);
    const [actionLoading, setActionLoading] = useState(false);

    const fetchPeers = async () => {
        setLoading(true);
        try {
            const res = await getPeers();
            setPeers(res.data.data || []);
        } catch (e) { console.error(e); }
        finally { setLoading(false); }
    };

    useEffect(() => { fetchPeers(); }, []);

    const handleToggleActive = async () => {
        const { type, peer } = confirmAction;
        setActionLoading(true);
        try {
            if (type === 'activate') {
                await activateUser(peer._id || peer.id, 'peer');
            } else {
                await deactivateUser(peer._id || peer.id, 'peer');
            }
            setConfirmAction(null);
            fetchPeers();
        } catch (e) { console.error(e); }
        finally { setActionLoading(false); }
    };

    const handleDelete = async () => {
        setActionLoading(true);
        try {
            await deleteUser(confirmAction.peer._id || confirmAction.peer.id, 'peer');
            setConfirmAction(null);
            fetchPeers();
        } catch (e) { console.error(e); }
        finally { setActionLoading(false); }
    };

    const filtered = peers.filter(p =>
        p.name?.toLowerCase().includes(search.toLowerCase()) ||
        p.email?.toLowerCase().includes(search.toLowerCase())
    );

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-950 via-rose-950/20 to-slate-950">
            {/* Nav */}
            <nav className="border-b border-slate-800 bg-slate-950/80 backdrop-blur-xl sticky top-0 z-40">
                <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <button onClick={() => navigate('/admin')} className="text-slate-400 hover:text-white transition-colors">
                            <ArrowLeft size={18} />
                        </button>
                        <Brain className="w-7 h-7 text-rose-400" />
                        <span className="text-xl font-bold text-white">MANAS</span>
                        <span className="text-xs bg-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded-full font-medium">Peers</span>
                    </div>
                    <div className="flex items-center gap-3">
                        <button onClick={fetchPeers} className="flex items-center gap-2 text-slate-400 hover:text-white transition-colors text-sm">
                            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
                        </button>
                        <button onClick={() => setShowPromote(true)}
                            className="flex items-center gap-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-sm font-medium px-4 py-2 rounded-xl transition-all">
                            <UserPlus size={15} /> Promote Student
                        </button>
                    </div>
                </div>
            </nav>

            <main className="max-w-6xl mx-auto px-6 py-10 space-y-6">
                <div>
                    <h1 className="text-3xl font-bold text-white mb-1">Promote Peers 🤝</h1>
                    <p className="text-slate-400">Assign peer support roles to students and manage existing peers.</p>
                </div>

                {/* Search */}
                <div className="relative max-w-sm">
                    <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                    <input
                        type="text"
                        placeholder="Search peers…"
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-800 text-white placeholder-slate-600 text-sm rounded-xl pl-9 pr-4 py-2.5 focus:outline-none focus:border-emerald-500"
                    />
                </div>

                {loading ? (
                    <div className="flex items-center justify-center py-20">
                        <div className="w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
                    </div>
                ) : filtered.length === 0 ? (
                    <div className="text-center py-20 bg-slate-900/60 border border-slate-800 rounded-2xl">
                        <Shield className="w-10 h-10 text-slate-700 mx-auto mb-3" />
                        <p className="text-slate-500">No peers found. Promote a student to get started.</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {filtered.map(peer => (
                            <div key={peer._id || peer.id} className="bg-slate-900/60 border border-slate-800 hover:border-slate-700 rounded-2xl p-5 transition-all group">
                                <div className="flex items-start justify-between mb-3">
                                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-500 flex items-center justify-center text-white font-bold text-sm">
                                        {peer.name?.charAt(0)?.toUpperCase() || 'P'}
                                    </div>
                                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${peer.is_active ? 'bg-emerald-500/20 text-emerald-400' : 'bg-slate-700 text-slate-500'}`}>
                                        {peer.is_active ? 'Active' : 'Inactive'}
                                    </span>
                                </div>
                                <h3 className="font-semibold text-white mb-0.5">{peer.name}</h3>
                                <p className="text-xs text-slate-500 mb-3">{peer.email}</p>

                                {peer.languages_spoken?.length > 0 && (
                                    <div className="flex flex-wrap gap-1 mb-3">
                                        {peer.languages_spoken.map(lang => (
                                            <span key={lang} className="text-xs bg-slate-800 text-slate-400 px-2 py-0.5 rounded-md">{lang}</span>
                                        ))}
                                    </div>
                                )}

                                {peer.assigned_students_count !== undefined && (
                                    <p className="text-xs text-slate-500 mb-3">
                                        <span className="text-slate-300 font-medium">{peer.assigned_students_count}</span> students assigned
                                    </p>
                                )}

                                <div className="flex gap-2 pt-3 border-t border-slate-800">
                                    <button
                                        onClick={() => setConfirmAction({ type: peer.is_active ? 'deactivate' : 'activate', peer })}
                                        className={`flex-1 flex items-center justify-center gap-1.5 text-xs py-2 rounded-lg transition-colors ${peer.is_active
                                            ? 'bg-amber-500/10 text-amber-400 hover:bg-amber-500/20'
                                            : 'bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20'}`}
                                    >
                                        {peer.is_active ? <><UserX size={13} /> Deactivate</> : <><UserCheck size={13} /> Activate</>}
                                    </button>
                                    <button
                                        onClick={() => setConfirmAction({ type: 'delete', peer })}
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

            {showPromote && (
                <PromoteModal onClose={() => setShowPromote(false)} onSuccess={fetchPeers} />
            )}

            {confirmAction && confirmAction.type !== 'delete' && (
                <ConfirmModal
                    title={`${confirmAction.type === 'activate' ? 'Activate' : 'Deactivate'} Peer`}
                    message={`Are you sure you want to ${confirmAction.type} ${confirmAction.peer.name}?`}
                    confirmLabel={confirmAction.type === 'activate' ? 'Activate' : 'Deactivate'}
                    confirmClass={confirmAction.type === 'activate'
                        ? 'bg-gradient-to-r from-emerald-600 to-teal-600'
                        : 'bg-gradient-to-r from-amber-600 to-orange-600'}
                    onConfirm={handleToggleActive}
                    onClose={() => setConfirmAction(null)}
                    loading={actionLoading}
                />
            )}
            {confirmAction && confirmAction.type === 'delete' && (
                <ConfirmModal
                    title="Remove Peer Role"
                    message={`This will permanently delete ${confirmAction.peer.name}'s peer account. This cannot be undone.`}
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
