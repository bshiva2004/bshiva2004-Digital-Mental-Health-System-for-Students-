import { useAuth } from '../../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { Brain, Users, MessageCircle, AlertTriangle, LogOut } from 'lucide-react';
export default function PeerHome() {
    const { user, logout } = useAuth();
    const navigate = useNavigate();

    const features = [
        { icon: MessageCircle, label: 'My Peer Sessions', desc: 'Active chats with assigned students', path: '/peer/sessions', color: 'from-emerald-500 to-teal-500' },
        { icon: Users, label: 'Assigned Students', desc: 'View students under your care', path: '/peer/students', color: 'from-indigo-500 to-violet-500' },
        { icon: AlertTriangle, label: 'Flagged Messages', desc: 'Review flagged conversations', path: '/peer/flagged', color: 'from-amber-500 to-orange-500' },
    ];

    const handleLogout = async () => {
        await logout();
        navigate('/login');
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-950 via-emerald-950 to-slate-950">
            <nav className="border-b border-slate-800 bg-slate-950/80 backdrop-blur-xl sticky top-0 z-50">
                <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <Brain className="w-7 h-7 text-emerald-400" />
                        <span className="text-xl font-bold text-white">MANAS</span>
                        <span className="text-xs bg-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded-full font-medium">Peer</span>
                    </div>
                    <div className="flex items-center gap-4">
                        <span className="text-slate-400 text-sm">Hi, {user?.name?.split(' ')[0]}</span>
                        <button onClick={handleLogout} className="text-slate-500 hover:text-rose-400 transition-colors">
                            <LogOut size={18} />
                        </button>
                    </div>
                </div>
            </nav>

            <main className="max-w-6xl mx-auto px-6 py-10">
                <div className="mb-10">
                    <h1 className="text-3xl font-bold text-white mb-2">Peer Dashboard 🤝</h1>
                    <p className="text-slate-400">Support your fellow students. Your sessions & assignments are here.</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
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
