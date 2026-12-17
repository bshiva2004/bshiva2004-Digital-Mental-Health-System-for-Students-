import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Brain, ArrowLeft, FileText, Plus, Edit3, Trash2, X, Loader2, User
} from 'lucide-react';
import toast from 'react-hot-toast';
import {
    getCaseNotes,
    createCaseNote,
    updateCaseNote,
    deleteCaseNote,
    getAssignedStudents,
} from '../../services/counsellorService';

export default function CounsellorNotesPage() {
    const navigate = useNavigate();
    const [notes, setNotes] = useState([]);
    const [students, setStudents] = useState([]);
    const [filterStudentId, setFilterStudentId] = useState('');
    const [loading, setLoading] = useState(true);

    // Modal state
    const [modalOpen, setModalOpen] = useState(false);
    const [editingNote, setEditingNote] = useState(null);
    const [studentId, setStudentId] = useState('');
    const [title, setTitle] = useState('');
    const [content, setContent] = useState('');
    const [saving, setSaving] = useState(false);

    const loadData = useCallback(async () => {
        setLoading(true);
        try {
            const [notesRes, studentsRes] = await Promise.all([
                getCaseNotes(filterStudentId ? { student_id: filterStudentId } : {}),
                getAssignedStudents(),
            ]);
            setNotes(notesRes.data?.data || []);
            setStudents(studentsRes.data?.data || []);
        } catch {
            toast.error('Failed to load case notes');
        } finally {
            setLoading(false);
        }
    }, [filterStudentId]);

    useEffect(() => {
        loadData();
    }, [loadData]);

    const openCreateModal = () => {
        setEditingNote(null);
        setStudentId(filterStudentId || (students[0]?.student_id ?? ''));
        setTitle('');
        setContent('');
        setModalOpen(true);
    };

    const openEditModal = (note) => {
        setEditingNote(note);
        setStudentId(note.student_id);
        setTitle(note.title || '');
        setContent(note.content || '');
        setModalOpen(true);
    };

    const handleSave = async (e) => {
        e.preventDefault();
        if (!content.trim()) return;
        setSaving(true);
        try {
            if (editingNote) {
                await updateCaseNote(editingNote.id, { title: title.trim(), content: content.trim() });
                toast.success('Case note updated');
            } else {
                if (!studentId) {
                    toast.error('Please select a student');
                    setSaving(false);
                    return;
                }
                await createCaseNote({
                    student_id: studentId,
                    title: title.trim(),
                    content: content.trim(),
                });
                toast.success('Case note added');
            }
            setModalOpen(false);
            loadData();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to save case note');
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (id) => {
        if (!window.confirm('Delete this case note?')) return;
        try {
            await deleteCaseNote(id);
            toast.success('Case note deleted');
            loadData();
        } catch {
            toast.error('Failed to delete case note');
        }
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-950 via-amber-950/20 to-slate-950">
            <nav className="border-b border-slate-800 bg-slate-950/80 backdrop-blur-xl sticky top-0 z-40">
                <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <button onClick={() => navigate('/counsellor')} className="text-slate-400 hover:text-white transition-colors">
                            <ArrowLeft size={18} />
                        </button>
                        <Brain className="w-6 h-6 text-amber-400" />
                        <span className="text-lg font-bold text-white">Counselling Case Notes</span>
                    </div>
                    <button
                        onClick={openCreateModal}
                        className="flex items-center gap-1.5 px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-sm font-semibold"
                    >
                        <Plus size={16} /> Add Note
                    </button>
                </div>
            </nav>

            <main className="max-w-5xl mx-auto px-6 py-8 space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-bold text-white">Case Notes</h1>
                        <p className="text-sm text-slate-400">Maintain confidential session observations and follow-up plans.</p>
                    </div>
                    <select
                        value={filterStudentId}
                        onChange={(e) => setFilterStudentId(e.target.value)}
                        className="bg-slate-900 border border-slate-800 text-slate-300 text-sm rounded-xl px-4 py-2 focus:outline-none focus:border-amber-500"
                    >
                        <option value="">All Assigned Students</option>
                        {students.map((s) => (
                            <option key={s.student_id} value={s.student_id}>
                                {s.name} ({s.department || s.email})
                            </option>
                        ))}
                    </select>
                </div>

                {loading ? (
                    <div className="flex justify-center py-20">
                        <Loader2 className="w-8 h-8 text-amber-500 animate-spin" />
                    </div>
                ) : notes.length === 0 ? (
                    <div className="text-center py-20 bg-slate-900/60 border border-slate-800 rounded-2xl">
                        <FileText className="w-12 h-12 text-slate-600 mx-auto mb-3" />
                        <p className="text-slate-400 mb-3">No case notes recorded yet.</p>
                        {students.length > 0 && (
                            <button
                                onClick={openCreateModal}
                                className="px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-sm font-medium"
                            >
                                Write First Case Note
                            </button>
                        )}
                        {students.length === 0 && (
                            <p className="text-xs text-slate-500">Students will appear here after they book a session or get referred to you.</p>
                        )}
                    </div>
                ) : (
                    <div className="space-y-4">
                        {notes.map((note) => (
                            <div key={note.id} className="bg-slate-900/70 border border-slate-800 rounded-2xl p-5 space-y-3">
                                <div className="flex items-start justify-between gap-3">
                                    <div>
                                        <h3 className="text-white font-semibold">{note.title || 'Session Note'}</h3>
                                        <button
                                            onClick={() => navigate(`/counsellor/students/${note.student_id}`)}
                                            className="flex items-center gap-1.5 text-xs text-amber-400 hover:underline mt-0.5"
                                        >
                                            <User size={12} /> {note.student_name}
                                            {note.student_department ? ` · ${note.student_department}` : ''}
                                        </button>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <button
                                            onClick={() => openEditModal(note)}
                                            className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-amber-400"
                                            title="Edit Note"
                                        >
                                            <Edit3 size={14} />
                                        </button>
                                        <button
                                            onClick={() => handleDelete(note.id)}
                                            className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-rose-400"
                                            title="Delete Note"
                                        >
                                            <Trash2 size={14} />
                                        </button>
                                    </div>
                                </div>

                                <p className="text-sm text-slate-300 whitespace-pre-wrap leading-relaxed">{note.content}</p>

                                <div className="text-[11px] text-slate-500 pt-2 border-t border-slate-800 flex justify-between">
                                    <span>Added by {note.added_by || 'Counsellor'}</span>
                                    <span>Updated {new Date(note.updated_at || note.created_at).toLocaleString('en-IN')}</span>
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {modalOpen && (
                    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => setModalOpen(false)}>
                        <form
                            onSubmit={handleSave}
                            onClick={(e) => e.stopPropagation()}
                            className="bg-slate-900 border border-slate-700 rounded-2xl p-6 w-full max-w-lg space-y-4"
                        >
                            <div className="flex items-center justify-between">
                                <h3 className="text-lg font-semibold text-white">
                                    {editingNote ? 'Edit Case Note' : 'New Case Note'}
                                </h3>
                                <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-white">
                                    <X size={18} />
                                </button>
                            </div>

                            {!editingNote && (
                                <div>
                                    <label className="block text-xs text-slate-400 mb-1">Student *</label>
                                    <select
                                        required
                                        value={studentId}
                                        onChange={(e) => setStudentId(e.target.value)}
                                        className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white"
                                    >
                                        <option value="">Select student...</option>
                                        {students.map((s) => (
                                            <option key={s.student_id} value={s.student_id}>
                                                {s.name} ({s.email})
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            )}

                            <div>
                                <label className="block text-xs text-slate-400 mb-1">Title / Session Topic</label>
                                <input
                                    type="text"
                                    value={title}
                                    onChange={(e) => setTitle(e.target.value)}
                                    placeholder="e.g. Initial intake & academic stress follow-up"
                                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white"
                                />
                            </div>

                            <div>
                                <label className="block text-xs text-slate-400 mb-1">Notes *</label>
                                <textarea
                                    required
                                    rows={6}
                                    value={content}
                                    onChange={(e) => setContent(e.target.value)}
                                    placeholder="Observations, coping strategies discussed, follow-up recommendations..."
                                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                                />
                            </div>

                            <div className="flex justify-end gap-2">
                                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm text-slate-400 hover:text-white">
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="px-5 py-2 bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white rounded-xl text-sm font-semibold"
                                >
                                    {saving ? 'Saving...' : 'Save Note'}
                                </button>
                            </div>
                        </form>
                    </div>
                )}
            </main>
        </div>
    );
}
