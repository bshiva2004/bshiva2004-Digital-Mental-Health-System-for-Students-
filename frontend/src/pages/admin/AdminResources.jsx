import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Brain, ArrowLeft, BookOpen, Plus, Edit3, Trash2, Upload, X, Loader2, ExternalLink
} from 'lucide-react';
import toast from 'react-hot-toast';
import { getAllResources } from '../../services/resourceService';
import {
    createResourceAdmin,
    updateResourceAdmin,
    deleteResourceAdmin,
    uploadRagKnowledgePdf,
    getRagStatus,
} from '../../services/adminService';

const EMPTY_FORM = {
    title: '',
    description: '',
    type: 'article',
    language: 'en',
    url: '',
    tags: '',
    duration_mins: '',
    min_phq_score: 0,
    max_phq_score: 27,
    target_severity: 'minimal, mild, moderate',
};

export default function AdminResources() {
    const navigate = useNavigate();
    const [resources, setResources] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');

    // Resource modal
    const [modalOpen, setModalOpen] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [form, setForm] = useState(EMPTY_FORM);
    const [saving, setSaving] = useState(false);

    // RAG PDF ingestion
    const [ragChunks, setRagChunks] = useState(0);
    const [pdfFile, setPdfFile] = useState(null);
    const [sourceName, setSourceName] = useState('');
    const [resetKb, setResetKb] = useState(false);
    const [uploadingPdf, setUploadingPdf] = useState(false);

    useEffect(() => {
        loadResources();
        loadRag();
    }, []);

    const loadResources = async () => {
        setLoading(true);
        try {
            const res = await getAllResources({ limit: 100 });
            setResources(res.data?.data?.resources || []);
        } catch {
            toast.error('Failed to load resources');
        } finally {
            setLoading(false);
        }
    };

    const loadRag = async () => {
        try {
            const res = await getRagStatus();
            setRagChunks(res.data?.data?.doc_count ?? 0);
        } catch { /* ignore */ }
    };

    const openCreate = () => {
        setEditingId(null);
        setForm(EMPTY_FORM);
        setModalOpen(true);
    };

    const openEdit = (r) => {
        setEditingId(r._id);
        setForm({
            title: r.title || '',
            description: r.description || '',
            type: r.type || 'article',
            language: r.language || 'en',
            url: r.url || '',
            tags: (r.tags || []).join(', '),
            duration_mins: r.duration_mins ?? '',
            min_phq_score: r.min_phq_score ?? 0,
            max_phq_score: r.max_phq_score ?? 27,
            target_severity: (r.target_severity || []).join(', '),
        });
        setModalOpen(true);
    };

    const handleSave = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            const payload = {
                title: form.title.trim(),
                description: form.description.trim(),
                type: form.type,
                language: form.language,
                url: form.url.trim(),
                tags: form.tags ? form.tags.split(',').map((s) => s.trim()).filter(Boolean) : [],
                duration_mins: form.duration_mins ? Number(form.duration_mins) : undefined,
                min_phq_score: Number(form.min_phq_score) || 0,
                max_phq_score: Number(form.max_phq_score) || 27,
                target_severity: form.target_severity
                    ? form.target_severity.split(',').map((s) => s.trim()).filter(Boolean)
                    : [],
            };

            if (editingId) {
                await updateResourceAdmin(editingId, payload);
                toast.success('Resource updated');
            } else {
                await createResourceAdmin(payload);
                toast.success('Resource created');
            }
            setModalOpen(false);
            loadResources();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Save failed');
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (id) => {
        if (!window.confirm('Deactivate this resource?')) return;
        try {
            await deleteResourceAdmin(id);
            toast.success('Resource removed');
            loadResources();
        } catch {
            toast.error('Delete failed');
        }
    };

    const handlePdfUpload = async (e) => {
        e.preventDefault();
        if (!pdfFile || !sourceName.trim()) {
            toast.error('Select a PDF file and enter a source name');
            return;
        }
        setUploadingPdf(true);
        try {
            const buffer = await pdfFile.arrayBuffer();
            const bytes = new Uint8Array(buffer);
            let binary = '';
            const chunkSize = 0x8000;
            for (let i = 0; i < bytes.length; i += chunkSize) {
                binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
            }
            const content_base64 = btoa(binary);

            const res = await uploadRagKnowledgePdf({
                filename: pdfFile.name,
                source_name: sourceName.trim(),
                reset: resetKb,
                content_base64,
            });
            toast.success('PDF ingested into ChromaDB!');
            setPdfFile(null);
            setSourceName('');
            if (res.data?.data?.total_chunks !== undefined) {
                setRagChunks(res.data.data.total_chunks);
            } else {
                loadRag();
            }
        } catch (err) {
            toast.error(err.response?.data?.message || 'PDF ingestion failed');
        } finally {
            setUploadingPdf(false);
        }
    };

    const filtered = resources.filter((r) =>
        !search.trim() ||
        r.title?.toLowerCase().includes(search.toLowerCase()) ||
        r.tags?.some((t) => t.toLowerCase().includes(search.toLowerCase()))
    );

    const inputClass =
        'w-full px-3.5 py-2.5 bg-slate-800/70 border border-slate-700 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-rose-500';

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-950 via-rose-950/20 to-slate-950">
            <nav className="border-b border-slate-800 bg-slate-950/80 backdrop-blur-xl sticky top-0 z-40">
                <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <button onClick={() => navigate('/admin')} className="text-slate-400 hover:text-white">
                            <ArrowLeft size={18} />
                        </button>
                        <Brain className="w-6 h-6 text-rose-400" />
                        <span className="text-lg font-bold text-white">Manage Resources & RAG Knowledge</span>
                    </div>
                    <button
                        onClick={openCreate}
                        className="flex items-center gap-1.5 px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-sm font-semibold"
                    >
                        <Plus size={16} /> Add Resource
                    </button>
                </div>
            </nav>

            <main className="max-w-6xl mx-auto px-6 py-8 space-y-8">
                {/* RAG Knowledge Base PDF Upload */}
                <form onSubmit={handlePdfUpload} className="bg-slate-900/70 border border-slate-800 rounded-2xl p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                            <h2 className="text-base font-semibold text-white flex items-center gap-2">
                                <Upload size={17} className="text-indigo-400" /> AI Chatbot RAG Knowledge Base (ChromaDB)
                            </h2>
                            <p className="text-xs text-slate-400 mt-0.5">
                                Upload mental-health guidelines or campus policy PDFs so MANAS AI retrieves them during chat.
                            </p>
                        </div>
                        <span className="text-xs bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 px-3 py-1 rounded-full">
                            {ragChunks} indexed chunks
                        </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                        <div>
                            <label className="block text-xs text-slate-400 mb-1">PDF File *</label>
                            <input
                                type="file"
                                accept=".pdf,application/pdf"
                                onChange={(e) => setPdfFile(e.target.files?.[0] || null)}
                                className="w-full text-xs text-slate-300 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-slate-800 file:text-slate-200 hover:file:bg-slate-700"
                            />
                        </div>
                        <div>
                            <label className="block text-xs text-slate-400 mb-1">Source Label *</label>
                            <input
                                value={sourceName}
                                onChange={(e) => setSourceName(e.target.value)}
                                placeholder="e.g. WHO Student Wellbeing Guide"
                                className={inputClass}
                            />
                        </div>
                        <div className="flex items-center gap-3">
                            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={resetKb}
                                    onChange={(e) => setResetKb(e.target.checked)}
                                    className="rounded border-slate-600 bg-slate-800"
                                />
                                Replace existing KB
                            </label>
                            <button
                                type="submit"
                                disabled={uploadingPdf}
                                className="ml-auto px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-xl text-xs font-semibold"
                            >
                                {uploadingPdf ? 'Ingesting...' : 'Ingest PDF'}
                            </button>
                        </div>
                    </div>
                </form>

                {/* Resource Catalog */}
                <div className="space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <h2 className="text-xl font-bold text-white flex items-center gap-2">
                            <BookOpen size={20} className="text-rose-400" /> Self-Help Resources ({filtered.length})
                        </h2>
                        <input
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search title or tag..."
                            className="sm:w-72 px-4 py-2 bg-slate-900 border border-slate-800 rounded-xl text-sm text-white"
                        />
                    </div>

                    {loading ? (
                        <div className="flex justify-center py-20">
                            <Loader2 className="w-8 h-8 text-rose-500 animate-spin" />
                        </div>
                    ) : filtered.length === 0 ? (
                        <div className="text-center py-16 bg-slate-900/60 border border-slate-800 rounded-2xl text-slate-400 text-sm">
                            No resources found. Click "Add Resource" to publish your first guide or video.
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {filtered.map((r) => (
                                <div key={r._id} className="bg-slate-900/70 border border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-3">
                                    <div>
                                        <div className="flex items-start justify-between gap-2">
                                            <div>
                                                <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-300">
                                                    {r.type} · {r.language}
                                                </span>
                                                <h3 className="text-white font-semibold mt-2">{r.title}</h3>
                                            </div>
                                            <div className="flex gap-1.5">
                                                <button onClick={() => openEdit(r)} className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-amber-400">
                                                    <Edit3 size={14} />
                                                </button>
                                                <button onClick={() => handleDelete(r._id)} className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-rose-400">
                                                    <Trash2 size={14} />
                                                </button>
                                            </div>
                                        </div>
                                        {r.description && <p className="text-xs text-slate-400 mt-1 line-clamp-2">{r.description}</p>}
                                        {r.tags?.length > 0 && (
                                            <div className="flex flex-wrap gap-1 mt-2">
                                                {r.tags.map((t) => (
                                                    <span key={t} className="text-[10px] bg-slate-800 text-slate-400 px-2 py-0.5 rounded-full">#{t}</span>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                    <div className="flex items-center justify-between text-xs text-slate-500 pt-2 border-t border-slate-800">
                                        <span>PHQ {r.min_phq_score}–{r.max_phq_score} · {r.view_count || 0} views</span>
                                        <a href={r.url} target="_blank" rel="noopener noreferrer" className="text-indigo-400 hover:underline flex items-center gap-1">
                                            Open <ExternalLink size={12} />
                                        </a>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {modalOpen && (
                    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => setModalOpen(false)}>
                        <form
                            onSubmit={handleSave}
                            onClick={(e) => e.stopPropagation()}
                            className="bg-slate-900 border border-slate-700 rounded-2xl p-6 w-full max-w-lg space-y-4 max-h-[90vh] overflow-y-auto"
                        >
                            <div className="flex items-center justify-between">
                                <h3 className="text-lg font-semibold text-white">{editingId ? 'Edit Resource' : 'New Resource'}</h3>
                                <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-white"><X size={18} /></button>
                            </div>

                            <div>
                                <label className="block text-xs text-slate-400 mb-1">Title *</label>
                                <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={inputClass} />
                            </div>
                            <div>
                                <label className="block text-xs text-slate-400 mb-1">URL (YouTube / Article / PDF) *</label>
                                <input required value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} className={inputClass} />
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs text-slate-400 mb-1">Type</label>
                                    <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className={inputClass}>
                                        <option value="article">Article</option>
                                        <option value="video">Video</option>
                                        <option value="audio">Audio</option>
                                        <option value="exercise">Exercise</option>
                                        <option value="infographic">Infographic</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs text-slate-400 mb-1">Language</label>
                                    <select value={form.language} onChange={(e) => setForm({ ...form, language: e.target.value })} className={inputClass}>
                                        <option value="en">English</option>
                                        <option value="hi">Hindi</option>
                                        <option value="te">Telugu</option>
                                    </select>
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs text-slate-400 mb-1">Description</label>
                                <textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={inputClass} />
                            </div>
                            <div>
                                <label className="block text-xs text-slate-400 mb-1">Tags (comma-separated)</label>
                                <input value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} placeholder="anxiety, sleep, breathing" className={inputClass} />
                            </div>
                            <div className="grid grid-cols-3 gap-3">
                                <div>
                                    <label className="block text-xs text-slate-400 mb-1">Min PHQ</label>
                                    <input type="number" min="0" max="27" value={form.min_phq_score} onChange={(e) => setForm({ ...form, min_phq_score: e.target.value })} className={inputClass} />
                                </div>
                                <div>
                                    <label className="block text-xs text-slate-400 mb-1">Max PHQ</label>
                                    <input type="number" min="0" max="27" value={form.max_phq_score} onChange={(e) => setForm({ ...form, max_phq_score: e.target.value })} className={inputClass} />
                                </div>
                                <div>
                                    <label className="block text-xs text-slate-400 mb-1">Duration (mins)</label>
                                    <input type="number" min="1" value={form.duration_mins} onChange={(e) => setForm({ ...form, duration_mins: e.target.value })} className={inputClass} />
                                </div>
                            </div>

                            <div className="flex justify-end gap-2 pt-2">
                                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm text-slate-400 hover:text-white">Cancel</button>
                                <button type="submit" disabled={saving} className="px-5 py-2 bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white rounded-xl text-sm font-semibold">
                                    {saving ? 'Saving...' : 'Save Resource'}
                                </button>
                            </div>
                        </form>
                    </div>
                )}
            </main>
        </div>
    );
}
