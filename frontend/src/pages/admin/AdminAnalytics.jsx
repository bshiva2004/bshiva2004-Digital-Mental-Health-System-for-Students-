import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Brain, ArrowLeft, TrendingUp, TrendingDown, Users, AlertTriangle, Calendar, Activity, BarChart3, RefreshCw } from 'lucide-react';
import { getAdminDashboard, getAdminWeeklyAnalytics, getAdminTrends } from '../../services/adminService';

// ── Tiny reusable bar ──────────────────────────────────────────────────────
function Bar({ pct, color }) {
    return (
        <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
            <div
                className={`h-full rounded-full transition-all duration-700 ${color}`}
                style={{ width: `${Math.min(pct, 100)}%` }}
            />
        </div>
    );
}

function StatCard({ icon: Icon, label, value, sub, color, trend }) {
    return (
        <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5 hover:border-slate-700 transition-all">
            <div className="flex items-start justify-between mb-3">
                <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${color} flex items-center justify-center`}>
                    <Icon className="w-5 h-5 text-white" />
                </div>
                {trend !== undefined && (
                    <span className={`text-xs font-medium flex items-center gap-1 ${trend >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                        {trend >= 0 ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                        {Math.abs(trend)}%
                    </span>
                )}
            </div>
            <p className="text-2xl font-bold text-white mb-0.5">{value ?? '—'}</p>
            <p className="text-sm font-medium text-slate-300">{label}</p>
            {sub && <p className="text-xs text-slate-500 mt-0.5">{sub}</p>}
        </div>
    );
}

const SEVERITY_META = [
    { key: 'minimal', label: 'Minimal', color: 'bg-emerald-500', text: 'text-emerald-400' },
    { key: 'mild', label: 'Mild', color: 'bg-yellow-500', text: 'text-yellow-400' },
    { key: 'moderate', label: 'Moderate', color: 'bg-amber-500', text: 'text-amber-400' },
    { key: 'moderately_severe', label: 'Mod. Severe', color: 'bg-orange-500', text: 'text-orange-400' },
    { key: 'severe', label: 'Severe', color: 'bg-red-500', text: 'text-red-400' },
];

