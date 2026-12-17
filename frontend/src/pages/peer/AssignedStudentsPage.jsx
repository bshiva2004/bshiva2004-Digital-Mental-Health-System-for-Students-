import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { getAssignedStudents } from '../../services/peerService';
import toast from 'react-hot-toast';
import {
    ChevronLeft, Brain, Users, Loader2, User, Activity,
    Mail, Calendar, AlertTriangle, CheckCircle, Clock
} from 'lucide-react';

const PHQ_SEVERITY_CONFIG = {
    'Minimal': { color: 'text-emerald-400', bg: 'bg-emerald-500/10', border: 'border-emerald-500/20', dot: 'bg-emerald-500' },
    'Mild': { color: 'text-amber-400', bg: 'bg-amber-500/10', border: 'border-amber-500/20', dot: 'bg-amber-400' },
    'Moderate': { color: 'text-orange-400', bg: 'bg-orange-500/10', border: 'border-orange-500/20', dot: 'bg-orange-400' },
    'Moderately Severe': { color: 'text-rose-400', bg: 'bg-rose-500/10', border: 'border-rose-500/20', dot: 'bg-rose-400' },
    'Severe': { color: 'text-red-400', bg: 'bg-red-500/10', border: 'border-red-500/20', dot: 'bg-red-500' },
};

const DEFAULT_SEVERITY = { color: 'text-slate-400', bg: 'bg-slate-700/30', border: 'border-slate-700', dot: 'bg-slate-500' };

function getSeverityConfig(severity) {
    return PHQ_SEVERITY_CONFIG[severity] || DEFAULT_SEVERITY;
}

function formatDate(dateStr) {
    if (!dateStr) return '—';
    return new Date(dateStr).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
}

export default function AssignedStudentsPage() {
    const navigate = useNavigate();
    const { user } = useAuth();

    const [students, setStudents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedStudent, setSelectedStudent] = useState(null);
    const [search, setSearch] = useState('');

    useEffect(() => {
        loadStudents();
    }, []);

    const loadStudents = async () => {
        setLoading(true);
        try {
            const res = await getAssignedStudents();
            setStudents(res.data?.data || []);
        } catch {
            toast.error('Failed to load assigned students');
        } finally {
            setLoading(false);
        }
    };

    const filtered = students.filter(s =>
        s.name?.toLowerCase().includes(search.toLowerCase()) ||
        s.email?.toLowerCase().includes(search.toLowerCase())
    );

    return (
        <div className="h-screen flex flex-col bg-slate-950">
            {/* Nav */}
            <nav className="border-b border-slate-800 bg-slate-950/80 backdrop-blur-xl shrink-0">
                <div className="max-w-7xl mx-auto px-6 py-3 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <button onClick={() => navigate('/peer')} className="text-slate-400 hover:text-white p-1 transition-colors">
                            <ChevronLeft size={20} />
                        </button>
                        <Brain className="w-6 h-6 text-emerald-400" />
                        <span className="text-lg font-bold text-white">Assigned Students</span>
                        <span className="text-xs bg-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded-full font-medium">Peer</span>
                    </div>
                    <span className="text-slate-400 text-sm">Hi, {user?.name?.split(' ')[0]}</span>
                </div>
            </nav>

            <main className="flex-1 overflow-hidden flex max-w-7xl mx-auto w-full">

                {/* ─── Left: Student List ─── */}
                <div className="w-1/3 min-w-[280px] max-w-[360px] border-r border-slate-800 bg-slate-900/50 flex flex-col">
                    <div className="p-4 border-b border-slate-800">
                        <div className="flex items-center justify-between mb-3">
                            <h2 className="text-white font-semibold flex items-center gap-2">
                                <Users size={18} className="text-emerald-400" />
                                Students
                            </h2>
                            {!loading && (
                                <span className="text-xs text-slate-500 bg-slate-800 px-2 py-0.5 rounded-full">
                                    {students.length} assigned
                                </span>
                            )}
                        </div>
                        <input
                            type="text"
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                            placeholder="Search by name or email..."
                            className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        />
                    </div>

                    <div className="flex-1 overflow-y-auto p-2 space-y-1">
                        {loading ? (
                            <div className="flex justify-center p-8">
                                <Loader2 className="w-6 h-6 text-emerald-500 animate-spin" />
                            </div>
                        ) : filtered.length === 0 ? (
                            <div className="text-center p-8 text-slate-500 text-sm">
                                <Users className="w-10 h-10 mx-auto mb-3 opacity-30" />
                                {search ? 'No students match your search.' : 'No students assigned yet.'}
                            </div>
                        ) : (
                            filtered.map(s => {
                                const isSelected = selectedStudent?._id === s._id;
                                const sev = getSeverityConfig(s.latest_phq_severity);

                                return (
                                    <button
                                        key={s._id}
                                        onClick={() => setSelectedStudent(s)}
                                        className={`w-full flex flex-col p-3 rounded-xl text-left transition-colors border ${isSelected
                                                ? 'bg-emerald-500/10 border-emerald-500/30'
                                                : 'bg-transparent border-transparent hover:bg-slate-800/50'
                                            }`}
                                    >
                                        <div className="flex items-center justify-between mb-1.5">
                                            <span className="font-medium text-white truncate pr-2 flex items-center gap-2">
                                                <User size={13} className="text-emerald-400 shrink-0" />
                                                {s.name}
                                            </span>
                                            {s.latest_phq_severity && (
                                                <span className={`flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-full border ${sev.bg} ${sev.color} ${sev.border} shrink-0`}>
                                                    <span className={`w-1.5 h-1.5 rounded-full ${sev.dot}`} />
                                                    {s.latest_phq_severity}
                                                </span>
                                            )}
                                        </div>
                                        <div className="flex items-center justify-between">
                                            <span className="text-xs text-slate-500 truncate">{s.email}</span>
                                            {s.latest_phq_score != null && (
                                                <span className="text-[10px] text-slate-500 shrink-0 ml-2">
                                                    PHQ: {s.latest_phq_score}
                                                </span>
                                            )}
                                        </div>
                                    </button>
                                );
                            })
                        )}
                    </div>
                </div>

                {/* ─── Right: Student Detail ─── */}
                <div className="flex-1 flex flex-col bg-slate-950/50 overflow-y-auto">
                    {!selectedStudent ? (
                        <div className="flex-1 flex flex-col items-center justify-center text-slate-600 gap-3">
                            <Users className="w-16 h-16 opacity-20" />
                            <p className="text-sm">Select a student to view details</p>
                        </div>
                    ) : (
                        <StudentDetail student={selectedStudent} navigate={navigate} />
                    )}
                </div>
            </main>
        </div>
    );
}

