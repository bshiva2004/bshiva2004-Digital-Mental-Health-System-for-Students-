import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Brain, ArrowLeft, ClipboardList, Plus, Trash2, Power, X, Loader2
} from 'lucide-react';
import toast from 'react-hot-toast';
import {
    getAdminQuestionnaires,
    createQuestionnaireAdmin,
    updateQuestionnaireAdmin,
    deleteQuestionnaireAdmin,
} from '../../services/adminService';

export default function AdminQuestionnaires() {
    const navigate = useNavigate();
    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(true);

    // Create modal
    const [modalOpen, setModalOpen] = useState(false);
    const [code, setCode] = useState('');
    const [title, setTitle] = useState('');
    const [fullName, setFullName] = useState('');
    const [description, setDescription] = useState('');
    const [preamble, setPreamble] = useState('Over the last 2 weeks, how often have you experienced the following?');
    const [questionsText, setQuestionsText] = useState('');
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        loadQuestionnaires();
    }, []);

    const loadQuestionnaires = async () => {
        setLoading(true);
        try {
            const res = await getAdminQuestionnaires();
            setItems(res.data?.data || []);
        } catch {
            toast.error('Failed to load questionnaires');
        } finally {
            setLoading(false);
        }
    };

    const handleToggleActive = async (q) => {
        try {
            await updateQuestionnaireAdmin(q._id, { is_active: !q.is_active });
            toast.success(`${q.code} ${!q.is_active ? 'enabled' : 'disabled'}`);
            loadQuestionnaires();
        } catch {
            toast.error('Failed to update status');
        }
    };

    const handleDelete = async (q) => {
        if (!window.confirm(`Delete questionnaire ${q.code}?`)) return;
        try {
            await deleteQuestionnaireAdmin(q._id);
            toast.success('Questionnaire deleted');
            loadQuestionnaires();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Delete failed');
        }
    };

    const handleCreate = async (e) => {
        e.preventDefault();
        const questions = questionsText
            .split('\n')
            .map((line) => line.trim())
            .filter(Boolean)
            .map((text) => ({ text, domain: 'general' }));

        if (questions.length === 0) {
            toast.error('Enter at least one question (one per line)');
            return;
        }

        setSaving(true);
        try {
            await createQuestionnaireAdmin({
                code: code.trim().toUpperCase(),
                title: title.trim(),
                full_name: fullName.trim(),
                description: description.trim(),
                preamble: preamble.trim(),
                questions,
            });
            toast.success('Questionnaire created');
            setModalOpen(false);
            setCode('');
            setTitle('');
            setFullName('');
            setDescription('');
            setQuestionsText('');
            loadQuestionnaires();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to create questionnaire');
        } finally {
            setSaving(false);
        }
    };

    const inputClass =
        'w-full px-3.5 py-2.5 bg-slate-800/70 border border-slate-700 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-rose-500';

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-950 via-rose-950/20 to-slate-950">
            <nav className="border-b border-slate-800 bg-slate-950/80 backdrop-blur-xl sticky top-0 z-40">
                <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <button onClick={() => navigate('/admin')} className="text-slate-400 hover:text-white">
                            <ArrowLeft size={18} />
                        </button>
                        <Brain className="w-6 h-6 text-rose-400" />
                        <span className="text-lg font-bold text-white">Manage Questionnaires</span>
                    </div>
                    <button
                        onClick={() => setModalOpen(true)}
                        className="flex items-center gap-1.5 px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-sm font-semibold"
                    >
                        <Plus size={16} /> New Questionnaire
                    </button>
                </div>
            </nav>

            <main className="max-w-5xl mx-auto px-6 py-8 space-y-6">
                <div>
                    <h1 className="text-2xl font-bold text-white flex items-center gap-2">
                        <ClipboardList size={22} className="text-rose-400" /> Psychological & Screening Tools
                    </h1>
                    <p className="text-sm text-slate-400 mt-1">
                        Activate/deactivate clinical tools (PHQ-9, GAD-7, Maslow's Hierarchy) or publish custom student questionnaires.
                    </p>
                </div>

                {loading ? (
                    <div className="flex justify-center py-20">
                        <Loader2 className="w-8 h-8 text-rose-500 animate-spin" />
                    </div>
                ) : (
                    <div className="space-y-4">
                        {items.map((q) => (
                            <div key={q._id} className="bg-slate-900/70 border border-slate-800 rounded-2xl p-5 space-y-3">
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div className="flex items-start gap-3">
                                        <span className="text-2xl">{q.icon || '🧠'}</span>
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <h3 className="text-white font-bold">{q.title}</h3>
                                                <span className="text-xs px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">{q.code}</span>
                                                {q.is_system && (
                                                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
                                                        Built-in
                                                    </span>
                                                )}
                                                <span className={`text-[10px] px-2 py-0.5 rounded-full ${q.is_active ? 'bg-emerald-500/15 text-emerald-400' : 'bg-slate-700 text-slate-400'}`}>
                                                    {q.is_active ? 'Active' : 'Disabled'}
                                                </span>
                                            </div>
                                            <p className="text-xs text-slate-400 mt-0.5">{q.full_name}</p>
                                            {q.description && <p className="text-xs text-slate-500 mt-1">{q.description}</p>}
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-2">
                                        <button
                                            onClick={() => handleToggleActive(q)}
                                            className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs text-slate-200"
                                        >
                                            <Power size={13} /> {q.is_active ? 'Disable' : 'Enable'}
                                        </button>
                                        {!q.is_system && (
                                            <button
                                                onClick={() => handleDelete(q)}
                                                className="p-2 rounded-xl bg-slate-800 hover:text-rose-400 text-slate-400"
                                            >
                                                <Trash2 size={14} />
                                            </button>
                                        )}
                                    </div>
                                </div>

                                <div className="text-xs text-slate-400 pt-2 border-t border-slate-800">
                                    {q.questions?.length || 0} questions · Max score {q.max_score}
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {modalOpen && (
                    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => setModalOpen(false)}>
                        <form
                            onSubmit={handleCreate}
                            onClick={(e) => e.stopPropagation()}
                            className="bg-slate-900 border border-slate-700 rounded-2xl p-6 w-full max-w-lg space-y-4 max-h-[90vh] overflow-y-auto"
                        >
                            <div className="flex items-center justify-between">
                                <h3 className="text-lg font-semibold text-white">Create Questionnaire</h3>
                                <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-white"><X size={18} /></button>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs text-slate-400 mb-1">Code *</label>
                                    <input required value={code} onChange={(e) => setCode(e.target.value)} placeholder="EXAM-STRESS" className={inputClass} />
                                </div>
                                <div>
                                    <label className="block text-xs text-slate-400 mb-1">Short Title *</label>
                                    <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Exam Stress Check" className={inputClass} />
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs text-slate-400 mb-1">Full Name *</label>
                                <input required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Academic & Exam Stress Inventory" className={inputClass} />
                            </div>

                            <div>
                                <label className="block text-xs text-slate-400 mb-1">Description</label>
                                <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Evaluates pre-exam stress & sleep habits" className={inputClass} />
                            </div>

                            <div>
                                <label className="block text-xs text-slate-400 mb-1">Preamble</label>
                                <input value={preamble} onChange={(e) => setPreamble(e.target.value)} className={inputClass} />
                            </div>

                            <div>
                                <label className="block text-xs text-slate-400 mb-1">Questions (one per line, scored 0–3) *</label>
                                <textarea
                                    required
                                    rows={6}
                                    value={questionsText}
                                    onChange={(e) => setQuestionsText(e.target.value)}
                                    placeholder={'Feeling overwhelmed by upcoming coursework\nStruggling to sleep before tests\nFeeling confident in exam preparation'}
                                    className={inputClass}
                                />
                            </div>

                            <div className="flex justify-end gap-2 pt-2">
                                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm text-slate-400 hover:text-white">Cancel</button>
                                <button type="submit" disabled={saving} className="px-5 py-2 bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white rounded-xl text-sm font-semibold">
                                    {saving ? 'Creating...' : 'Create'}
                                </button>
                            </div>
                        </form>
                    </div>
                )}
            </main>
        </div>
    );
}
