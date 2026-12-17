import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
    getAssessmentTools,
    submitAssessment,
    getLatestAssessment,
    getAssessmentHistory,
} from '../../services/assessmentService';
import {
    TOOLS as FALLBACK_TOOLS,
    RESPONSE_OPTIONS,
    MASLOW_OPTIONS,
    MASLOW_TIER_LABELS,
    SEVERITY_CONFIG,
} from '../../data/assessmentQuestions';
import toast from 'react-hot-toast';
import {
    Brain, ArrowLeft, ArrowRight, CheckCircle2, RotateCcw,
    ChevronLeft, Clock, AlertTriangle, History, Sparkles, Layers, Cpu, BookOpen
} from 'lucide-react';

const OPTION_COLORS = [
    'bg-emerald-500/20 text-emerald-400 border-emerald-500/40',
    'bg-amber-500/20 text-amber-400 border-amber-500/40',
    'bg-orange-500/20 text-orange-400 border-orange-500/40',
    'bg-rose-500/20 text-rose-400 border-rose-500/40',
    'bg-indigo-500/20 text-indigo-400 border-indigo-500/40',
];

const RISK_BADGE = {
    low: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    moderate: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    high: 'bg-orange-500/15 text-orange-400 border-orange-500/30',
    critical: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
};

export default function AssessmentPage() {
    const { setUser } = useAuth();
    const navigate = useNavigate();

    const [view, setView] = useState('select');     // select | quiz | result | history
    const [toolsMap, setToolsMap] = useState(FALLBACK_TOOLS);
    const [tool, setTool] = useState(null);
    const [currentQ, setCurrentQ] = useState(0);
    const [answers, setAnswers] = useState([]);
    const [studentConcern, setStudentConcern] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [result, setResult] = useState(null);

    const [latest, setLatest] = useState(null);
    const [history, setHistory] = useState([]);
    const [historyLoading, setHistoryLoading] = useState(false);

    useEffect(() => {
        loadTools();
        loadLatest();
    }, []);

    const loadTools = async () => {
        try {
            const res = await getAssessmentTools();
            const list = res.data?.data || [];
            if (list.length > 0) {
                const mapped = {};
                list.forEach((item) => {
                    const isMaslow = item.code === 'MASLOW' || item.is_maslow;
                    const opts = (item.options || []).map((o, idx) => ({
                        value: o.value,
                        label: o.label,
                        color: isMaslow
                            ? (MASLOW_OPTIONS[idx]?.color || OPTION_COLORS[idx % OPTION_COLORS.length])
                            : (RESPONSE_OPTIONS[idx]?.color || OPTION_COLORS[idx % OPTION_COLORS.length]),
                    }));
                    mapped[item.code] = {
                        name: item.title || item.code,
                        fullName: item.full_name,
                        description: item.description,
                        preamble: item.preamble,
                        icon: item.icon || '🧠',
                        maxScore: item.max_score || 27,
                        questions: (item.questions || []).map((q) => (typeof q === 'string' ? q : q.text)),
                        options: opts.length > 0 ? opts : (isMaslow ? MASLOW_OPTIONS : RESPONSE_OPTIONS),
                    };
                });
                setToolsMap(mapped);
            }
        } catch {
            // keep FALLBACK_TOOLS
        }
    };

    const loadLatest = async () => {
        try {
            const res = await getLatestAssessment();
            setLatest(res.data?.data || null);
        } catch {
            setLatest(null);
        }
    };

    const loadHistory = async () => {
        setHistoryLoading(true);
        try {
            const res = await getAssessmentHistory(50, 0);
            setHistory(res.data?.data?.assessments || []);
        } catch {
            toast.error('Failed to load history');
        } finally {
            setHistoryLoading(false);
        }
    };

    const startQuiz = (toolKey) => {
        const selected = toolsMap[toolKey];
        if (!selected) return;
        setTool(toolKey);
        setCurrentQ(0);
        setAnswers(new Array(selected.questions.length).fill(null));
        setStudentConcern('');
        setResult(null);
        setView('quiz');
    };

    const selectAnswer = (value) => {
        const newAnswers = [...answers];
        newAnswers[currentQ] = value;
        setAnswers(newAnswers);

        if (currentQ < toolsMap[tool].questions.length - 1) {
            setTimeout(() => setCurrentQ((q) => q + 1), 300);
        }
    };

    const handleSubmit = async () => {
        if (answers.includes(null)) {
            toast.error('Please answer all questions');
            return;
        }
        setIsSubmitting(true);
        try {
            const res = await submitAssessment({
                tool_used: tool,
                responses: answers,
                triggered_by: 'self',
                student_concern: studentConcern.trim() || undefined,
            });
            const data = res.data?.data;
            setResult(data);
            setView('result');

            if ((tool === 'PHQ-9' || tool === 'GAD-7') && data?.scoring) {
                setUser((prev) => ({
                    ...prev,
                    latest_phq_score: data.scoring.total,
                    latest_phq_severity: data.scoring.severity,
                }));
            }

            toast.success('Assessment analyzed & submitted!');
        } catch (err) {
            toast.error(err.response?.data?.message || 'Submission failed');
        } finally {
            setIsSubmitting(false);
        }
    };

    const toolData = tool ? toolsMap[tool] : null;
    const totalQuestions = toolData ? toolData.questions.length : 0;
    const answeredCount = answers.filter((a) => a !== null).length;
    const progressPct = totalQuestions ? (answeredCount / totalQuestions) * 100 : 0;
    const currentOptions = toolData?.options || RESPONSE_OPTIONS;

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-950">
            <nav className="border-b border-slate-800 bg-slate-950/80 backdrop-blur-xl sticky top-0 z-50">
                <div className="max-w-4xl mx-auto px-6 py-4 flex items-center gap-4">
                    <button onClick={() => navigate('/student')} className="text-slate-400 hover:text-white transition-colors">
                        <ChevronLeft size={20} />
                    </button>
                    <Brain className="w-6 h-6 text-indigo-400" />
                    <span className="text-lg font-bold text-white">Psychological & Clinical Assessment</span>
                </div>
            </nav>

            <main className="max-w-4xl mx-auto px-6 py-8">

                {/* ═══ TOOL SELECTION ═══ */}
                {view === 'select' && (
                    <div className="space-y-8">
                        <div>
                            <h1 className="text-2xl font-bold text-white mb-2">Mental Health & Needs Assessment</h1>
                            <p className="text-slate-400">
                                Complete clinical screenings (PHQ-9, GAD-7) or the Adapted Maslow's Hierarchy of Needs assessment for AI-guided personalized feedback.
                            </p>
                        </div>

                        {latest && (
                            <div className={`${SEVERITY_CONFIG[latest.severity_level]?.bg || 'bg-slate-800'} ${SEVERITY_CONFIG[latest.severity_level]?.border || 'border-slate-700'} border rounded-2xl p-5`}>
                                <div className="flex items-center justify-between gap-4">
                                    <div>
                                        <p className="text-sm text-slate-400">Latest: {latest.tool_used}</p>
                                        <p className={`text-2xl font-bold ${SEVERITY_CONFIG[latest.severity_level]?.color || 'text-white'}`}>
                                            {SEVERITY_CONFIG[latest.severity_level]?.emoji} Score: {latest.total_score} — {SEVERITY_CONFIG[latest.severity_level]?.label}
                                        </p>
                                        <p className="text-xs text-slate-500 mt-1">
                                            Taken {new Date(latest.taken_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                                        </p>
                                    </div>
                                    {latest.flagged_for_escalation && (
                                        <AlertTriangle className="w-8 h-8 text-rose-400 shrink-0" />
                                    )}
                                </div>
                            </div>
                        )}

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                            {Object.entries(toolsMap).map(([key, t]) => (
                                <button
                                    key={key}
                                    onClick={() => startQuiz(key)}
                                    className="group bg-slate-900/60 border border-slate-800 rounded-2xl p-6 text-left hover:border-indigo-500/40 transition-all duration-300 hover:shadow-xl flex flex-col"
                                >
                                    <div className="text-3xl mb-3">{t.icon}</div>
                                    <h3 className="text-lg font-bold text-white">{t.name}</h3>
                                    <p className="text-xs text-slate-500 mb-2">{t.fullName}</p>
                                    <p className="text-sm text-slate-400 flex-1">{t.description}</p>
                                    <p className="text-xs text-indigo-400 mt-4">{t.questions.length} questions · AI Analyzed</p>
                                </button>
                            ))}
                        </div>

                        <button
                            onClick={() => { loadHistory(); setView('history'); }}
                            className="flex items-center gap-2 text-slate-400 hover:text-indigo-400 transition-colors text-sm"
                        >
                            <History size={16} />
                            View assessment history
                        </button>
                    </div>
                )}

                {/* ═══ FLASHCARD QUIZ ═══ */}
                {view === 'quiz' && toolData && (
                    <div className="space-y-6">
                        <div className="space-y-2">
                            <div className="flex items-center justify-between text-sm">
                                <button onClick={() => { setView('select'); setTool(null); }}
                                    className="text-slate-400 hover:text-white flex items-center gap-1">
                                    <ArrowLeft size={14} /> Back
                                </button>
                                <span className="text-slate-500">{toolData.name} · Question {currentQ + 1} of {totalQuestions}</span>
                            </div>
                            <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                                <div
                                    className="h-full bg-gradient-to-r from-indigo-500 to-violet-500 rounded-full transition-all duration-500 ease-out"
                                    style={{ width: `${progressPct}%` }}
                                />
                            </div>
                        </div>

                        <p className="text-sm text-slate-400 italic">{toolData.preamble}</p>

                        <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-8 min-h-[300px] flex flex-col">
                            <div className="inline-flex items-center gap-2 text-xs text-indigo-400 bg-indigo-500/10 px-3 py-1 rounded-full w-fit mb-4">
                                Q{currentQ + 1}
                                {tool === 'PHQ-9' && currentQ === 8 && (
                                    <span className="text-rose-400 font-medium">⚠ Self-harm question</span>
                                )}
                            </div>

                            <h2 className="text-xl font-semibold text-white mb-8 leading-relaxed">
                                {toolData.questions[currentQ]}
                            </h2>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-auto">
                                {currentOptions.map((opt) => (
                                    <button
                                        key={opt.value}
                                        onClick={() => selectAnswer(opt.value)}
                                        className={`p-4 rounded-xl border-2 text-left transition-all duration-200 ${
                                            answers[currentQ] === opt.value
                                                ? `${opt.color} scale-[1.02] shadow-lg`
                                                : 'border-slate-700 bg-slate-800/50 text-slate-300 hover:border-slate-600 hover:bg-slate-800'
                                        }`}
                                    >
                                        <div className="flex items-center gap-3">
                                            <span className="text-lg font-bold opacity-50">{opt.value}</span>
                                            <span className="font-medium">{opt.label}</span>
                                        </div>
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Optional written concern for NLP sentiment analysis on last question */}
                        {currentQ === totalQuestions - 1 && (
                            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5 space-y-2">
                                <label className="block text-sm font-medium text-slate-200">
                                    Optional: Share any current academic stress or personal concerns
                                </label>
                                <p className="text-xs text-slate-500">
                                    Analyzed confidentially with NLP sentiment & risk estimation to tailor your feedback.
                                </p>
                                <textarea
                                    rows={3}
                                    value={studentConcern}
                                    onChange={(e) => setStudentConcern(e.target.value)}
                                    placeholder="E.g., Upcoming semester exams are making it hard to sleep and focus..."
                                    className="w-full px-3.5 py-2.5 bg-slate-800/60 border border-slate-700 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                />
                            </div>
                        )}

                        <div className="flex items-center justify-between">
                            <button
                                onClick={() => setCurrentQ(Math.max(0, currentQ - 1))}
                                disabled={currentQ === 0}
                                className="flex items-center gap-2 px-4 py-2 text-slate-400 hover:text-white disabled:opacity-30 transition-colors"
                            >
                                <ArrowLeft size={16} /> Previous
                            </button>

                            <div className="flex gap-1.5 flex-wrap justify-center">
                                {toolData.questions.map((_, i) => (
                                    <button
                                        key={i}
                                        onClick={() => setCurrentQ(i)}
                                        className={`w-2.5 h-2.5 rounded-full transition-all ${
                                            i === currentQ
                                                ? 'bg-indigo-500 scale-125'
                                                : answers[i] !== null
                                                    ? 'bg-indigo-500/40'
                                                    : 'bg-slate-700'
                                        }`}
                                    />
                                ))}
                            </div>

                            {currentQ < totalQuestions - 1 ? (
                                <button
                                    onClick={() => setCurrentQ(currentQ + 1)}
                                    className="flex items-center gap-2 px-4 py-2 text-slate-400 hover:text-white transition-colors"
                                >
                                    Next <ArrowRight size={16} />
                                </button>
                            ) : (
                                <button
                                    onClick={handleSubmit}
                                    disabled={answers.includes(null) || isSubmitting}
                                    className="flex items-center gap-2 px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white font-semibold rounded-xl transition-all"
                                >
                                    {isSubmitting ? (
                                        <div className="animate-spin w-4 h-4 border-2 border-white border-t-transparent rounded-full" />
                                    ) : (
                                        <>
                                            <CheckCircle2 size={16} /> Submit
                                        </>
                                    )}
                                </button>
                            )}
                        </div>
                    </div>
                )}

                {/* ═══ RESULT ═══ */}
                {view === 'result' && result && (
                    <div className="space-y-6">
                        <div className="text-center">
                            <Sparkles className="w-10 h-10 text-indigo-400 mx-auto mb-3" />
                            <h1 className="text-2xl font-bold text-white">Assessment Complete</h1>
                            <p className="text-slate-400 mt-1">{tool} results</p>
                        </div>

                        {(() => {
                            const sev = SEVERITY_CONFIG[result.scoring.severity] || SEVERITY_CONFIG.minimal;
                            const maxScore = result.scoring.maxScore || toolData?.maxScore || 27;
                            return (
                                <div className={`${sev.bg} ${sev.border} border-2 rounded-2xl p-8 text-center`}>
                                    <p className="text-5xl mb-2">{sev.emoji}</p>
                                    <p className={`text-4xl font-bold ${sev.color}`}>
                                        {result.scoring.total}{tool === 'MASLOW' ? '%' : ''}
                                    </p>
                                    <p className="text-sm text-slate-400 mt-1">
                                        {tool === 'MASLOW' ? 'Overall Need Fulfillment' : `out of ${maxScore}`}
                                    </p>
                                    <p className={`text-xl font-semibold mt-3 ${sev.color}`}>
                                        {tool === 'MASLOW' ? `Unmet Need Level: ${sev.label}` : sev.label}
                                    </p>

                                    <div className="mt-6 h-3 bg-slate-800 rounded-full overflow-hidden max-w-xs mx-auto">
                                        <div
                                            className="h-full bg-gradient-to-r from-emerald-500 via-amber-500 to-rose-500 rounded-full transition-all duration-1000"
                                            style={{ width: `${(result.scoring.total / maxScore) * 100}%` }}
                                        />
                                    </div>
                                </div>
                            );
                        })()}

                        {/* AI/ML Risk & Personalized Feedback */}
                        {result.mlAnalysis && (
                            <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-6 space-y-4">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <h2 className="text-base font-semibold text-white flex items-center gap-2">
                                        <Cpu size={18} className="text-indigo-400" /> AI/ML Analysis & Personalized Feedback
                                    </h2>
                                    <span className={`text-xs px-3 py-1 rounded-full border font-semibold uppercase ${RISK_BADGE[result.mlAnalysis.ml_risk_level] || RISK_BADGE.low}`}>
                                        Risk: {result.mlAnalysis.ml_risk_level} ({result.mlAnalysis.ml_risk_score}/100)
                                    </span>
                                </div>

                                <p className="text-sm text-slate-300 leading-relaxed">{result.mlAnalysis.feedback}</p>

                                {result.mlAnalysis.recommendations?.length > 0 && (
                                    <div className="space-y-2 pt-2 border-t border-slate-800">
                                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Personalized Coping Strategies</p>
                                        <ul className="space-y-1.5">
                                            {result.mlAnalysis.recommendations.map((rec, i) => (
                                                <li key={i} className="text-xs text-slate-300 flex items-start gap-2">
                                                    <span className="text-emerald-400 mt-0.5">•</span>
                                                    <span>{rec}</span>
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Maslow 5-Tier Breakdown */}
                        {result.scoring.domainScores && (
                            <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-6 space-y-4">
                                <h2 className="text-base font-semibold text-white flex items-center gap-2">
                                    <Layers size={18} className="text-emerald-400" /> Maslow's Hierarchy Tier Breakdown
                                </h2>
                                <div className="space-y-3">
                                    {Object.entries(result.scoring.domainScores).map(([key, pct]) => {
                                        const barColor = pct >= 70 ? 'bg-emerald-500' : pct >= 45 ? 'bg-amber-500' : 'bg-rose-500';
                                        return (
                                            <div key={key}>
                                                <div className="flex justify-between text-xs mb-1">
                                                    <span className="text-slate-300">{MASLOW_TIER_LABELS[key] || key}</span>
                                                    <span className="text-white font-semibold">{pct}%</span>
                                                </div>
                                                <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                                                    <div className={`h-full rounded-full ${barColor}`} style={{ width: `${pct}%` }} />
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        {/* Escalation Alert */}
                        {result.scoring.needsEscalation && (
                            <div className="bg-rose-500/10 border border-rose-500/30 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                <div className="flex items-start gap-4">
                                    <AlertTriangle className="w-6 h-6 text-rose-400 shrink-0 mt-0.5" />
                                    <div>
                                        <p className="text-rose-400 font-semibold">Counselling Referral Created</p>
                                        <p className="text-sm text-slate-400 mt-1">
                                            We've notified your institution's counselling team. Immediate helpline: iCALL <span className="text-white font-medium">9152987821</span>.
                                        </p>
                                    </div>
                                </div>
                                <button
                                    onClick={() => navigate('/student/referrals')}
                                    className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold rounded-xl shrink-0"
                                >
                                    View Referral
                                </button>
                            </div>
                        )}

                        {/* Recommended Resources */}
                        {result.recommendedResources?.length > 0 && (
                            <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-6 space-y-3">
                                <h2 className="text-base font-semibold text-white flex items-center gap-2">
                                    <BookOpen size={18} className="text-amber-400" /> Recommended Self-Help Resources
                                </h2>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                    {result.recommendedResources.map((r) => (
                                        <a
                                            key={r._id}
                                            href={r.url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="bg-slate-800/60 border border-slate-700/60 hover:border-indigo-500/40 rounded-xl p-3.5 block transition-all"
                                        >
                                            <span className="text-[10px] uppercase font-bold text-indigo-400">{r.type}</span>
                                            <p className="text-sm font-medium text-white line-clamp-2 mt-1">{r.title}</p>
                                        </a>
                                    ))}
                                </div>
                            </div>
                        )}

                        <div className="flex flex-wrap gap-3 justify-center">
                            <button onClick={() => setView('select')}
                                className="flex items-center gap-2 px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-white rounded-xl transition-colors">
                                <RotateCcw size={16} /> Take Another
                            </button>
                            <button onClick={() => navigate('/student/progress')}
                                className="flex items-center gap-2 px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-white rounded-xl transition-colors">
                                View Progress
                            </button>
                            <button onClick={() => navigate('/student')}
                                className="flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl transition-colors">
                                Back to Home
                            </button>
                        </div>
                    </div>
                )}

                {/* ═══ HISTORY ═══ */}
                {view === 'history' && (
                    <div className="space-y-6">
                        <div className="flex items-center justify-between">
                            <h1 className="text-2xl font-bold text-white">Assessment History</h1>
                            <button onClick={() => setView('select')}
                                className="text-sm text-slate-400 hover:text-white flex items-center gap-1">
                                <ArrowLeft size={14} /> Back
                            </button>
                        </div>

                        {historyLoading ? (
                            <div className="flex justify-center py-16">
                                <div className="animate-spin w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full" />
                            </div>
                        ) : history.length === 0 ? (
                            <div className="text-center py-16">
                                <Clock className="w-12 h-12 text-slate-600 mx-auto mb-4" />
                                <p className="text-slate-400">No assessments taken yet</p>
                                <button onClick={() => setView('select')}
                                    className="mt-4 px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-sm">
                                    Take your first assessment
                                </button>
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {history.map((item) => {
                                    const sev = SEVERITY_CONFIG[item.severity_level] || SEVERITY_CONFIG.minimal;
                                    return (
                                        <div key={item.id}
                                            className="bg-slate-900/60 border border-slate-800 rounded-xl p-4 flex items-center gap-4 hover:border-slate-700 transition-all">
                                            <div className={`w-12 h-12 rounded-xl ${sev.bg} flex items-center justify-center text-lg shrink-0`}>
                                                {sev.emoji}
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-center gap-2 flex-wrap">
                                                    <span className="text-white font-medium">{item.tool_used}</span>
                                                    <span className={`text-xs px-2 py-0.5 rounded-full ${sev.bg} ${sev.color}`}>{sev.label}</span>
                                                    {item.ml_risk_level && (
                                                        <span className={`text-[10px] px-2 py-0.5 rounded-full border uppercase ${RISK_BADGE[item.ml_risk_level] || RISK_BADGE.low}`}>
                                                            AI: {item.ml_risk_level}
                                                        </span>
                                                    )}
                                                    {item.flagged_for_escalation && (
                                                        <AlertTriangle className="w-4 h-4 text-rose-400" />
                                                    )}
                                                </div>
                                                <p className="text-sm text-slate-500 mt-0.5">
                                                    Score: <span className="text-white">{item.total_score}</span> · {item.triggered_by} ·{' '}
                                                    {new Date(item.taken_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                                                </p>
                                                {item.feedback && (
                                                    <p className="text-xs text-slate-400 mt-1 line-clamp-2">{item.feedback}</p>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                )}
            </main>
        </div>
    );
}