function StudentDetail({ student, navigate }) {
    const sev = getSeverityConfig(student.latest_phq_severity);

    return (
        <div className="p-8 max-w-2xl w-full">
            {/* Header */}
            <div className="flex items-start gap-5 mb-8">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-500 flex items-center justify-center shrink-0">
                    <span className="text-2xl font-bold text-white">
                        {student.name?.charAt(0)?.toUpperCase()}
                    </span>
                </div>
                <div className="flex-1 min-w-0">
                    <h2 className="text-2xl font-bold text-white mb-1">{student.name}</h2>
                    <div className="flex items-center gap-2 text-slate-400 text-sm">
                        <Mail size={13} />
                        <span className="truncate">{student.email}</span>
                    </div>
                </div>
            </div>

            {/* Stats Row */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
                {/* PHQ Score */}
                <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5">
                    <div className="flex items-center gap-2 text-slate-400 text-xs mb-2">
                        <Activity size={13} /> PHQ-9 Score
                    </div>
                    {student.latest_phq_score != null ? (
                        <p className="text-3xl font-bold text-white">
                            {student.latest_phq_score}
                            <span className="text-sm font-normal text-slate-500 ml-1">/ 27</span>
                        </p>
                    ) : (
                        <p className="text-slate-500 text-sm">Not taken</p>
                    )}
                </div>

                {/* Severity */}
                <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5">
                    <div className="flex items-center gap-2 text-slate-400 text-xs mb-2">
                        <AlertTriangle size={13} /> Severity
                    </div>
                    {student.latest_phq_severity ? (
                        <span className={`inline-flex items-center gap-1.5 text-sm font-semibold px-3 py-1 rounded-full border ${sev.bg} ${sev.color} ${sev.border}`}>
                            <span className={`w-2 h-2 rounded-full ${sev.dot}`} />
                            {student.latest_phq_severity}
                        </span>
                    ) : (
                        <p className="text-slate-500 text-sm">—</p>
                    )}
                </div>

                {/* Status */}
                <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5">
                    <div className="flex items-center gap-2 text-slate-400 text-xs mb-2">
                        <CheckCircle size={13} /> Account Status
                    </div>
                    <span className={`inline-flex items-center gap-1.5 text-sm font-semibold px-3 py-1 rounded-full border ${student.is_active
                            ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                            : 'bg-slate-700/30 text-slate-400 border-slate-700'
                        }`}>
                        <span className={`w-2 h-2 rounded-full ${student.is_active ? 'bg-emerald-500' : 'bg-slate-500'}`} />
                        {student.is_active ? 'Active' : 'Inactive'}
                    </span>
                </div>
            </div>

            {/* Info Card */}
            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 mb-6 space-y-4">
                <h3 className="text-white font-semibold text-sm uppercase tracking-widest text-slate-400 mb-1">Details</h3>

                <InfoRow icon={<Calendar size={14} />} label="Joined" value={formatDate(student.createdAt)} />
                <InfoRow icon={<Clock size={14} />} label="Last PHQ Assessment" value={formatDate(student.latest_phq_date)} />
                {student.department && (
                    <InfoRow icon={<User size={14} />} label="Department" value={student.department} />
                )}
                {student.year && (
                    <InfoRow icon={<User size={14} />} label="Year" value={`Year ${student.year}`} />
                )}
            </div>

            {/* Action */}
            <button
                onClick={() => navigate('/peer/sessions')}
                className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-semibold py-3 rounded-xl transition-colors text-sm flex items-center justify-center gap-2"
            >
                <Users size={16} />
                View Chat Sessions
            </button>
        </div>
    );
}

function InfoRow({ icon, label, value }) {
    return (
        <div className="flex items-center justify-between py-2 border-b border-slate-800/60 last:border-0">
            <div className="flex items-center gap-2 text-slate-400 text-sm">
                {icon}
                {label}
            </div>
            <span className="text-white text-sm font-medium">{value}</span>
        </div>
    );
}