export default function AdminAnalytics() {
    const navigate = useNavigate();
    const [stats, setStats] = useState(null);
    const [weekly, setWeekly] = useState([]);
    const [trends, setTrends] = useState([]);
    const [loading, setLoading] = useState(true);
    const [weeks, setWeeks] = useState(12);

    const fetchAll = async () => {
        setLoading(true);
        try {
            // Fetch sequentially to prevent concurrent request blockages / 401 token refresh race conditions
            const s = await getAdminDashboard();
            const w = await getAdminWeeklyAnalytics(weeks);
            const t = await getAdminTrends(30);
            console.log("getAdminDashboard: ", s);
            console.log("getAdminWeeklyAnalytics: ", w);
            console.log("getAdminTrends: ", t);

            const raw = s.data.data;

            // normalize structure
            const normalized = {
                total_students: raw.users?.students || 0,
                total_assessments: raw.assessments?.total || 0,
                flagged_assessments: raw.assessments?.flagged || 0,
                open_escalations: raw.escalations?.open || 0,
                total_escalations: raw.escalations?.total || 0,
                total_bookings: (raw.bookings?.upcoming || 0) + (raw.bookings?.completed || 0),

                // convert array → object
                severity_breakdown: (raw.severityBreakdown || []).reduce((acc, cur) => {
                    acc[cur._id] = Number(cur.count);
                    return acc;
                }, {}),

                // rename
                recent_escalations: raw.recentEscalations || []
            };

            setStats(normalized);
            setWeekly(w.data.data || []);
            setTrends(t.data.data || []);
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchAll(); }, [weeks]);

    const severityBreakdown = stats?.severity_breakdown || {};
    const totalSeverity = Object.values(severityBreakdown).reduce((a, b) => a + (b || 0), 0);

    // Compute max weekly count for bar chart scaling
    const maxWeekly = Math.max(...weekly.map(w => w.assessment_count || 0), 1);

    const groupedTrends = trends.reduce((acc, item) => {
        const date = item.date.split('T')[0];

        if (!acc[date]) {
            acc[date] = { date };
        }

        acc[date][item.severity_level] = Number(item.count);
        return acc;
    }, {});

    const trendRows = Object.values(groupedTrends);

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-950 via-rose-950/20 to-slate-950">
            {/* Nav */}
            <nav className="border-b border-slate-800 bg-slate-950/80 backdrop-blur-xl sticky top-0 z-50">
                <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <button onClick={() => navigate('/admin')} className="text-slate-400 hover:text-white transition-colors">
                            <ArrowLeft size={18} />
                        </button>
                        <Brain className="w-7 h-7 text-rose-400" />
                        <span className="text-xl font-bold text-white">MANAS</span>
                        <span className="text-xs bg-rose-500/20 text-rose-400 px-2 py-0.5 rounded-full font-medium">Analytics</span>
                    </div>
                    <button onClick={fetchAll} className="flex items-center gap-2 text-slate-400 hover:text-white transition-colors text-sm">
                        <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
                        Refresh
                    </button>
                </div>
            </nav>

            <main className="max-w-6xl mx-auto px-6 py-10 space-y-8">
                <div>
                    <h1 className="text-3xl font-bold text-white mb-1">Analytics Overview 📊</h1>
                    <p className="text-slate-400">Institution-wide mental health metrics and trends.</p>
                </div>

                {loading && (
                    <div className="flex items-center justify-center py-24">
                        <div className="w-8 h-8 border-2 border-rose-500 border-t-transparent rounded-full animate-spin" />
                    </div>
                )}

                {!loading && stats && (
                    <>
                        {/* Stat Cards */}
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                            <StatCard icon={Users} label="Total Students" value={stats.total_students} color="from-indigo-500 to-violet-500" />
                            <StatCard icon={BarChart3} label="Total Assessments" value={stats.total_assessments} color="from-rose-500 to-pink-500" />
                            <StatCard icon={AlertTriangle} label="Open Escalations" value={stats.open_escalations} color="from-red-500 to-rose-500" />
                            <StatCard icon={Calendar} label="Total Bookings" value={stats.total_bookings} color="from-amber-500 to-orange-500" />
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                            {/* Severity Breakdown */}
                            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6">
                                <h2 className="text-lg font-semibold text-white mb-5 flex items-center gap-2">
                                    <Activity size={18} className="text-rose-400" /> Severity Breakdown
                                </h2>
                                <div className="space-y-4">
                                    {SEVERITY_META.map(({ key, label, color, text }) => {
                                        const count = severityBreakdown[key] || 0;
                                        const pct = totalSeverity ? Math.round((count / totalSeverity) * 100) : 0;
                                        return (
                                            <div key={key}>
                                                <div className="flex justify-between text-sm mb-1">
                                                    <span className={`font-medium ${text}`}>{label}</span>
                                                    <span className="text-slate-400">{count} <span className="text-slate-600">({pct}%)</span></span>
                                                </div>
                                                <Bar pct={pct} color={color} />
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Recent Escalations */}
                            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6">
                                <h2 className="text-lg font-semibold text-white mb-5 flex items-center gap-2">
                                    <AlertTriangle size={18} className="text-red-400" /> Recent Escalations
                                </h2>

                                {(stats.recent_escalations || []).length === 0 ? (
                                    <p className="text-slate-500 text-sm">No recent escalations.</p>
                                ) : (
                                    <div className="space-y-3">
                                        {(stats.recent_escalations || []).slice(0, 5).map((esc, i) => {

                                            const timeAgo = (date) => {
                                                const diff = Math.floor((Date.now() - new Date(date)) / 60000);
                                                if (diff < 60) return `${diff} min ago`;
                                                if (diff < 1440) return `${Math.floor(diff / 60)} hr ago`;
                                                return `${Math.floor(diff / 1440)} days ago`;
                                            };

                                            const sourceLabel =
                                                esc.trigger_source === 'phq_auto' ? 'PHQ Assessment' :
                                                    esc.trigger_source === 'chatbot' ? 'Chatbot Alert' :
                                                        esc.trigger_source === 'manual' ? 'Manual Flag' :
                                                            'System';

                                            return (
                                                <div key={i} className="flex items-center justify-between bg-slate-800/50 rounded-xl px-4 py-3">

                                                    {/* LEFT CONTENT */}
                                                    <div className="flex flex-col">
                                                        {/* Title */}
                                                        <p className="text-sm font-medium text-white">
                                                            {sourceLabel}
                                                        </p>

                                                        {/* Metadata line */}
                                                        <p className="text-xs text-slate-400">
                                                            {esc.phq_assessment_id ? 'PHQ linked' : 'No PHQ'} • {timeAgo(esc.escalated_at)}
                                                        </p>
                                                    </div>

                                                    {/* RIGHT BADGES */}
                                                    <div className="flex items-center gap-2">

                                                        {/* Status */}
                                                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${esc.status === 'open'
                                                            ? 'bg-red-500/20 text-red-400'
                                                            : 'bg-emerald-500/20 text-emerald-400'
                                                            }`}>
                                                            {esc.status}
                                                        </span>

                                                        {/* Severity */}
                                                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${esc.severity_level >= 4 ? 'bg-red-500/20 text-red-400' :
                                                            esc.severity_level >= 3 ? 'bg-amber-500/20 text-amber-400' :
                                                                'bg-yellow-500/20 text-yellow-400'
                                                            }`}>
                                                            Lvl {esc.severity_level}
                                                        </span>

                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Weekly Chart */}
                        <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6">
                            <div className="flex items-center justify-between mb-6">
                                <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                                    <TrendingUp size={18} className="text-indigo-400" /> Weekly Assessments
                                </h2>
                                <select
                                    value={weeks}
                                    onChange={e => setWeeks(Number(e.target.value))}
                                    className="bg-slate-800 border border-slate-700 text-slate-300 text-sm rounded-lg px-3 py-1.5 focus:outline-none focus:border-rose-500"
                                >
                                    <option value={4}>Last 4 weeks</option>
                                    <option value={8}>Last 8 weeks</option>
                                    <option value={12}>Last 12 weeks</option>
                                </select>
                            </div>
                            {weekly.length === 0 ? (
                                <p className="text-slate-500 text-sm">No weekly data available.</p>
                            ) : (
                                <div className="flex items-end gap-2 h-40 overflow-x-auto pb-2">
                                    {weekly.map((w, i) => {
                                        const h = Math.round(((Number(w.assessment_count) || 0) / maxWeekly) * 100);
                                        return (
                                            <div key={i} className="flex flex-col items-center gap-1 min-w-[48px]">
                                                <span className="text-xs text-slate-500">{Number(w.assessment_count) || 0}</span>
                                                <div
                                                    className="w-full rounded-t-md bg-gradient-to-t from-rose-600 to-rose-400 transition-all duration-500"
                                                    style={{ height: `${Math.max(h, 4)}%`, minHeight: '4px' }}
                                                />
                                                <span className="text-[10px] text-slate-600 whitespace-nowrap">
                                                    {w.week_label || `W${i + 1}`}
                                                </span>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        {/* Severity Trends */}
                        <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6">
                            <h2 className="text-lg font-semibold text-white mb-5 flex items-center gap-2">
                                <Activity size={18} className="text-amber-400" /> 30-Day Severity Trends
                            </h2>
                            {trends.length === 0 ? (
                                <p className="text-slate-500 text-sm">No trend data available.</p>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-sm">
                                        <thead>
                                            <tr className="text-slate-500 border-b border-slate-800">
                                                <th className="text-left pb-3 font-medium">Date</th>
                                                {SEVERITY_META.map(s => (
                                                    <th key={s.key} className={`text-right pb-3 font-medium ${s.text}`}>{s.label}</th>
                                                ))}
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-800/50">
                                            {trendRows.slice(0, 10).map((row, i) => (
                                                <tr key={i} className="text-slate-400">
                                                    <td className="py-2.5">{row.date || row.day || '—'}</td>
                                                    {SEVERITY_META.map(s => (
                                                        <td key={s.key} className="text-right py-2.5">{row[s.key] || 0}</td>
                                                    ))}
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    </>
                )}
            </main>
        </div>
    );
}
