import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { getStudentbyId } from '../../services/counsellorService';
import {
    ChevronLeft, Brain, User, Phone, Mail, BookOpen, Calendar,
    TrendingUp, TrendingDown, Minus, AlertTriangle, Activity,
    Shield, Clock, MessageCircle, Zap, Heart, CheckCircle2,
    XCircle, AlertCircle, ChevronRight, Building
} from 'lucide-react';
import toast from 'react-hot-toast';

const SEVERITY_CONFIG = {
    minimal: { color: 'text-emerald-400', bg: 'bg-emerald-500/10', border: 'border-emerald-500/20', bar: 'bg-emerald-500', label: 'Minimal' },
    mild: { color: 'text-sky-400', bg: 'bg-sky-500/10', border: 'border-sky-500/20', bar: 'bg-sky-500', label: 'Mild' },
    moderate: { color: 'text-amber-400', bg: 'bg-amber-500/10', border: 'border-amber-500/20', bar: 'bg-amber-500', label: 'Moderate' },
    moderately_severe: { color: 'text-orange-400', bg: 'bg-orange-500/10', border: 'border-orange-500/20', bar: 'bg-orange-500', label: 'Mod. Severe' },
    severe: { color: 'text-rose-400', bg: 'bg-rose-500/10', border: 'border-rose-500/20', bar: 'bg-rose-500', label: 'Severe' },
};

const TRIGGER_ICONS = {
    chatbot: { icon: MessageCircle, label: 'AI Chatbot', color: 'text-violet-400', bg: 'bg-violet-500/10' },
    peer: { icon: Heart, label: 'Peer Support', color: 'text-pink-400', bg: 'bg-pink-500/10' },
    manual: { icon: Shield, label: 'Manual', color: 'text-slate-400', bg: 'bg-slate-500/10' },
    phq: { icon: Activity, label: 'PHQ Assessment', color: 'text-amber-400', bg: 'bg-amber-500/10' },
};

const TOOL_MAX = { 'PHQ-9': 27, 'GAD-7': 21 };

function ScoreBar({ score, max, severity }) {
    const cfg = SEVERITY_CONFIG[severity] || SEVERITY_CONFIG.mild;
    const pct = Math.min((score / max) * 100, 100);
    return (
        <div className="w-full bg-slate-800 rounded-full h-1.5 overflow-hidden">
            <div className={`h-full rounded-full transition-all duration-700 ${cfg.bar}`} style={{ width: `${pct}%` }} />
        </div>
    );
}

function TrendBadge({ trend }) {
    if (trend === 'improving') return (
        <span className="flex items-center gap-1 text-emerald-400 text-xs font-semibold bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-full">
            <TrendingDown size={11} /> Improving
        </span>
    );
    if (trend === 'worsening') return (
        <span className="flex items-center gap-1 text-rose-400 text-xs font-semibold bg-rose-500/10 border border-rose-500/20 px-2.5 py-1 rounded-full">
            <TrendingUp size={11} /> Worsening
        </span>
    );
    return (
        <span className="flex items-center gap-1 text-slate-400 text-xs font-semibold bg-slate-500/10 border border-slate-500/20 px-2.5 py-1 rounded-full">
            <Minus size={11} /> Stable
        </span>
    );
}

function StatCard({ icon: Icon, label, value, sub, accent = 'amber' }) {
    const accents = {
        amber: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
        emerald: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
        rose: 'text-rose-400 bg-rose-500/10 border-rose-500/20',
        sky: 'text-sky-400 bg-sky-500/10 border-sky-500/20',
    };
    return (
        <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-4 flex flex-col gap-2">
            <div className={`w-8 h-8 rounded-xl flex items-center justify-center border ${accents[accent]}`}>
                <Icon size={15} />
            </div>
            <div>
                <p className="text-2xl font-bold text-white">{value}</p>
                <p className="text-xs text-slate-500 mt-0.5">{label}</p>
                {sub && <p className="text-xs text-slate-600 mt-0.5">{sub}</p>}
            </div>
        </div>
    );
}

