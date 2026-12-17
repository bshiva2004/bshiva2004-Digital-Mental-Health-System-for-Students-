import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Brain, ArrowLeft, Search, Filter, Users, UserCheck, UserX,
    Trash2, UserPlus, ChevronLeft, ChevronRight, RefreshCw, X
} from 'lucide-react';
import { getStudents, getPeers, assignPeerToStudent, activateUser, deactivateUser, deleteUser } from '../../services/adminService';

const SEVERITY_BADGE = {
    minimal:  'bg-emerald-500/20 text-emerald-400',
    mild:     'bg-yellow-500/20 text-yellow-400',
    moderate: 'bg-amber-500/20 text-amber-400',
    severe:   'bg-orange-500/20 text-orange-400',
    critical: 'bg-red-500/20 text-red-400',
};

// ── Assign Peer Modal ──────────────────────────────────────────────────────
function AssignPeerModal({ student, peers, onClose, onAssign }) {
    const [peerId, setPeerId] = useState('');
    const [loading, setLoading] = useState(false);

    const submit = async () => {
        if (!peerId) return;
        setLoading(true);
        try {
            await assignPeerToStudent(student._id || student.id, peerId);
            onAssign();
            onClose();
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-4">
            <div className="bg-slate-900 border border-slate-700 rounded-2xl p-6 w-full max-w-sm">
                <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-semibold text-white">Assign Peer</h3>
                    <button onClick={onClose} className="text-slate-500 hover:text-white"><X size={18} /></button>
                </div>
                <p className="text-sm text-slate-400 mb-4">Assigning peer to <span className="text-white font-medium">{student.name}</span></p>
                <select
                    value={peerId}
                    onChange={e => setPeerId(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 text-white text-sm rounded-xl px-4 py-2.5 focus:outline-none focus:border-rose-500 mb-4"
                >
                    <option value="">Select a peer…</option>
                    {peers.map(p => (
                        <option key={p._id || p.id} value={p._id || p.id}>{p.name} ({p.email})</option>
                    ))}
                </select>
                <div className="flex gap-3">
                    <button onClick={onClose} className="flex-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl py-2.5 text-sm transition-colors">Cancel</button>
                    <button
                        onClick={submit}
                        disabled={!peerId || loading}
                        className="flex-1 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white rounded-xl py-2.5 text-sm font-medium transition-all disabled:opacity-50"
                    >
                        {loading ? 'Assigning…' : 'Assign'}
                    </button>
                </div>
            </div>
        </div>
    );
}

// ── Confirm Modal ──────────────────────────────────────────────────────────
function ConfirmModal({ title, message, confirmLabel, confirmClass, onConfirm, onClose, loading }) {
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-4">
            <div className="bg-slate-900 border border-slate-700 rounded-2xl p-6 w-full max-w-sm">
                <h3 className="text-lg font-semibold text-white mb-2">{title}</h3>
                <p className="text-sm text-slate-400 mb-6">{message}</p>
                <div className="flex gap-3">
                    <button onClick={onClose} className="flex-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl py-2.5 text-sm transition-colors">Cancel</button>
                    <button onClick={onConfirm} disabled={loading} className={`flex-1 ${confirmClass} text-white rounded-xl py-2.5 text-sm font-medium transition-all disabled:opacity-50`}>
                        {loading ? 'Processing…' : confirmLabel}
                    </button>
                </div>
            </div>
        </div>
    );
}

export default function AdminStudents() {
    const navigate = useNavigate();
    const [students, setStudents] = useState([]);
    const [peers, setPeers] = useState([]);
    const [total, setTotal] = useState(0);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [department, setDepartment] = useState('');
    const [severity, setSeverity] = useState('');
    const [page, setPage] = useState(0);
    const limit = 20;

    const [assignTarget, setAssignTarget] = useState(null);
    const [confirmAction, setConfirmAction] = useState(null); // { type, student }
    const [actionLoading, setActionLoading] = useState(false);

    const fetchStudents = useCallback(async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams({ limit, offset: page * limit });
            if (search) params.set('search', search);
            if (department) params.set('department', department);
            if (severity) params.set('severity', severity);
            const res = await getStudents(params);
            setStudents(res.data.data.students || res.data.data || []);
            setTotal(res.data.data.total || 0);
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    }, [search, department, severity, page]);

    const fetchPeers = async () => {
        try {
            const res = await getPeers();
            setPeers(res.data.data || []);
        } catch (e) { console.error(e); }
    };

    useEffect(() => { fetchStudents(); fetchPeers(); }, [fetchStudents]);

    const handleToggleActive = async () => {
        const { type, student } = confirmAction;
        const activate = type === 'activate';
        setActionLoading(true);
        try {
            if (activate) {
                await activateUser(student._id || student.id, 'student');
            } else {
                await deactivateUser(student._id || student.id, 'student');
            }
            setConfirmAction(null);
            fetchStudents();
        } catch (e) { console.error(e); }
        finally { setActionLoading(false); }
    };

    const handleDelete = async () => {
        setActionLoading(true);
        try {
            await deleteUser(confirmAction.student._id || confirmAction.student.id, 'student');
            setConfirmAction(null);
            fetchStudents();
        } catch (e) { console.error(e); }
        finally { setActionLoading(false); }
    };

    const totalPages = Math.ceil(total / limit);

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
                        <span className="text-xs bg-indigo-500/20 text-indigo-400 px-2 py-0.5 rounded-full font-medium">Students</span>
                    </div>
                    <button onClick={fetchStudents} className="flex items-center gap-2 text-slate-400 hover:text-white transition-colors text-sm">
                        <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
                        Refresh
                    </button>
                </div>
            </nav>

            <main className="max-w-6xl mx-auto px-6 py-10 space-y-6">
                <div>
                    <h1 className="text-3xl font-bold text-white mb-1">Manage Students 🎓</h1>
                    <p className="text-slate-400">View, search, and monitor all students.</p>
                </div>

                {/* Filters */}
                <div className="flex flex-wrap gap-3">
                    <div className="relative flex-1 min-w-[200px]">
                        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                        <input
                            type="text"
                            placeholder="Search by name or email…"
                            value={search}
                            onChange={e => { setSearch(e.target.value); setPage(0); }}
                            className="w-full bg-slate-900 border border-slate-800 text-white placeholder-slate-600 text-sm rounded-xl pl-9 pr-4 py-2.5 focus:outline-none focus:border-indigo-500"
                        />
                    </div>
                    <select value={department} onChange={e => { setDepartment(e.target.value); setPage(0); }}
                        className="bg-slate-900 border border-slate-800 text-slate-300 text-sm rounded-xl px-4 py-2.5 focus:outline-none focus:border-indigo-500">
                        <option value="">All Departments</option>
                        <option value="CSE">CSE</option>
                        <option value="ECE">ECE</option>
                        <option value="ME">ME</option>
                        <option value="CE">CE</option>
                        <option value="MBA">MBA</option>
                    </select>
                    <select value={severity} onChange={e => { setSeverity(e.target.value); setPage(0); }}
                        className="bg-slate-900 border border-slate-800 text-slate-300 text-sm rounded-xl px-4 py-2.5 focus:outline-none focus:border-indigo-500">
                        <option value="">All Severities</option>
                        {['minimal', 'mild', 'moderate', 'severe', 'critical'].map(s => (
                            <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>
                        ))}
                    </select>
                </div>

                {/* Table */}
                <div className="bg-slate-900/60 border border-slate-800 rounded-2xl overflow-hidden">
                    <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
                        <span className="text-sm text-slate-400"><span className="text-white font-medium">{total}</span> students found</span>
                    </div>

                    {loading ? (
                        <div className="flex items-center justify-center py-20">
                            <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
                        </div>
                    ) : students.length === 0 ? (
                        <div className="text-center py-20 text-slate-500">No students found.</div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="text-slate-500 border-b border-slate-800">
                                        <th className="text-left px-5 py-3 font-medium">Student</th>
                                        <th className="text-left px-5 py-3 font-medium">Dept</th>
                                        <th className="text-left px-5 py-3 font-medium">Severity</th>
                                        <th className="text-left px-5 py-3 font-medium">Peer</th>
                                        <th className="text-left px-5 py-3 font-medium">Status</th>
                                        <th className="text-right px-5 py-3 font-medium">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-800/50">
                                    {students.map(s => (
                                        <tr key={s._id || s.id} className="hover:bg-slate-800/30 transition-colors">
                                            <td className="px-5 py-3.5">
                                                <p className="font-medium text-white">{s.name}</p>
                                                <p className="text-xs text-slate-500">{s.email}</p>
                                            </td>
                                            <td className="px-5 py-3.5 text-slate-400">{s.department || '—'}</td>
                                            <td className="px-5 py-3.5">
                                                {s.latest_severity ? (
                                                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${SEVERITY_BADGE[s.latest_severity] || 'bg-slate-700 text-slate-400'}`}>
                                                        {s.latest_severity}
                                                    </span>
                                                ) : <span className="text-slate-600 text-xs">—</span>}
                                            </td>
                                            <td className="px-5 py-3.5">
                                                <button
                                                    onClick={() => setAssignTarget(s)}
                                                    className="flex items-center gap-1 text-xs text-indigo-400 hover:text-indigo-300 transition-colors"
                                                >
                                                    <UserPlus size={13} />
                                                    {s.peer_name || 'Assign'}
                                                </button>
                                            </td>
                                            <td className="px-5 py-3.5">
                                                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${s.is_active ? 'bg-emerald-500/20 text-emerald-400' : 'bg-slate-700 text-slate-500'}`}>
                                                    {s.is_active ? 'Active' : 'Inactive'}
                                                </span>
                                            </td>
                                            <td className="px-5 py-3.5">
                                                <div className="flex items-center justify-end gap-2">
                                                    <button
                                                        onClick={() => setConfirmAction({ type: s.is_active ? 'deactivate' : 'activate', student: s })}
                                                        className={`p-1.5 rounded-lg transition-colors ${s.is_active ? 'text-amber-400 hover:bg-amber-500/10' : 'text-emerald-400 hover:bg-emerald-500/10'}`}
                                                        title={s.is_active ? 'Deactivate' : 'Activate'}
                                                    >
                                                        {s.is_active ? <UserX size={15} /> : <UserCheck size={15} />}
                                                    </button>
                                                    <button
                                                        onClick={() => setConfirmAction({ type: 'delete', student: s })}
                                                        className="p-1.5 rounded-lg text-red-400 hover:bg-red-500/10 transition-colors"
                                                        title="Delete"
                                                    >
                                                        <Trash2 size={15} />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}

                    {/* Pagination */}
                    {totalPages > 1 && (
                        <div className="px-5 py-4 border-t border-slate-800 flex items-center justify-between">
                            <span className="text-xs text-slate-500">Page {page + 1} of {totalPages}</span>
                            <div className="flex gap-2">
                                <button disabled={page === 0} onClick={() => setPage(p => p - 1)}
                                    className="p-1.5 rounded-lg text-slate-400 hover:text-white disabled:opacity-30 transition-colors">
                                    <ChevronLeft size={16} />
                                </button>
                                <button disabled={page >= totalPages - 1} onClick={() => setPage(p => p + 1)}
                                    className="p-1.5 rounded-lg text-slate-400 hover:text-white disabled:opacity-30 transition-colors">
                                    <ChevronRight size={16} />
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </main>

            {/* Assign Peer Modal */}
            {assignTarget && (
                <AssignPeerModal
                    student={assignTarget}
                    peers={peers}
                    onClose={() => setAssignTarget(null)}
                    onAssign={fetchStudents}
                />
            )}

            {/* Confirm Modals */}
            {confirmAction && confirmAction.type !== 'delete' && (
                <ConfirmModal
                    title={`${confirmAction.type === 'activate' ? 'Activate' : 'Deactivate'} Student`}
                    message={`Are you sure you want to ${confirmAction.type} ${confirmAction.student.name}?`}
                    confirmLabel={confirmAction.type === 'activate' ? 'Activate' : 'Deactivate'}
                    confirmClass={confirmAction.type === 'activate'
                        ? 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500'
                        : 'bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500'}
                    onConfirm={handleToggleActive}
                    onClose={() => setConfirmAction(null)}
                    loading={actionLoading}
                />
            )}
            {confirmAction && confirmAction.type === 'delete' && (
                <ConfirmModal
                    title="Delete Student"
                    message={`This will permanently delete ${confirmAction.student.name}. This cannot be undone.`}
                    confirmLabel="Delete"
                    confirmClass="bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500"
                    onConfirm={handleDelete}
                    onClose={() => setConfirmAction(null)}
                    loading={actionLoading}
                />
            )}
        </div>
    );
}
