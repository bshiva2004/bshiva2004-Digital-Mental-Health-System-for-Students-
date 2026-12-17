import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Brain, ArrowLeft, AlertTriangle, RefreshCw, ChevronLeft, ChevronRight,
    Clock, User, CheckCircle2, X, UserCheck
} from 'lucide-react';
import toast from 'react-hot-toast';
import {
    getEscalations,
    getCounsellors,
    assignEscalationCounsellor,
    updateEscalationStatusAdmin,
    resolveEscalationAdmin,
} from '../../services/adminService';

const STATUS_STYLES = {
    open:        { badge: 'bg-red-500/20 text-red-400 border border-red-500/30', dot: 'bg-red-400', label: 'Open' },
    in_progress: { badge: 'bg-amber-500/20 text-amber-400 border border-amber-500/30', dot: 'bg-amber-400', label: 'In Progress' },
    resolved:    { badge: 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30', dot: 'bg-emerald-400', label: 'Resolved' },
    false_alarm: { badge: 'bg-slate-700 text-slate-400 border border-slate-600', dot: 'bg-slate-500', label: 'False Alarm' },
};

const SEVERITY_STYLES = {
    1: 'bg-yellow-500/20 text-yellow-400',
    2: 'bg-amber-500/20 text-amber-400',
    3: 'bg-orange-500/20 text-orange-400',
    4: 'bg-red-500/20 text-red-400',
    5: 'bg-rose-500/20 text-rose-400',
};

const SEVERITY_LABELS = { 1: 'Low', 2: 'Mild', 3: 'Moderate', 4: 'High', 5: 'Critical' };

function StatusBadge({ status }) {
    const style = STATUS_STYLES[status] || STATUS_STYLES.open;
    return (
        <span className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full font-medium ${style.badge}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${style.dot}`} />
            {style.label}
        </span>
    );
}

function EscalationCard({ esc, counsellors, onAssign, onStart, onOpenResolve }) {
    const dateVal = esc.escalated_at || esc.created_at;
    const date = dateVal ? new Date(dateVal).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
    const time = dateVal ? new Date(dateVal).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '';
    const isFinal = esc.status === 'resolved' || esc.status === 'false_alarm';

    return (
        <div className={`bg-slate-900/60 border rounded-2xl p-5 transition-all hover:border-slate-700 ${
            esc.severity_level >= 4 ? 'border-red-900/50' : 'border-slate-800'
        }`}>
            <div className="flex items-start justify-between gap-3 mb-3">
                <div className="flex items-start gap-3">
                    <div className={`mt-0.5 w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                        esc.severity_level >= 4 ? 'bg-red-500/20' : 'bg-amber-500/20'
                    }`}>
                        <AlertTriangle size={16} className={esc.severity_level >= 4 ? 'text-red-400' : 'text-amber-400'} />
                    </div>
                    <div>
                        <h3 className="font-semibold text-white text-sm">{esc.student_name || 'Unknown Student'}</h3>
                        <p className="text-xs text-slate-500">
                            {esc.student_email || esc.student_id}
                            {esc.student_department ? ` · ${esc.student_department}` : ''}
                        </p>
                    </div>
                </div>
                <div className="flex flex-col items-end gap-1.5 shrink-0">
                    <StatusBadge status={esc.status} />
                    {esc.severity_level && (
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${SEVERITY_STYLES[esc.severity_level] || 'bg-slate-700 text-slate-400'}`}>
                            {SEVERITY_LABELS[esc.severity_level] || `Level ${esc.severity_level}`}
                        </span>
                    )}
                </div>
            </div>

            <div className="flex flex-wrap gap-4 text-xs text-slate-400 mb-3">
                <span className="flex items-center gap-1.5">
                    <Clock size={11} />
                    {date}{time && ` · ${time}`}
                </span>
                <span>Trigger: <strong className="text-slate-200">{esc.trigger_source || 'system'}</strong></span>
                {esc.latest_phq_score !== null && esc.latest_phq_score !== undefined && (
                    <span>PHQ Score: <strong className="text-slate-200">{esc.latest_phq_score} ({esc.latest_phq_severity})</strong></span>
                )}
                {esc.assigned_counsellor_name && (
                    <span className="flex items-center gap-1.5 text-amber-300">
                        <User size={11} />
                        Counsellor: {esc.assigned_counsellor_name}
                    </span>
                )}
            </div>

            {esc.resolution_notes && (
                <div className="bg-slate-800/50 rounded-xl px-4 py-2.5 mb-3 text-xs text-slate-300">
                    <span className="text-slate-400 font-medium">Resolution: </span>
                    {esc.resolution_notes}
                </div>
            )}

            {!isFinal && (
                <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-800">
                    <div className="flex items-center gap-1.5">
                        <UserCheck size={13} className="text-slate-400" />
                        <select
                            value={esc.assigned_counsellor_id || ''}
                            onChange={(e) => {
                                if (e.target.value) onAssign(esc.id, e.target.value);
                            }}
                            className="bg-slate-800 border border-slate-700 text-slate-200 text-xs rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-rose-500"
                        >
                            <option value="">Assign Counsellor...</option>
                            {counsellors.map((c) => (
                                <option key={c._id} value={c._id}>{c.name}</option>
                            ))}
                        </select>
                    </div>

                    {esc.status === 'open' && (
                        <button
                            onClick={() => onStart(esc.id)}
                            className="px-3 py-1.5 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-500/30 hover:bg-amber-500/25 text-xs font-medium"
                        >
                            Mark In Progress
                        </button>
                    )}

                    <button
                        onClick={() => onOpenResolve(esc)}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/25 text-xs font-medium ml-auto"
                    >
                        <CheckCircle2 size={13} /> Resolve
                    </button>
                </div>
            )}
        </div>
    );
}