export default function StudentProfilePage() {
    const { studentId } = useParams();
    const navigate = useNavigate();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        (async () => {
            try {
                const res = await getStudentbyId(studentId);
                setData(res.data?.data);
            } catch {
                toast.error('Failed to load student profile');
            } finally {
                setLoading(false);
            }
        })();
    }, [studentId]);

    if (loading) return (
        <div className="min-h-screen bg-gradient-to-br from-slate-950 via-amber-950/20 to-slate-950 flex items-center justify-center">
            <div className="flex flex-col items-center gap-3">
                <Brain className="w-10 h-10 text-amber-400 animate-pulse" />
                <p className="text-slate-400 text-sm">Loading student profile…</p>
            </div>
        </div>
    );

    if (!data) return (
        <div className="min-h-screen bg-gradient-to-br from-slate-950 via-amber-950/20 to-slate-950 flex items-center justify-center">
            <p className="text-slate-400">Student not found.</p>
        </div>
    );

    const { profile, insights, bookings, assessments, escalations } = data;
    const latestAssessment = insights?.latestAssessment;
    const latestSeverity = SEVERITY_CONFIG[latestAssessment?.severity_level] || SEVERITY_CONFIG.mild;

    // Group escalations by trigger source for summary
    const escalationSummary = escalations?.reduce((acc, e) => {
        const key = e.trigger_source || 'manual';
        acc[key] = (acc[key] || 0) + 1;
        return acc;
    }, {}) || {};

    // Deduplicate assessments by taking latest per tool
    const assessmentTimeline = [...(assessments || [])].sort(
        (a, b) => new Date(b.taken_at) - new Date(a.taken_at)
    );

    const formatDate = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
    const formatRelative = (d) => {
        const diff = Date.now() - new Date(d).getTime();
        const days = Math.floor(diff / 86400000);
        if (days === 0) return 'Today';
        if (days === 1) return 'Yesterday';
        return `${days}d ago`;
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-950 via-amber-950/20 to-slate-950">
            {/* Nav */}
            <nav className="border-b border-slate-800 bg-slate-950/80 backdrop-blur-xl sticky top-0 z-50">
                <div className="max-w-5xl mx-auto px-6 py-4 flex items-center gap-4">
                    <button onClick={() => navigate(-1)} className="text-slate-400 hover:text-white transition-colors">
                        <ChevronLeft size={20} />
                    </button>
                    <Brain className="w-6 h-6 text-amber-400" />
                    <span className="text-lg font-bold text-white">Student Profile</span>
                </div>
            </nav>

            <main className="max-w-5xl mx-auto px-6 py-8 space-y-6">

                {/* ── Hero Card ── */}
                <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-6">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-center gap-4">
                            {/* Avatar */}
                            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-500/30 to-amber-600/10 border border-amber-500/20 flex items-center justify-center shrink-0">
                                <User className="w-7 h-7 text-amber-400" />
                            </div>
                            <div>
                                <h1 className="text-xl font-bold text-white">{profile.name}</h1>
                                <p className="text-slate-400 text-sm">{profile.roll_number} · {profile.department} · Year {profile.year_of_study}</p>
                                <p className="text-slate-500 text-xs mt-0.5">Last active {formatRelative(profile.last_active_at)}</p>
                            </div>
                        </div>

                        {/* Current severity pill */}
                        {latestAssessment && (
                            <div className={`flex flex-col items-center px-5 py-3 rounded-xl border ${latestSeverity.bg} ${latestSeverity.border} shrink-0`}>
                                <span className={`text-2xl font-black ${latestSeverity.color}`}>{latestAssessment.total_score}</span>
                                <span className={`text-xs font-semibold ${latestSeverity.color}`}>{latestSeverity.label}</span>
                                <span className="text-xs text-slate-500 mt-0.5">{latestAssessment.tool_used}</span>
                            </div>
                        )}
                    </div>

                    {/* Contact row */}
                    <div className="mt-4 pt-4 border-t border-slate-800 flex flex-wrap gap-4 text-sm text-slate-400">
                        <div className="flex items-center gap-1.5"><Mail size={13} />{profile.email}</div>
                        <div className="flex items-center gap-1.5"><Phone size={13} />{profile.phone}</div>
                        <div className="flex items-center gap-1.5"><BookOpen size={13} />{profile.institution_id}</div>
                    </div>
                </div>

                {/* ── Quick Stats ── */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    <StatCard icon={Activity} label="Total Sessions" value={insights?.totalSessions ?? 0} accent="sky" />
                    <StatCard
                        icon={AlertTriangle}
                        label="Escalations"
                        value={insights?.totalEscalations ?? 0}
                        sub={`${escalations?.filter(e => e.status === 'open').length ?? 0} open`}
                        accent="rose"
                    />
                    <StatCard
                        icon={Calendar}
                        label="Counselling Sessions"
                        value={bookings?.filter(b => b.status === 'completed').length ?? 0}
                        sub="Completed"
                        accent="emerald"
                    />
                    <StatCard
                        icon={Zap}
                        label="PHQ Score"
                        value={profile.latest_phq_score ?? '—'}
                        sub={profile.latest_phq_severity ?? ''}
                        accent="amber"
                    />
                </div>

                {/* ── Assessment History ── */}
                <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-5 space-y-4">
                    <div className="flex items-center justify-between">
                        <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                            <Activity size={15} className="text-amber-400" /> Assessment History
                        </h2>
                        <TrendBadge trend={insights?.trend} />
                    </div>

                    {assessmentTimeline.length === 0 ? (
                        <p className="text-slate-500 text-sm text-center py-4">No assessments yet</p>
                    ) : (
                        <div className="space-y-3">
                            {assessmentTimeline.map((a, i) => {
                                const cfg = SEVERITY_CONFIG[a.severity_level] || SEVERITY_CONFIG.mild;
                                const max = TOOL_MAX[a.tool_used] || 27;
                                const isLatest = i === 0;
                                return (
                                    <div key={a.id} className={`rounded-xl p-4 border ${isLatest ? `${cfg.bg} ${cfg.border}` : 'bg-slate-800/40 border-slate-700/50'}`}>
                                        <div className="flex items-center justify-between mb-2">
                                            <div className="flex items-center gap-2">
                                                <span className="text-xs font-bold text-slate-300">{a.tool_used}</span>
                                                {isLatest && <span className="text-[10px] bg-amber-500/20 text-amber-400 border border-amber-500/20 px-1.5 py-0.5 rounded-full font-semibold">Latest</span>}
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <span className={`text-sm font-bold ${cfg.color}`}>{a.total_score}/{max}</span>
                                                <span className={`text-[10px] px-2 py-0.5 rounded-full border font-semibold ${cfg.bg} ${cfg.color} ${cfg.border}`}>{cfg.label}</span>
                                            </div>
                                        </div>
                                        <ScoreBar score={a.total_score} max={max} severity={a.severity_level} />
                                        <p className="text-xs text-slate-500 mt-1.5">{formatDate(a.taken_at)}</p>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>

                {/* ── Escalation Overview ── */}
                <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-5 space-y-4">
                    <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                        <AlertTriangle size={15} className="text-rose-400" /> Escalation Overview
                    </h2>

                    {/* Trigger breakdown */}
                    {Object.keys(escalationSummary).length > 0 ? (
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            {Object.entries(escalationSummary).map(([src, count]) => {
                                const t = TRIGGER_ICONS[src] || TRIGGER_ICONS.manual;
                                const Icon = t.icon;
                                return (
                                    <div key={src} className={`rounded-xl p-3 ${t.bg} border border-slate-700/50 flex flex-col gap-1`}>
                                        <div className="flex items-center gap-1.5">
                                            <Icon size={12} className={t.color} />
                                            <span className={`text-[10px] font-semibold ${t.color}`}>{t.label}</span>
                                        </div>
                                        <span className="text-white text-xl font-bold">{count}</span>
                                        <span className="text-slate-500 text-[10px]">escalation{count !== 1 ? 's' : ''}</span>
                                    </div>
                                );
                            })}
                        </div>
                    ) : (
                        <p className="text-slate-500 text-sm text-center py-2">No escalations recorded</p>
                    )}

                    {/* Recent escalations */}
                    {escalations && escalations.length > 0 && (
                        <div className="space-y-2 mt-1">
                            <p className="text-xs text-slate-500 uppercase tracking-wider">Recent</p>
                            {escalations.slice(0, 4).map(e => {
                                const t = TRIGGER_ICONS[e.trigger_source] || TRIGGER_ICONS.manual;
                                const Icon = t.icon;
                                return (
                                    <div key={e.id} className="flex items-center gap-3 bg-slate-800/40 rounded-xl px-4 py-2.5 border border-slate-700/40">
                                        <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${t.bg} shrink-0`}>
                                            <Icon size={12} className={t.color} />
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <p className="text-xs text-slate-300">{t.label} trigger</p>
                                            {e.phq_score && (
                                                <p className="text-[10px] text-slate-500">PHQ score at trigger: {e.phq_score} ({e.phq_severity?.replace('_', ' ')})</p>
                                            )}
                                        </div>
                                        <div className="flex items-center gap-2 shrink-0">
                                            <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-semibold border ${e.severity_level >= 5 ? 'text-rose-400 bg-rose-500/10 border-rose-500/20'
                                                : e.severity_level >= 3 ? 'text-orange-400 bg-orange-500/10 border-orange-500/20'
                                                    : 'text-slate-400 bg-slate-500/10 border-slate-500/20'
                                                }`}>Sev. {e.severity_level}</span>
                                            <span className={`text-[10px] px-1.5 py-0.5 rounded-full border ${e.status === 'open' ? 'text-amber-400 bg-amber-500/10 border-amber-500/20' : 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20'
                                                }`}>{e.status}</span>
                                            <span className="text-[10px] text-slate-600">{formatRelative(e.escalated_at)}</span>
                                        </div>
                                    </div>
                                );
                            })}
                            {escalations.length > 4 && (
                                <p className="text-xs text-slate-500 text-center pt-1">+{escalations.length - 4} more escalations</p>
                            )}
                        </div>
                    )}
                </div>

                {/* ── Counselling Bookings ── */}
                <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-5 space-y-3">
                    <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                        <Calendar size={15} className="text-amber-400" /> Counselling Sessions
                    </h2>
                    {bookings && bookings.length > 0 ? (
                        <div className="space-y-2">
                            {bookings.map(b => {
                                const statusCfg = {
                                    confirmed: { icon: AlertCircle, color: 'text-amber-400', label: 'Upcoming' },
                                    completed: { icon: CheckCircle2, color: 'text-emerald-400', label: 'Completed' },
                                    cancelled: { icon: XCircle, color: 'text-slate-400', label: 'Cancelled' },
                                    no_show: { icon: XCircle, color: 'text-rose-400', label: 'No Show' },
                                }[b.status] || { icon: AlertCircle, color: 'text-slate-400', label: b.status };
                                const Icon = statusCfg.icon;
                                const dateStr = new Date(b.slot_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
                                return (
                                    <div key={b.id} className="flex items-center gap-3 bg-slate-800/40 rounded-xl px-4 py-2.5 border border-slate-700/40">
                                        <Icon size={14} className={statusCfg.color} />
                                        <div className="flex-1">
                                            <p className="text-xs text-slate-300">{dateStr}</p>
                                            {b.student_notes && <p className="text-[10px] text-slate-500 italic mt-0.5">"{b.student_notes}"</p>}
                                            {b.counsellor_notes && <p className="text-[10px] text-amber-400/60 italic mt-0.5">Note: {b.counsellor_notes}</p>}
                                        </div>
                                        <div className="flex items-center gap-2 shrink-0">
                                            <span className="flex items-center gap-1 text-[10px] text-slate-500">
                                                <Building size={10} /> {b.mode?.replace('_', ' ')}
                                            </span>
                                            <span className={`text-[10px] font-semibold ${statusCfg.color}`}>{statusCfg.label}</span>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    ) : (
                        <p className="text-slate-500 text-sm text-center py-4">No bookings yet</p>
                    )}
                </div>

                {/* ── Emergency Contacts ── */}
                {profile.emergency_contacts?.length > 0 && (
                    <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-5 space-y-3">
                        <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                            <Shield size={15} className="text-emerald-400" /> Emergency Contacts
                        </h2>
                        <div className="space-y-2">
                            {profile.emergency_contacts.map(c => (
                                <div key={c._id} className="flex items-center gap-3 bg-slate-800/40 rounded-xl px-4 py-2.5 border border-slate-700/40">
                                    <div className="w-7 h-7 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center shrink-0">
                                        <User size={12} className="text-emerald-400" />
                                    </div>
                                    <div className="flex-1">
                                        <p className="text-sm text-slate-200 font-medium">{c.name}</p>
                                        <p className="text-xs text-slate-500 capitalize">{c.label}</p>
                                    </div>
                                    <p className="text-xs text-slate-400">{c.phone}</p>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* ── Peer Buddy ── */}
                {profile.assigned_peer_id && (
                    <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-5">
                        <h2 className="text-sm font-semibold text-white flex items-center gap-2 mb-3">
                            <Heart size={15} className="text-pink-400" /> Assigned Peer Buddy
                        </h2>
                        <div className="flex items-center gap-3 bg-slate-800/40 rounded-xl px-4 py-3 border border-slate-700/40">
                            <div className="w-9 h-9 rounded-xl bg-pink-500/10 border border-pink-500/20 flex items-center justify-center">
                                <User size={14} className="text-pink-400" />
                            </div>
                            <div>
                                <p className="text-sm text-white font-medium">{profile.assigned_peer_id.name}</p>
                                <p className="text-xs text-slate-500">{profile.assigned_peer_id.email} · {profile.assigned_peer_id.department}</p>
                            </div>
                        </div>
                    </div>
                )}
            </main>
        </div>
    );
}   