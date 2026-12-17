import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Brain, ChevronLeft, TrendingDown, TrendingUp, Minus, Activity,
    Calendar, AlertTriangle, MessageCircle, Layers, Loader2
} from 'lucide-react';
import toast from 'react-hot-toast';
import { getMyProgress } from '../../services/studentService';

const TOOL_MAX = { 'PHQ-9': 27, 'GAD-7': 21, MASLOW: 100 };

const MASLOW_LABELS = {
    physiological: 'Physiological (Sleep, Rest & Health)',
    safety: 'Safety & Security (Campus, Routine & Stability)',
    belonging: 'Love & Belonging (Peers, Family & Connection)',
    esteem: 'Esteem & Confidence (Academic Self-Worth)',
    self_actualization: 'Self-Actualization (Purpose & Growth)',
};

function ScoreLineChart({ items, tool }) {
    const filtered = items.filter((a) => a.tool_used === tool);
    if (filtered.length === 0) {
        return <p className="text-xs text-slate-500 py-8 text-center">No {tool} assessments recorded yet.</p>;
    }

    const maxScore = TOOL_MAX[tool] || 27;
    const width = 560;
    const height = 170;
    const padX = 28;
    const padY = 20;
    const plotW = width - padX * 2;
    const plotH = height - padY * 2;

    const points = filtered.map((item, idx) => {
        const x = filtered.length === 1 ? padX + plotW / 2 : padX + (idx / (filtered.length - 1)) * plotW;
        const y = padY + plotH - (Math.min(item.total_score, maxScore) / maxScore) * plotH;
        return { x, y, item };
    });

    const polyline = points.map((p) => `${p.x},${p.y}`).join(' ');

    return (
        <div className="w-full overflow-x-auto">
            <svg viewBox={`0 0 ${width} ${height}`} className="w-full min-w-[360px] h-44">
                {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                    const y = padY + plotH - t * plotH;
                    return (
                        <g key={t}>
                            <line x1={padX} y1={y} x2={width - padX} y2={y} stroke="#1e293b" strokeDasharray="3 3" />
                            <text x={4} y={y + 4} fontSize="10" fill="#64748b">
                                {Math.round(t * maxScore)}
                            </text>
                        </g>
                    );
                })}
                {points.length > 1 && (
                    <polyline
                        fill="none"
                        stroke={tool === 'MASLOW' ? '#10b981' : '#818cf8'}
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        points={polyline}
                    />
                )}
                {points.map((p, i) => (
                    <g key={p.item.id || i}>
                        <circle
                            cx={p.x}
                            cy={p.y}
                            r="5"
                            fill={tool === 'MASLOW' ? '#34d399' : '#a5b4fc'}
                            stroke="#0f172a"
                            strokeWidth="2"
                        />
                        <text x={p.x} y={p.y - 10} textAnchor="middle" fontSize="10" fill="#e2e8f0" fontWeight="bold">
                            {p.item.total_score}
                        </text>
                        <text x={p.x} y={height - 3} textAnchor="middle" fontSize="9" fill="#64748b">
                            {new Date(p.item.taken_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                        </text>
                    </g>
                ))}
            </svg>
        </div>
    );
}