export default function AdminEscalations() {
    const navigate = useNavigate();
    const [escalations, setEscalations] = useState([]);
    const [counsellors, setCounsellors] = useState([]);
    const [total, setTotal] = useState(0);
    const [loading, setLoading] = useState(true);
    const [status, setStatus] = useState('');
    const [severityLevel, setSeverityLevel] = useState('');
    const [page, setPage] = useState(0);
    const limit = 30;

    // Resolve modal
    const [resolveTarget, setResolveTarget] = useState(null);
    const [resolutionNotes, setResolutionNotes] = useState('');
    const [resolveStatus, setResolveStatus] = useState('resolved');
    const [resolving, setResolving] = useState(false);

    const fetchEscalations = useCallback(async () => {
        setLoading(true);
        try {
            const params = { limit, offset: page * limit };
            if (status) params.status = status;
            if (severityLevel) params.severity_level = severityLevel;
            const [escRes, cRes] = await Promise.all([
                getEscalations(params),
                getCounsellors(),
            ]);
            const d = escRes.data.data;
            setEscalations(d.escalations || d || []);
            setTotal(d.total || 0);
            setCounsellors(cRes.data?.data || []);
        } catch (e) {
            console.error(e);
            toast.error('Failed to load escalations');
        } finally {
            setLoading(false);
        }
    }, [status, severityLevel, page]);

    useEffect(() => { fetchEscalations(); }, [fetchEscalations]);

    const handleAssign = async (escalationId, counsellorId) => {
        try {
            await assignEscalationCounsellor(escalationId, counsellorId);
            toast.success('Counsellor assigned');
            fetchEscalations();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Assignment failed');
        }
    };

    const handleStart = async (escalationId) => {
        try {
            await updateEscalationStatusAdmin(escalationId, 'in_progress');
            toast.success('Status updated to In Progress');
            fetchEscalations();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Update failed');
        }
    };

    const handleResolveSubmit = async (e) => {
        e.preventDefault();
        if (!resolveTarget || !resolutionNotes.trim()) return;
        setResolving(true);
        try {
            await resolveEscalationAdmin(resolveTarget.id, resolutionNotes.trim(), resolveStatus);
            toast.success('Escalation resolved');
            setResolveTarget(null);
            setResolutionNotes('');
            fetchEscalations();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Resolve failed');
        } finally {
            setResolving(false);
        }
    };

    const totalPages = Math.ceil(total / limit);

    const openCount = escalations.filter(e => e.status === 'open').length;
    const inProgressCount = escalations.filter(e => e.status === 'in_progress').length;
    const criticalCount = escalations.filter(e => e.severity_level >= 4).length;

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
                        <span className="text-xs bg-red-500/20 text-red-400 px-2 py-0.5 rounded-full font-medium">Escalations</span>
                    </div>
                    <button onClick={fetchEscalations} className="flex items-center gap-2 text-slate-400 hover:text-white transition-colors text-sm">
                        <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
                        Refresh
                    </button>
                </div>
            </nav>

            <main className="max-w-6xl mx-auto px-6 py-10 space-y-6">
                <div>
                    <h1 className="text-3xl font-bold text-white mb-1">Escalations 🚨</h1>
                    <p className="text-slate-400">Monitor, assign counsellors, and resolve escalation cases across the institution.</p>
                </div>

                {/* Summary pills */}
                <div className="flex flex-wrap gap-3">
                    <div className="flex items-center gap-2 bg-red-500/10 border border-red-500/20 text-red-400 rounded-xl px-4 py-2 text-sm">
                        <span className="w-2 h-2 rounded-full bg-red-400" />
                        <span className="font-medium">{openCount}</span> Open
                    </div>
                    <div className="flex items-center gap-2 bg-amber-500/10 border border-amber-500/20 text-amber-400 rounded-xl px-4 py-2 text-sm">
                        <span className="w-2 h-2 rounded-full bg-amber-400" />
                        <span className="font-medium">{inProgressCount}</span> In Progress
                    </div>
                    <div className="flex items-center gap-2 bg-rose-500/10 border border-rose-500/20 text-rose-400 rounded-xl px-4 py-2 text-sm">
                        <AlertTriangle size={14} />
                        <span className="font-medium">{criticalCount}</span> Critical on this page
                    </div>
                    <div className="ml-auto flex items-center gap-1 text-xs text-slate-500">
                        <span className="text-white font-medium">{total}</span> total escalations
                    </div>
                </div>

                {/* Filters */}
                <div className="flex flex-wrap gap-3">
                    <select value={status} onChange={e => { setStatus(e.target.value); setPage(0); }}
                        className="bg-slate-900 border border-slate-800 text-slate-300 text-sm rounded-xl px-4 py-2.5 focus:outline-none focus:border-red-500">
                        <option value="">All Statuses</option>
                        <option value="open">Open</option>
                        <option value="in_progress">In Progress</option>
                        <option value="resolved">Resolved</option>
                        <option value="false_alarm">False Alarm</option>
                    </select>
                    <select value={severityLevel} onChange={e => { setSeverityLevel(e.target.value); setPage(0); }}
                        className="bg-slate-900 border border-slate-800 text-slate-300 text-sm rounded-xl px-4 py-2.5 focus:outline-none focus:border-red-500">
                        <option value="">All Severities</option>
                        {[1, 2, 3, 4, 5].map(n => (
                            <option key={n} value={n}>Level {n} — {SEVERITY_LABELS[n]}</option>
                        ))}
                    </select>
                </div>

                {/* Cards */}
                {loading ? (
                    <div className="flex items-center justify-center py-24">
                        <div className="w-8 h-8 border-2 border-red-500 border-t-transparent rounded-full animate-spin" />
                    </div>
                ) : escalations.length === 0 ? (
                    <div className="text-center py-24 bg-slate-900/60 border border-slate-800 rounded-2xl">
                        <AlertTriangle className="w-10 h-10 text-slate-700 mx-auto mb-3" />
                        <p className="text-slate-500">No escalations found for the selected filters.</p>
                    </div>
                ) : (
                    <div className="space-y-4">
                        {escalations.map((esc, i) => (
                            <EscalationCard
                                key={esc.id || i}
                                esc={esc}
                                counsellors={counsellors}
                                onAssign={handleAssign}
                                onStart={handleStart}
                                onOpenResolve={(item) => {
                                    setResolveTarget(item);
                                    setResolveStatus('resolved');
                                    setResolutionNotes('');
                                }}
                            />
                        ))}
                    </div>
                )}

                {/* Pagination */}
                {totalPages > 1 && (
                    <div className="flex items-center justify-between pt-2">
                        <span className="text-xs text-slate-500">Page {page + 1} of {totalPages}</span>
                        <div className="flex gap-2">
                            <button disabled={page === 0} onClick={() => setPage(p => p - 1)}
                                className="flex items-center gap-1 px-3 py-1.5 text-sm text-slate-400 hover:text-white disabled:opacity-30 transition-colors border border-slate-800 rounded-lg">
                                <ChevronLeft size={15} /> Prev
                            </button>
                            <button disabled={page >= totalPages - 1} onClick={() => setPage(p => p + 1)}
                                className="flex items-center gap-1 px-3 py-1.5 text-sm text-slate-400 hover:text-white disabled:opacity-30 transition-colors border border-slate-800 rounded-lg">
                                Next <ChevronRight size={15} />
                            </button>
                        </div>
                    </div>
                )}

                {resolveTarget && (
                    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => setResolveTarget(null)}>
                        <form
                            onSubmit={handleResolveSubmit}
                            onClick={(e) => e.stopPropagation()}
                            className="bg-slate-900 border border-slate-700 rounded-2xl p-6 w-full max-w-md space-y-4"
                        >
                            <div className="flex items-center justify-between">
                                <h3 className="text-lg font-semibold text-white">Resolve Escalation</h3>
                                <button type="button" onClick={() => setResolveTarget(null)} className="text-slate-400 hover:text-white">
                                    <X size={18} />
                                </button>
                            </div>
                            <p className="text-xs text-slate-400">Student: {resolveTarget.student_name}</p>

                            <div>
                                <label className="block text-xs text-slate-400 mb-1">Outcome</label>
                                <select
                                    value={resolveStatus}
                                    onChange={(e) => setResolveStatus(e.target.value)}
                                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white"
                                >
                                    <option value="resolved">Resolved</option>
                                    <option value="false_alarm">False Alarm</option>
                                </select>
                            </div>

                            <div>
                                <label className="block text-xs text-slate-400 mb-1">Resolution Notes *</label>
                                <textarea
                                    required
                                    rows={4}
                                    value={resolutionNotes}
                                    onChange={(e) => setResolutionNotes(e.target.value)}
                                    placeholder="Document actions taken and resolution summary..."
                                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                                />
                            </div>

                            <div className="flex justify-end gap-2">
                                <button type="button" onClick={() => setResolveTarget(null)} className="px-4 py-2 text-sm text-slate-400 hover:text-white">
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={resolving}
                                    className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-xl text-sm font-semibold"
                                >
                                    {resolving ? 'Saving...' : 'Confirm Resolution'}
                                </button>
                            </div>
                        </form>
                    </div>
                )}
            </main>
        </div>
    );
}
