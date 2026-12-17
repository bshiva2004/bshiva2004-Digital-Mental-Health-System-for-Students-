import { useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { Brain, MessageCircle, ClipboardList, BookOpen, Phone, LogOut, Activity, TrendingUp, AlertCircle, User } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import i18n from '../../i18n';
import NotificationBell from '../../components/NotificationBell';

export default function StudentHome() {
    const { user, logout, language } = useAuth();
    const navigate = useNavigate();
    const { t } = useTranslation();

    useEffect(() => {
        if (language) i18n.changeLanguage(language);
    }, [language]);

    const features = [
        { icon: MessageCircle, label: t('feature_chat_label'), desc: t('feature_chat_desc'), path: '/student/chat', color: 'from-indigo-500 to-violet-500' },
        { icon: ClipboardList, label: t('feature_assessment_label'), desc: t('feature_assessment_desc'), path: '/student/assessment', color: 'from-emerald-500 to-teal-500' },
        { icon: BookOpen, label: t('feature_resources_label'), desc: t('feature_resources_desc'), path: '/student/resources', color: 'from-amber-500 to-orange-500' },
        { icon: Phone, label: t('feature_book_label'), desc: t('feature_book_desc'), path: '/student/bookings', color: 'from-rose-500 to-pink-500' },
        { icon: TrendingUp, label: 'Progress Tracking', desc: 'View assessment trends, Maslow profile & sentiment', path: '/student/progress', color: 'from-sky-500 to-cyan-500' },
        { icon: AlertCircle, label: 'Counselling Referrals', desc: 'View support referrals & recommended sessions', path: '/student/referrals', color: 'from-fuchsia-500 to-purple-500' },
    ];

    const handleLogout = async () => {
        await logout();
        navigate('/login');
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-950">
            {/* Navbar */}

            <nav className="border-b border-slate-800 bg-slate-950/80 backdrop-blur-xl sticky top-0 z-50">
                <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <Brain className="w-7 h-7 text-indigo-400" />
                        <span className="text-xl font-bold text-white">{t('nav_title')}</span>
                    </div>
                    <div className="flex items-center gap-4">
                        <NotificationBell accent="indigo" />
                        <button
                            onClick={() => navigate('/student/profile')}
                            className="flex items-center gap-1.5 text-slate-400 hover:text-white text-sm px-2.5 py-1.5 rounded-lg hover:bg-slate-800/60 transition-colors"
                            title="My Profile"
                        >
                            <User size={16} />
                            <span>{t('hi_user', { name: user?.name?.split(' ')[0] })}</span>
                        </button>
                        <button onClick={handleLogout} className="text-slate-500 hover:text-rose-400 transition-colors">
                            <LogOut size={18} />
                        </button>
                    </div>
                </div>
            </nav>

            <main className="max-w-6xl mx-auto px-6 py-10">
                {/* Welcome */}
                <div className="mb-10">
                    <h1 className="text-3xl font-bold text-white mb-2">
                        {t('welcome', { name: user?.name?.split(' ')[0] })}
                    </h1>
                    <p className="text-slate-400">{t('subtitle')}</p>
                </div>

                {/* PHQ Status Card */}
                {user?.latest_phq_score != null && (
                    <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 mb-8 flex items-center gap-4">
                        <Activity className="w-10 h-10 text-indigo-400" />
                        <div>
                            <p className="text-sm text-slate-400">{t('phq_label')}</p>
                            <p className="text-2xl font-bold text-white">
                                {user.latest_phq_score}{' '}
                                <span className="text-sm font-normal text-slate-500">
                                    — {user.latest_phq_severity || 'N/A'}
                                </span>
                            </p>
                        </div>
                    </div>
                )}

                {/* Feature Cards */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {features.map((f) => (
                        <button
                            key={f.label}
                            onClick={() => navigate(f.path)}
                            className="group bg-slate-900/60 border border-slate-800 rounded-2xl p-6 text-left hover:border-slate-700 transition-all duration-300 hover:shadow-xl hover:shadow-indigo-500/5"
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