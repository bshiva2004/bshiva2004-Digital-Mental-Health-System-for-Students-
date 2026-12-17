import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Brain, ArrowLeft, AlertTriangle, RefreshCw, Clock, User, CheckCircle2,
    UserCheck, X, Loader2, ChevronRight
} from 'lucide-react';
import toast from 'react-hot-toast';
import {
    getCounsellorEscalations,
    assignEscalationToSelf,
    updateEscalationStatus,
    resolveEscalation,
} from '../../services/counsellorService';

const STATUS_STYLES = {
    open: { badge: 'bg-red-500/20 text-red-400 border border-red-500/30', dot: 'bg-red-400', label: 'Open' },
    in_progress: { badge: 'bg-amber-500/20 text-amber-400 border border-amber-500/30', dot: 'bg-amber-400', label: 'In Progress' },
    resolved: { badge: 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30', dot: 'bg-emerald-400', label: 'Resolved' },
    false_alarm: { badge: 'bg-slate-700 text-slate-400 border border-slate-600', dot: 'bg-slate-400', label: 'False Alarm' },
};

const SEVERITY_LABELS = { 1: 'Low', 2: 'Mild', 3: 'Moderate', 4: 'High', 5: 'Critical' };
const SEVERITY_STYLES = {
    1: 'bg-yellow-500/20 text-yellow-400',
    2: 'bg-amber-500/20 text-amber-400',
    3: 'bg-orange-500/20 text-orange-400',
    4: 'bg-red-500/20 text-red-400',
    5: 'bg-rose-500/20 text-rose-400',
};

export default function CounsellorEscalationsPage() {
    const navigate = useNavigate();
    const [escalations, setEscalations] = useState([]);
    const [loading, setLoading] = useState(true);
    const [statusFilter, setStatusFilter] = useState('');
    const [assignedOnly, setAssignedOnly] = useState(false);
    const [actionLoading, setActionLoading] = useState(null);

    // Resolve modal
    const [resolveTarget, setResolveTarget] = useState(null);
    const [resolutionNotes, setResolutionNotes] = useState('');
    const [resolveStatus, setResolveStatus] = useState('resolved');
    const [resolving, setResolving] = useState(false);

    const loadEscalations = useCallback(async () => {
        setLoading(true);
        try {
            const params = { limit: 50 };
            if (statusFilter) params.status = statusFilter;
            if (assignedOnly) params.assigned_to_me = 'true';
            const res = await getCounsellorEscalations(params);
            setEscalations(res.data?.data?.escalations || []);
        } catch {
            toast.error('Failed to load escalations');
        } finally {
            setLoading(false);
        }
    }, [statusFilter, assignedOnly]);

    useEffect(() => {
        loadEscalations();
    }, [loadEscalations]);

    const handleClaim = async (id) => {
        setActionLoading(`${id}-claim`);
        try {
            await assignEscalationToSelf(id);
            toast.success('Case assigned to you');
            loadEscalations();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to claim case');
        } finally {
            setActionLoading(null);
        }
    };

    const handleStart = async (id) => {
        setActionLoading(`${id}-start`);
        try {
            await updateEscalationStatus(id, 'in_progress');
            toast.success('Marked as In Progress');
            loadEscalations();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Status update failed');
        } finally {
            setActionLoading(null);
        }
    };

    const handleResolveSubmit = async (e) => {
        e.preventDefault();
        if (!resolutionNotes.trim() || !resolveTarget) return;
        setResolving(true);
        try {
            await resolveEscalation(resolveTarget.id, resolutionNotes.trim(), resolveStatus);
            toast.success('Escalation closed');
            setResolveTarget(null);
            setResolutionNotes('');
            loadEscalations();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to resolve case');
        } finally {
            setResolving(false);
        }
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-950 via-amber-950/20 to-slate-950">
            <nav className="border-b border-slate-800 bg-slate-950/80 backdrop-blur-xl sticky top-0 z-40">
                <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <button onClick={() => navigate('/counsellor')} className="text-slate-400 hover:text-white transition-colors">
                            <ArrowLeft size={18} />
                        </button>
                        <Brain className="w-6 h-6 text-amber-400" />
                        <span className="text-lg font-bold text-white">Counsellor Escalations</span>
                    </div>
                    <button onClick={loadEscalations} className="flex items-center gap-2 text-slate-400 hover:text-white text-sm">
                        <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
                        Refresh
                    </button>
                </div>
            </nav>

            <main className="max-w-5xl mx-auto px-6 py-8 space-y-6">
                <div>
                    <h1 className="text-2xl font-bold text-white">Escalation & Referral Cases</h1>
                    <p className="text-sm text-slate-400">Review risk alerts, inspect student assessment profiles, and log resolutions.</p>
                </div>

                {/* Filters */}
                <div className="flex flex-wrap items-center gap-3">
                    <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className="bg-slate-900 border border-slate-800 text-slate-300 text-sm rounded-xl px-4 py-2 focus:outline-none focus:border-amber-500"
                    >
                        <option value="">All Statuses</option>
                        <option value="open">Open</option>
                        <option value="in_progress">In Progress</option>
                        <option value="resolved">Resolved</option>
                        <option value="false_alarm">False Alarm</option>
                    </select>

                    <button
                        onClick={() => setAssignedOnly(!assignedOnly)}
                        className={`px-4 py-2 rounded-xl text-sm font-medium border transition-all ${
                            assignedOnly
                                ? 'bg-amber-600/20 border-amber-500/40 text-amber-300'
                                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                        }`}
                    >
                        Assigned to Me
                    </button>
                </div>

                {loading ? (
                    <div className="flex justify-center py-20">
                        <Loader2 className="w-8 h-8 text-amber-500 animate-spin" />
                    </div>
                ) : escalations.length === 0 ? (
                    <div className="text-center py-20 bg-slate-900/60 border border-slate-800 rounded-2xl">
                        <AlertTriangle className="w-12 h-12 text-slate-600 mx-auto mb-3" />
                        <p className="text-slate-400">No escalation cases found.</p>
                    </div>
                ) : (
                    <div className="space-y-4">
                        {escalations.map((esc) => {
                            const st = STATUS_STYLES[esc.status] || STATUS_STYLES.open;
                            const isFinal = esc.status === 'resolved' || esc.status === 'false_alarm';
                            return (
                                <div
                                    key={esc.id}
                                    className={`bg-slate-900/70 border rounded-2xl p-5 space-y-4 ${
                                        esc.severity_level >= 4 ? 'border-rose-500/30' : 'border-slate-800'
                                    }`}
                                >
                                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                                        <div className="flex items-start gap-3">
                                            <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                                                esc.severity_level >= 4 ? 'bg-rose-500/20 text-rose-400' : 'bg-amber-500/20 text-amber-400'
                                            }`}>
                                                <AlertTriangle size={18} />
                                            </div>
                                            <div>
                                                <button
                                                    onClick={() => navigate(`/counsellor/students/${esc.student_id}`)}
                                                    className="flex items-center gap-1.5 text-white font-semibold hover:text-amber-400 transition-colors"
                                                >
                                                    <span>{esc.student_name || 'Unknown Student'}</span>
                                                    <ChevronRight size={14} />
                                                </button>
                                                <p className="text-xs text-slate-400">
                                                    {esc.student_email || esc.student_id}
                                                    {esc.student_department ? ` · ${esc.student_department}` : ''}
                                                </p>
                                            </div>
                                        </div>

                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${SEVERITY_STYLES[esc.severity_level] || 'bg-slate-800 text-slate-300'}`}>
                                                Level {esc.severity_level} · {SEVERITY_LABELS[esc.severity_level] || 'Risk'}
                                            </span>
                                            <span className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full font-medium ${st.badge}`}>
                                                <span className={`w-1.5 h-1.5 rounded-full ${st.dot}`} />
                                                {st.label}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="flex flex-wrap gap-4 text-xs text-slate-400">
                                        <span className="flex items-center gap-1.5">
                                            <Clock size={12} />
                                            {new Date(esc.escalated_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                                        </span>
                                        <span>Trigger: <strong className="text-slate-200">{esc.trigger_source}</strong></span>
                                        {esc.phq_score !== null && esc.phq_score !== undefined && (
                                            <span>Assessment: <strong className="text-slate-200">{esc.phq_tool || 'PHQ'} {esc.phq_score} ({esc.phq_severity})</strong></span>
                                        )}
                                        {esc.assigned_counsellor_name && (
                                            <span className="flex items-center gap-1 text-amber-300">
                                                <User size={12} /> Assigned: {esc.assigned_counsellor_name}
                                            </span>
                                        )}
                                    </div>

                                    {esc.resolution_notes && (
                                        <div className="bg-slate-800/50 border border-slate-700/60 rounded-xl p-3 text-xs text-slate-300">
                                            <span className="text-slate-400 font-medium">Resolution Notes: </span>
                                            {esc.resolution_notes}
                                        </div>
                                    )}

                                    {!isFinal && (
                                        <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-800">
                                            {!esc.assigned_counsellor_id && (
                                                <button
                                                    onClick={() => handleClaim(esc.id)}
                                                    disabled={actionLoading === `${esc.id}-claim`}
                                                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/15 text-amber-300 border border-amber-500/30 hover:bg-amber-500/25 text-xs font-medium"
                                                >
                                                    <UserCheck size={13} /> Claim Case
                                                </button>
                                            )}
                                            {esc.status === 'open' && (
                                                <button
                                                    onClick={() => handleStart(esc.id)}
                                                    disabled={actionLoading === `${esc.id}-start`}
                                                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 hover:bg-indigo-500/25 text-xs font-medium"
                                                >
                                                    Mark In Progress
                                                </button>
                                            )}
                                            <button
                                                onClick={() => {
                                                    setResolveTarget(esc);
                                                    setResolveStatus('resolved');
                                                    setResolutionNotes('');
                                                }}
                                                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/25 text-xs font-medium"
                                            >
                                                <CheckCircle2 size={13} /> Resolve Case
                                            </button>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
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
                                    <option value="resolved">Resolved (Counselling / Support Provided)</option>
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
                                    placeholder="Document actions taken, follow-up plan, or safety check details..."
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
