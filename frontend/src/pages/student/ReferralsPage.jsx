import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Brain, ChevronLeft, PhoneCall, AlertTriangle, CheckCircle2, Clock, User, Calendar, Loader2
} from 'lucide-react';
import toast from 'react-hot-toast';
import { getMyReferrals } from '../../services/studentService';

const STATUS_BADGE = {
    open: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
    in_progress: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    resolved: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    false_alarm: 'bg-slate-700 text-slate-400 border-slate-600',
};

export default function ReferralsPage() {
    const navigate = useNavigate();
    const [referrals, setReferrals] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        (async () => {
            try {
                const res = await getMyReferrals();
                setReferrals(res.data?.data || []);
            } catch {
                toast.error('Failed to load counselling referrals');
            } finally {
                setLoading(false);
            }
        })();
    }, []);

    const handleBookReferral = (ref) => {
        const params = new URLSearchParams({ escalationId: ref.id });
        if (ref.assigned_counsellor_id) {
            params.set('counsellorId', ref.assigned_counsellor_id);
        }
        navigate(`/student/bookings?${params.toString()}`);
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-950">
            <nav className="border-b border-slate-800 bg-slate-950/80 backdrop-blur-xl sticky top-0 z-40">
                <div className="max-w-4xl mx-auto px-6 py-4 flex items-center gap-3">
                    <button onClick={() => navigate('/student')} className="text-slate-400 hover:text-white">
                        <ChevronLeft size={20} />
                    </button>
                    <Brain className="w-6 h-6 text-indigo-400" />
                    <span className="text-lg font-bold text-white">Counselling Referrals</span>
                </div>
            </nav>

            <main className="max-w-4xl mx-auto px-6 py-8 space-y-6">
                <div className="bg-indigo-500/10 border border-indigo-500/20 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <h1 className="text-xl font-bold text-white">Support & Counselling Referrals</h1>
                        <p className="text-xs text-slate-400 mt-1">
                            When an assessment or AI conversation detects elevated stress or risk, a confidential referral is created here so you can connect with a college counsellor.
                        </p>
                    </div>
                    <div className="text-xs text-slate-300 bg-slate-900/70 border border-slate-800 rounded-xl px-4 py-2.5 shrink-0">
                        <p className="font-semibold text-rose-400 flex items-center gap-1.5">
                            <PhoneCall size={13} /> 24/7 Helplines
                        </p>
                        <p className="mt-1">iCALL: <strong>9152987821</strong></p>
                        <p>Vandrevala: <strong>1860-2662-345</strong></p>
                    </div>
                </div>

                {loading ? (
                    <div className="flex justify-center py-20">
                        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
                    </div>
                ) : referrals.length === 0 ? (
                    <div className="text-center py-20 bg-slate-900/60 border border-slate-800 rounded-2xl">
                        <CheckCircle2 className="w-12 h-12 text-emerald-500/70 mx-auto mb-3" />
                        <p className="text-white font-medium">No active counselling referrals</p>
                        <p className="text-xs text-slate-400 mt-1">You can still book a voluntary counselling session anytime.</p>
                        <button
                            onClick={() => navigate('/student/bookings')}
                            className="mt-4 px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-sm font-medium"
                        >
                            Browse Counsellor Slots
                        </button>
                    </div>
                ) : (
                    <div className="space-y-4">
                        {referrals.map((ref) => {
                            const isResolved = ref.status === 'resolved' || ref.status === 'false_alarm';
                            return (
                                <div key={ref.id} className="bg-slate-900/70 border border-slate-800 rounded-2xl p-5 space-y-3">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div className="flex items-center gap-2">
                                            <AlertTriangle size={16} className={ref.severity_level >= 4 ? 'text-rose-400' : 'text-amber-400'} />
                                            <span className="text-white font-semibold text-sm capitalize">
                                                {ref.trigger_source?.replace('_', ' ')} Referral · Level {ref.severity_level}/5
                                            </span>
                                        </div>
                                        <span className={`text-xs px-3 py-1 rounded-full border capitalize ${STATUS_BADGE[ref.status] || STATUS_BADGE.open}`}>
                                            {ref.status?.replace('_', ' ')}
                                        </span>
                                    </div>

                                    <div className="flex flex-wrap gap-4 text-xs text-slate-400">
                                        <span className="flex items-center gap-1.5">
                                            <Clock size={12} />
                                            {new Date(ref.escalated_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                                        </span>
                                        {ref.assigned_counsellor_name ? (
                                            <span className="flex items-center gap-1.5 text-emerald-300">
                                                <User size={12} /> Assigned Counsellor: {ref.assigned_counsellor_name}
                                            </span>
                                        ) : (
                                            <span className="text-amber-300">Pending counsellor assignment</span>
                                        )}
                                    </div>

                                    {ref.resolution_notes && (
                                        <div className="bg-slate-800/50 rounded-xl p-3 text-xs text-slate-300">
                                            <strong className="text-slate-400">Counsellor Note: </strong>
                                            {ref.resolution_notes}
                                        </div>
                                    )}

                                    {!isResolved && (
                                        <div className="pt-2 border-t border-slate-800 flex justify-end">
                                            <button
                                                onClick={() => handleBookReferral(ref)}
                                                className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold"
                                            >
                                                <Calendar size={14} /> Book Referred Session
                                            </button>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}
            </main>
        </div>
    );
}
