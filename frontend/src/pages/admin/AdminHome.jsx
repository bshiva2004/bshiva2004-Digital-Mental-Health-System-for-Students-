import { useAuth } from '../../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { Brain, BarChart3, Users, Shield, UserPlus, AlertTriangle, LogOut, BookOpen, ClipboardList, Activity } from 'lucide-react';
import NotificationBell from '../../components/NotificationBell';

export default function AdminHome() {
    const { user, logout } = useAuth();
    const navigate = useNavigate();

    const features = [
        { icon: BarChart3, label: 'Analytics', desc: 'Institution-wide mental health overview', path: '/admin/analytics', color: 'from-rose-500 to-pink-500' },
        { icon: Users, label: 'Manage Students', desc: 'View, search & monitor students', path: '/admin/students', color: 'from-indigo-500 to-violet-500' },
        { icon: UserPlus, label: 'Promote Peers', desc: 'Assign peer role to students', path: '/admin/peers', color: 'from-emerald-500 to-teal-500' },
        { icon: Shield, label: 'Manage Counsellors', desc: 'View & manage counsellor accounts', path: '/admin/counsellors', color: 'from-amber-500 to-orange-500' },
        { icon: AlertTriangle, label: 'Escalations', desc: 'Monitor, assign & resolve escalation cases', path: '/admin/escalations', color: 'from-red-500 to-rose-500' },
        { icon: BookOpen, label: 'Manage Resources', desc: 'Curate self-help resources & RAG PDFs', path: '/admin/resources', color: 'from-sky-500 to-blue-500' },
        { icon: ClipboardList, label: 'Manage Questionnaires', desc: 'Configure PHQ-9, GAD-7, Maslow & custom tools', path: '/admin/questionnaires', color: 'from-purple-500 to-fuchsia-500' },
        { icon: Activity, label: 'System Monitor', desc: 'Monitor DBs, ChromaDB & AI Chatbot health', path: '/admin/system', color: 'from-teal-500 to-cyan-500' },
    ];

    const handleLogout = async () => {
        await logout();
        navigate('/login');
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-950 via-rose-950/20 to-slate-950">
            <nav className="border-b border-slate-800 bg-slate-950/80 backdrop-blur-xl sticky top-0 z-50">
                <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <Brain className="w-7 h-7 text-rose-400" />
                        <span className="text-xl font-bold text-white">MANAS</span>
                        <span className="text-xs bg-rose-500/20 text-rose-400 px-2 py-0.5 rounded-full font-medium">Admin</span>
                    </div>
                    <div className="flex items-center gap-4">
                        <NotificationBell accent="rose" />
                        <span className="text-slate-400 text-sm">{user?.name}</span>
                        <button onClick={handleLogout} className="text-slate-500 hover:text-rose-400 transition-colors">
                            <LogOut size={18} />
                        </button>
                    </div>
                </div>
            </nav>

            <main className="max-w-6xl mx-auto px-6 py-10">
                <div className="mb-10">
                    <h1 className="text-3xl font-bold text-white mb-2">Admin Dashboard ⚙️</h1>
                    <p className="text-slate-400">Manage your institution's mental health platform.</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {features.map((f) => (
                        <button
                            key={f.label}
                            onClick={() => navigate(f.path)}
                            className="group bg-slate-900/60 border border-slate-800 rounded-2xl p-6 text-left hover:border-slate-700 transition-all duration-300"
                        >
                            <div className={`inline-flex items-center justify-center w-12 h-12 bg-gradient-to-br ${f.color} rounded-xl mb-4 group-hover:scale-110 transition-transform`}>
                                <f.icon className="w-6 h-6 text-white" />
                            </div>
                            <h3 className="text-lg font-semibold text-white mb-1">{f.label}</h3>
                            <p className="text-sm text-slate-400">{f.desc}</p>
                        </button>
                    ))}
                </div>
            </main>
        </div>
    );
}
