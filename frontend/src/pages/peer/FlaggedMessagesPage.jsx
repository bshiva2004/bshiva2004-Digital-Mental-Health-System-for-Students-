import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { getPeerSessions } from '../../services/peerService';
import { getSessionById, escalateSession } from '../../services/chatService';
import toast from 'react-hot-toast';
import {
    ChevronLeft, Brain, AlertTriangle, Loader2, Flag,
    User, ChevronDown, ChevronRight, ShieldAlert, MessageSquare
} from 'lucide-react';

function formatDate(dateStr) {
    if (!dateStr) return '—';
    const d = new Date(dateStr);
    return d.toLocaleDateString([], { month: 'short', day: 'numeric' }) +
        ' · ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function FlaggedMessagesPage() {
    const navigate = useNavigate();
    const { user } = useAuth();

    const [loading, setLoading] = useState(true);
    // groupedData: [{ session, student, flaggedMessages }]
    const [groupedData, setGroupedData] = useState([]);
    const [expandedSessions, setExpandedSessions] = useState({});
    const [escalating, setEscalating] = useState({});

    useEffect(() => {
        loadFlaggedMessages();
    }, []);

    const loadFlaggedMessages = async () => {
        setLoading(true);
        try {
            // Step 1: get all peer sessions
            const sessRes = await getPeerSessions({ limit: 100 });
            const sessions = sessRes.data?.data?.sessions || [];

            // Step 2: fetch full session details (with messages) in parallel
            const detailResults = await Promise.allSettled(
                sessions.map(s => getSessionById(s._id))
            );

            // Step 3: filter and group sessions that have flagged messages
            const groups = [];
            detailResults.forEach((result, idx) => {
                if (result.status !== 'fulfilled') return;
                const session = result.value.data?.data;
                if (!session) return;

                const flaggedMessages = (session.messages || []).filter(m => m.flagged === true);
                if (flaggedMessages.length === 0) return;

                groups.push({
                    session,
                    studentName: session.student_id?.name || 'Student',
                    studentEmail: session.student_id?.email || '',
                    flaggedMessages,
                });
            });

            // Sort: most recent flagged message first
            groups.sort((a, b) => {
                const aLatest = new Date(a.flaggedMessages.at(-1)?.sent_at || 0);
                const bLatest = new Date(b.flaggedMessages.at(-1)?.sent_at || 0);
                return bLatest - aLatest;
            });

            setGroupedData(groups);

            // Auto-expand first group
            if (groups.length > 0) {
                setExpandedSessions({ [groups[0].session._id]: true });
            }
        } catch {
            toast.error('Failed to load flagged messages');
        } finally {
            setLoading(false);
        }
    };

    const toggleExpand = (sessionId) => {
        setExpandedSessions(prev => ({ ...prev, [sessionId]: !prev[sessionId] }));
    };

    const handleEscalate = async (session) => {
        const confirm = window.confirm(
            `Escalate session with ${session.student_id?.name || 'this student'}? Admin and counsellors will be notified.`
        );
        if (!confirm) return;

        setEscalating(prev => ({ ...prev, [session._id]: true }));
        try {
            await escalateSession(session._id, {
                severity_level: 3,
                notes: 'Escalated by peer due to flagged messages'
            });
            toast.success('Session escalated');
            loadFlaggedMessages();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to escalate');
        } finally {
            setEscalating(prev => ({ ...prev, [session._id]: false }));
        }
    };

    const totalFlagged = groupedData.reduce((acc, g) => acc + g.flaggedMessages.length, 0);

    return (
        <div className="min-h-screen flex flex-col bg-gradient-to-br from-slate-950 via-emerald-950 to-slate-950">
            {/* Nav */}
            <nav className="border-b border-slate-800 bg-slate-950/80 backdrop-blur-xl sticky top-0 z-50">
                <div className="max-w-5xl mx-auto px-6 py-3 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <button onClick={() => navigate('/peer')} className="text-slate-400 hover:text-white p-1 transition-colors">
                            <ChevronLeft size={20} />
                        </button>
                        <Brain className="w-6 h-6 text-emerald-400" />
                        <span className="text-lg font-bold text-white">Flagged Messages</span>
                        <span className="text-xs bg-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded-full font-medium">Peer</span>
                    </div>
                    <span className="text-slate-400 text-sm">Hi, {user?.name?.split(' ')[0]}</span>
                </div>
            </nav>

            <main className="max-w-5xl mx-auto w-full px-6 py-8 flex-1">

                {/* Summary header */}
                <div className="mb-7">
                    <h1 className="text-2xl font-bold text-white mb-1 flex items-center gap-2">
                        <Flag className="w-6 h-6 text-amber-400" />
                        Flagged Conversations
                    </h1>
                    <p className="text-slate-400 text-sm">
                        Messages automatically flagged by the system across your peer sessions.
                    </p>
                </div>

                {loading ? (
                    <div className="flex flex-col items-center justify-center py-24 gap-3">
                        <Loader2 className="w-8 h-8 text-emerald-500 animate-spin" />
                        <p className="text-slate-500 text-sm">Loading flagged messages...</p>
                    </div>
                ) : groupedData.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-24 gap-4 text-slate-600">
                        <Flag className="w-14 h-14 opacity-20" />
                        <p className="text-base">No flagged messages across your sessions.</p>
                        <p className="text-sm text-slate-600">You're all clear 👍</p>
                    </div>
                ) : (
                    <>
                        {/* Stats bar */}
                        <div className="flex items-center gap-4 mb-6">
                            <StatPill label="Sessions with flags" value={groupedData.length} color="amber" />
                            <StatPill label="Total flagged messages" value={totalFlagged} color="rose" />
                        </div>

                        {/* Session groups */}
                        <div className="space-y-4">
                            {groupedData.map(({ session, studentName, studentEmail, flaggedMessages }) => {
                                const isOpen = !!expandedSessions[session._id];
                                const isEscalated = session.status === 'escalated';

                                return (
                                    <div key={session._id}
                                        className="bg-slate-900/60 border border-slate-800 rounded-2xl overflow-hidden">

                                        {/* Session header (clickable to expand) */}
                                        <button
                                            onClick={() => toggleExpand(session._id)}
                                            className="w-full px-5 py-4 flex items-center justify-between hover:bg-slate-800/30 transition-colors text-left"
                                        >
                                            <div className="flex items-center gap-3 min-w-0">
                                                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-500 flex items-center justify-center shrink-0">
                                                    <span className="text-white font-bold text-sm">
                                                        {studentName.charAt(0).toUpperCase()}
                                                    </span>
                                                </div>
                                                <div className="min-w-0">
                                                    <div className="flex items-center gap-2 flex-wrap">
                                                        <span className="text-white font-semibold">{studentName}</span>
                                                        {isEscalated && (
                                                            <span className="text-[10px] bg-rose-500/15 text-rose-400 border border-rose-500/20 px-2 py-0.5 rounded-full font-medium flex items-center gap-1">
                                                                <ShieldAlert size={10} /> Escalated
                                                            </span>
                                                        )}
                                                    </div>
                                                    <p className="text-xs text-slate-500 truncate">{studentEmail}</p>
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-3 shrink-0 ml-4">
                                                <span className="text-xs font-semibold bg-amber-500/15 text-amber-400 border border-amber-500/20 px-2.5 py-1 rounded-full flex items-center gap-1.5">
                                                    <Flag size={11} />
                                                    {flaggedMessages.length} flagged
                                                </span>
                                                {isOpen
                                                    ? <ChevronDown size={16} className="text-slate-400" />
                                                    : <ChevronRight size={16} className="text-slate-400" />
                                                }
                                            </div>
                                        </button>

                                        {/* Flagged messages list */}
                                        {isOpen && (
                                            <div className="border-t border-slate-800">
                                                <div className="p-4 space-y-3">
                                                    {flaggedMessages.map((msg, idx) => (
                                                        <FlaggedMessageCard key={msg._id || idx} msg={msg} />
                                                    ))}
                                                </div>

                                                {/* Actions footer */}
                                                <div className="px-5 py-3 border-t border-slate-800/60 bg-slate-900/40 flex items-center justify-between gap-3 flex-wrap">
                                                    <button
                                                        onClick={() => navigate('/peer/sessions')}
                                                        className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-emerald-400 transition-colors"
                                                    >
                                                        <MessageSquare size={13} />
                                                        Open Chat Session
                                                    </button>

                                                    {!isEscalated && session.status === 'active' && (
                                                        <button
                                                            onClick={() => handleEscalate(session)}
                                                            disabled={!!escalating[session._id]}
                                                            className="flex items-center gap-1.5 px-3 py-1.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 rounded-lg text-xs font-semibold transition-colors"
                                                        >
                                                            {escalating[session._id]
                                                                ? <Loader2 size={13} className="animate-spin" />
                                                                : <AlertTriangle size={13} />
                                                            }
                                                            Escalate Session
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </>
                )}
            </main>
        </div>
    );
}

function FlaggedMessageCard({ msg }) {
    const senderLabel = msg.sender_role
        ? msg.sender_role.charAt(0).toUpperCase() + msg.sender_role.slice(1)
        : 'Unknown';

    return (
        <div className="bg-slate-800/50 border border-amber-500/15 rounded-xl p-4">
            <div className="flex items-start justify-between gap-3 mb-2">
                <div className="flex items-center gap-2">
                    <User size={12} className="text-slate-500" />
                    <span className="text-xs font-medium text-slate-400">{senderLabel}</span>
                    <span className="text-slate-700">·</span>
                    <span className="text-[11px] text-slate-500">{formatDate(msg.sent_at)}</span>
                </div>
                <span className="flex items-center gap-1 text-[10px] font-semibold text-amber-400 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded-full shrink-0">
                    <Flag size={9} /> Flagged
                </span>
            </div>

            <p className="text-slate-200 text-sm leading-relaxed mb-2">{msg.content}</p>

            {msg.flag_reason && (
                <div className="flex items-start gap-2 mt-2 pt-2 border-t border-slate-700/60">
                    <AlertTriangle size={12} className="text-amber-400 mt-0.5 shrink-0" />
                    <p className="text-xs text-amber-300/80">
                        <span className="font-semibold text-amber-400">Reason: </span>
                        {msg.flag_reason}
                    </p>
                </div>
            )}
        </div>
    );
}

function StatPill({ label, value, color }) {
    const colors = {
        amber: 'bg-amber-500/10 border-amber-500/20 text-amber-400',
        rose: 'bg-rose-500/10  border-rose-500/20  text-rose-400',
    };
    return (
        <div className={`flex items-center gap-2 px-4 py-2 rounded-xl border text-sm font-medium ${colors[color]}`}>
            <span className="text-lg font-bold">{value}</span>
            <span className="text-xs opacity-70">{label}</span>
        </div>
    );
}