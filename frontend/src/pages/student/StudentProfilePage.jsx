import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Brain, ChevronLeft, User, Save, Plus, Trash2, Shield, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import i18n from '../../i18n';
import {
    getStudentProfile,
    updateStudentProfile,
    addEmergencyContact,
    removeEmergencyContact,
} from '../../services/studentService';

export default function StudentProfilePage() {
    const navigate = useNavigate();
    const { setUser, setLanguage } = useAuth();
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const [form, setForm] = useState({
        name: '',
        phone: '',
        date_of_birth: '',
        roll_number: '',
        department: '',
        year_of_study: '',
        gender: '',
        preferred_language: 'en',
        is_anonymous: false,
    });

    const [email, setEmail] = useState('');
    const [institutionId, setInstitutionId] = useState('');
    const [contacts, setContacts] = useState([]);
    const [newContact, setNewContact] = useState({ label: 'parent', name: '', phone: '' });
    const [addingContact, setAddingContact] = useState(false);

    useEffect(() => {
        loadProfile();
    }, []);

    const loadProfile = async () => {
        setLoading(true);
        try {
            const res = await getStudentProfile();
            const p = res.data?.data;
            if (p) {
                setEmail(p.email || '');
                setInstitutionId(p.institution_id || '');
                setContacts(p.emergency_contacts || []);
                setForm({
                    name: p.name || '',
                    phone: p.phone || '',
                    date_of_birth: p.date_of_birth ? p.date_of_birth.split('T')[0] : '',
                    roll_number: p.roll_number || '',
                    department: p.department || '',
                    year_of_study: p.year_of_study || '',
                    gender: p.gender || '',
                    preferred_language: p.preferred_language || 'en',
                    is_anonymous: Boolean(p.is_anonymous),
                });
            }
        } catch {
            toast.error('Failed to load profile');
        } finally {
            setLoading(false);
        }
    };

    const handleChange = (e) => {
        const { name, value, type, checked } = e.target;
        setForm((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
    };

    const handleSaveProfile = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            const payload = {
                name: form.name,
                phone: form.phone || undefined,
                date_of_birth: form.date_of_birth || null,
                roll_number: form.roll_number || undefined,
                department: form.department || undefined,
                year_of_study: form.year_of_study ? parseInt(form.year_of_study, 10) : undefined,
                gender: form.gender || undefined,
                preferred_language: form.preferred_language || 'en',
                is_anonymous: form.is_anonymous,
            };

            const res = await updateStudentProfile(payload);
            const updated = res.data?.data;
            if (updated) {
                setUser(updated);
                localStorage.setItem('user', JSON.stringify(updated));
                localStorage.setItem('language', updated.preferred_language || 'en');
                setLanguage(updated.preferred_language || 'en');
                i18n.changeLanguage(updated.preferred_language || 'en');
            }
            toast.success('Profile updated');
        } catch (err) {
            toast.error(err.response?.data?.message || 'Update failed');
        } finally {
            setSaving(false);
        }
    };

    const handleAddContact = async (e) => {
        e.preventDefault();
        if (!newContact.phone.trim()) return;
        setAddingContact(true);
        try {
            const res = await addEmergencyContact(newContact);
            setContacts(res.data?.data || []);
            setNewContact({ label: 'parent', name: '', phone: '' });
            toast.success('Emergency contact added');
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to add contact');
        } finally {
            setAddingContact(false);
        }
    };

    const handleRemoveContact = async (contactId) => {
        try {
            const res = await removeEmergencyContact(contactId);
            setContacts(res.data?.data || []);
            toast.success('Contact removed');
        } catch {
            toast.error('Failed to remove contact');
        }
    };

    const inputClass =
        'w-full px-3.5 py-2.5 bg-slate-800/60 border border-slate-700 rounded-xl text-white text-sm placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500';

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-950">
            <nav className="border-b border-slate-800 bg-slate-950/80 backdrop-blur-xl sticky top-0 z-40">
                <div className="max-w-4xl mx-auto px-6 py-4 flex items-center gap-3">
                    <button onClick={() => navigate('/student')} className="text-slate-400 hover:text-white">
                        <ChevronLeft size={20} />
                    </button>
                    <Brain className="w-6 h-6 text-indigo-400" />
                    <span className="text-lg font-bold text-white">My Profile</span>
                </div>
            </nav>

            <main className="max-w-4xl mx-auto px-6 py-8 space-y-8">
                {loading ? (
                    <div className="flex justify-center py-20">
                        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
                    </div>
                ) : (
                    <>
                        {/* Personal Details */}
                        <form onSubmit={handleSaveProfile} className="bg-slate-900/70 border border-slate-800 rounded-2xl p-6 space-y-5">
                            <div className="flex items-center gap-3 pb-4 border-b border-slate-800">
                                <div className="w-12 h-12 rounded-2xl bg-indigo-500/20 flex items-center justify-center text-indigo-400">
                                    <User size={24} />
                                </div>
                                <div>
                                    <h1 className="text-xl font-bold text-white">{form.name || 'Student Profile'}</h1>
                                    <p className="text-xs text-slate-400">{email} · Institution: {institutionId}</p>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs text-slate-400 mb-1">Full Name *</label>
                                    <input name="name" value={form.name} onChange={handleChange} required className={inputClass} />
                                </div>
                                <div>
                                    <label className="block text-xs text-slate-400 mb-1">Contact Number</label>
                                    <input name="phone" value={form.phone} onChange={handleChange} placeholder="9123456789" className={inputClass} />
                                </div>
                                <div>
                                    <label className="block text-xs text-slate-400 mb-1">Date of Birth</label>
                                    <input name="date_of_birth" type="date" value={form.date_of_birth} onChange={handleChange} className={inputClass} />
                                </div>
                                <div>
                                    <label className="block text-xs text-slate-400 mb-1">Roll Number</label>
                                    <input name="roll_number" value={form.roll_number} onChange={handleChange} className={inputClass} />
                                </div>
                                <div>
                                    <label className="block text-xs text-slate-400 mb-1">Department</label>
                                    <input name="department" value={form.department} onChange={handleChange} placeholder="CSE / ECE / IT" className={inputClass} />
                                </div>
                                <div>
                                    <label className="block text-xs text-slate-400 mb-1">Year of Study</label>
                                    <select name="year_of_study" value={form.year_of_study} onChange={handleChange} className={inputClass}>
                                        <option value="">Select</option>
                                        {[1, 2, 3, 4, 5, 6].map((y) => (
                                            <option key={y} value={y}>Year {y}</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs text-slate-400 mb-1">Gender</label>
                                    <select name="gender" value={form.gender} onChange={handleChange} className={inputClass}>
                                        <option value="">Select</option>
                                        <option value="male">Male</option>
                                        <option value="female">Female</option>
                                        <option value="non_binary">Non-binary</option>
                                        <option value="prefer_not_to_say">Prefer not to say</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs text-slate-400 mb-1">Preferred Language</label>
                                    <select name="preferred_language" value={form.preferred_language} onChange={handleChange} className={inputClass}>
                                        <option value="en">English</option>
                                        <option value="hi">Hindi (हिन्दी)</option>
                                        <option value="te">Telugu (తెలుగు)</option>
                                    </select>
                                </div>
                            </div>

                            <label className="flex items-center gap-3 text-sm text-slate-300 cursor-pointer pt-2">
                                <input
                                    type="checkbox"
                                    name="is_anonymous"
                                    checked={form.is_anonymous}
                                    onChange={handleChange}
                                    className="w-4 h-4 rounded border-slate-600 bg-slate-800 text-indigo-600"
                                />
                                Enable privacy mode (mask display name in peer chats where supported)
                            </label>

                            <div className="flex justify-end">
                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-xl text-sm font-semibold"
                                >
                                    <Save size={16} />
                                    {saving ? 'Saving...' : 'Save Profile'}
                                </button>
                            </div>
                        </form>

                        {/* Emergency Contacts */}
                        <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-6 space-y-5">
                            <div className="flex items-center gap-2">
                                <Shield size={18} className="text-emerald-400" />
                                <h2 className="text-lg font-semibold text-white">Emergency Contacts</h2>
                            </div>
                            <p className="text-xs text-slate-400">
                                Trusted contacts notified only during severe safety escalations.
                            </p>

                            {contacts.length > 0 && (
                                <div className="space-y-2">
                                    {contacts.map((c) => (
                                        <div key={c._id} className="flex items-center justify-between bg-slate-800/50 border border-slate-700/60 rounded-xl px-4 py-3">
                                            <div>
                                                <p className="text-sm font-medium text-white">{c.name || 'Trusted Contact'}</p>
                                                <p className="text-xs text-slate-400 capitalize">{c.label || 'contact'} · {c.phone}</p>
                                            </div>
                                            <button
                                                onClick={() => handleRemoveContact(c._id)}
                                                className="text-slate-500 hover:text-rose-400 p-1.5"
                                                title="Remove contact"
                                            >
                                                <Trash2 size={15} />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}

                            <form onSubmit={handleAddContact} className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-800">
                                <select
                                    value={newContact.label}
                                    onChange={(e) => setNewContact({ ...newContact, label: e.target.value })}
                                    className={inputClass}
                                >
                                    <option value="parent">Parent</option>
                                    <option value="guardian">Guardian</option>
                                    <option value="friend">Friend</option>
                                </select>
                                <input
                                    value={newContact.name}
                                    onChange={(e) => setNewContact({ ...newContact, name: e.target.value })}
                                    placeholder="Contact name"
                                    className={inputClass}
                                />
                                <input
                                    required
                                    value={newContact.phone}
                                    onChange={(e) => setNewContact({ ...newContact, phone: e.target.value })}
                                    placeholder="+91 9876543210"
                                    className={inputClass}
                                />
                                <button
                                    type="submit"
                                    disabled={addingContact}
                                    className="flex items-center justify-center gap-1.5 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-xl text-sm font-semibold"
                                >
                                    <Plus size={15} /> Add
                                </button>
                            </form>
                        </div>
                    </>
                )}
            </main>
        </div>
    );
}