export default function ProgressPage() {
    const navigate = useNavigate();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [chartTool, setChartTool] = useState('PHQ-9');

    useEffect(() => {
        (async () => {
            try {
                const res = await getMyProgress();
                const d = res.data?.data;
                setData(d);
                if (d?.assessments?.length) {
                    const hasPhq = d.assessments.some((a) => a.tool_used === 'PHQ-9');
                    if (!hasPhq) setChartTool(d.assessments[0].tool_used);
                }
            } catch {
                toast.error('Failed to load progress data');
            } finally {
                setLoading(false);
            }
        })();
    }, []);

    const trendBadge = () => {
        const t = data?.trend;
        if (t === 'improving') {
            return (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-xs font-semibold">
                    <TrendingDown size={14} /> Improving Trend
                </span>
            );
        }
        if (t === 'worsening') {
            return (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/15 border border-rose-500/30 text-rose-400 text-xs font-semibold">
                    <TrendingUp size={14} /> Needs Attention
                </span>
            );
        }
        if (t === 'stable') {
            return (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-500/15 border border-sky-500/30 text-sky-400 text-xs font-semibold">
                    <Minus size={14} /> Stable
                </span>
            );
        }
        return (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-800 text-slate-400 text-xs">
                Take 2+ screenings to track trend
            </span>
        );
    };

    const assessments = data?.assessments || [];
    const maslowDomains = data?.latestMaslow?.domain_scores || null;
    const sentimentTrend = data?.sentimentTrend || [];

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-950">
            <nav className="border-b border-slate-800 bg-slate-950/80 backdrop-blur-xl sticky top-0 z-40">
                <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <button onClick={() => navigate('/student')} className="text-slate-400 hover:text-white">
                            <ChevronLeft size={20} />
                        </button>
                        <Brain className="w-6 h-6 text-indigo-400" />
                        <span className="text-lg font-bold text-white">Mental Health Progress</span>
                    </div>
                    {!loading && trendBadge()}
                </div>
            </nav>

            <main className="max-w-5xl mx-auto px-6 py-8 space-y-6">
                {loading ? (
                    <div className="flex justify-center py-20">
                        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
                    </div>
                ) : (
                    <>
                        {/* Summary KPIs */}
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                            <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-4">
                                <Activity size={16} className="text-indigo-400 mb-2" />
                                <p className="text-2xl font-bold text-white">{assessments.length}</p>
                                <p className="text-xs text-slate-400">Assessments Completed</p>
                            </div>
                            <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-4">
                                <Calendar size={16} className="text-emerald-400 mb-2" />
                                <p className="text-2xl font-bold text-white">{data?.bookingsSummary?.total || 0}</p>
                                <p className="text-xs text-slate-400">Counselling Bookings</p>
                            </div>
                            <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-4">
                                <MessageCircle size={16} className="text-sky-400 mb-2" />
                                <p className="text-2xl font-bold text-white">{sentimentTrend.length}</p>
                                <p className="text-xs text-slate-400">Analyzed Chat Sessions</p>
                            </div>
                            <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-4">
                                <AlertTriangle size={16} className="text-amber-400 mb-2" />
                                <p className="text-2xl font-bold text-white">{data?.referralsSummary?.total || 0}</p>
                                <p className="text-xs text-slate-400">Support Referrals</p>
                            </div>
                        </div>

                        {/* Assessment Trajectory Chart */}
                        <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-6 space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <div>
                                    <h2 className="text-lg font-semibold text-white">Score Trajectory</h2>
                                    <p className="text-xs text-slate-400">Lower PHQ-9 / GAD-7 scores indicate improvement; higher Maslow scores indicate stronger fulfillment.</p>
                                </div>
                                <div className="flex gap-1 bg-slate-800 p-1 rounded-xl">
                                    {['PHQ-9', 'GAD-7', 'MASLOW'].map((t) => (
                                        <button
                                            key={t}
                                            onClick={() => setChartTool(t)}
                                            className={`px-3 py-1 rounded-lg text-xs font-medium transition-all ${
                                                chartTool === t ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                                            }`}
                                        >
                                            {t}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <ScoreLineChart items={assessments} tool={chartTool} />
                        </div>

                        {/* Maslow Needs Profile */}
                        <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-6 space-y-4">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <Layers size={18} className="text-emerald-400" />
                                    <h2 className="text-lg font-semibold text-white">Adapted Maslow's Hierarchy Profile</h2>
                                </div>
                                {!maslowDomains && (
                                    <button
                                        onClick={() => navigate('/student/assessment')}
                                        className="text-xs text-emerald-400 hover:underline"
                                    >
                                        Take Maslow Assessment →
                                    </button>
                                )}
                            </div>

                            {!maslowDomains ? (
                                <p className="text-sm text-slate-500">Complete the Adapted Maslow's Hierarchy of Needs assessment to visualize your 5-tier well-being profile.</p>
                            ) : (
                                <div className="space-y-3">
                                    {Object.entries(MASLOW_LABELS).map(([key, label]) => {
                                        const pct = Number(maslowDomains[key] ?? 0);
                                        const barColor = pct >= 70 ? 'bg-emerald-500' : pct >= 45 ? 'bg-amber-500' : 'bg-rose-500';
                                        return (
                                            <div key={key}>
                                                <div className="flex justify-between text-xs mb-1">
                                                    <span className="text-slate-300">{label}</span>
                                                    <span className="text-white font-semibold">{pct}%</span>
                                                </div>
                                                <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                                                    <div className={`h-full rounded-full ${barColor}`} style={{ width: `${Math.min(pct, 100)}%` }} />
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        {/* Chat Sentiment Trend */}
                        <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-6 space-y-3">
                            <h2 className="text-lg font-semibold text-white">AI Chat Sentiment Progression</h2>
                            {sentimentTrend.length === 0 ? (
                                <p className="text-sm text-slate-500">Chat with MANAS AI to track emotional sentiment over your sessions.</p>
                            ) : (
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                    {sentimentTrend.map((pt) => {
                                        const color =
                                            pt.avg_sentiment >= 0.15
                                                ? 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20'
                                                : pt.avg_sentiment <= -0.15
                                                    ? 'text-rose-400 bg-rose-500/10 border-rose-500/20'
                                                    : 'text-amber-400 bg-amber-500/10 border-amber-500/20';
                                        return (
                                            <div key={pt.session_id} className={`rounded-xl border p-3 ${color}`}>
                                                <div className="flex justify-between items-center text-xs">
                                                    <span className="capitalize font-medium">{pt.session_type} session</span>
                                                    <span>{new Date(pt.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span>
                                                </div>
                                                <p className="text-lg font-bold mt-1">
                                                    {pt.avg_sentiment >= 0 ? `+${pt.avg_sentiment}` : pt.avg_sentiment}
                                                </p>
                                                <p className="text-[11px] opacity-80">{pt.message_count} analyzed messages</p>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        {/* Recent Assessments with AI Feedback */}
                        <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-6 space-y-3">
                            <h2 className="text-lg font-semibold text-white">Recent Assessment Insights</h2>
                            {assessments.length === 0 ? (
                                <p className="text-sm text-slate-500">No assessments yet.</p>
                            ) : (
                                <div className="space-y-3">
                                    {[...assessments].reverse().slice(0, 6).map((a) => (
                                        <div key={a.id} className="bg-slate-800/40 border border-slate-700/50 rounded-xl p-4 space-y-1.5">
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <span className="text-sm font-semibold text-white">
                                                    {a.tool_used} — Score {a.total_score} ({a.severity_level.replace('_', ' ')})
                                                </span>
                                                <span className="text-xs text-slate-400">
                                                    {new Date(a.taken_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                                                </span>
                                            </div>
                                            {a.ml_risk_level && (
                                                <p className="text-xs text-indigo-300">
                                                    AI Risk Estimate: <strong className="capitalize">{a.ml_risk_level}</strong>
                                                    {a.ml_risk_score != null ? ` (${a.ml_risk_score}/100)` : ''}
                                                </p>
                                            )}
                                            {a.feedback && <p className="text-xs text-slate-300 leading-relaxed">{a.feedback}</p>}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </>
                )}
            </main>
        </div>
    );
}
