import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { registerStudent, registerCounsellor, registerAdmin } from '../../services/authService';
import { useAuth } from '../../context/AuthContext';
import toast from 'react-hot-toast';
import { Brain, UserPlus, Eye, EyeOff } from 'lucide-react';

export default function RegisterPage() {
    const [role, setRole] = useState('student');
    const [showPassword, setShowPassword] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const { login } = useAuth();
    const navigate = useNavigate();

    const [form, setForm] = useState({
        // ── Common ──
        name: '',
        email: '',
        password: '',
        phone: '',
        institution_id: '',
        // ── Student-specific ──
        roll_number: '',
        department: '',
        year_of_study: '',
        gender: '',
        preferred_language: 'en',
        // ── Counsellor-specific ──
        employee_id: '',
        specialization: '',        // comma-separated → array
        languages: '',             // comma-separated → array
        qualifications: '',        // comma-separated → array
        max_slots_per_day: '',
        profile_bio: '',
    });

    const handleChange = (e) => {
        setForm({ ...form, [e.target.name]: e.target.value });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setIsLoading(true);

        try {
            // ── Build payload per role (matching backend controllers exactly) ──

            if (role === 'student') {
                // Backend expects: name, email, password, phone, roll_number,
                //   department, year_of_study, gender, preferred_language, institution_id
                await registerStudent({
                    name: form.name,
                    email: form.email,
                    password: form.password,
                    phone: form.phone || undefined,
                    institution_id: form.institution_id,
                    roll_number: form.roll_number || undefined,
                    department: form.department || undefined,
                    year_of_study: form.year_of_study ? parseInt(form.year_of_study) : undefined,
                    gender: form.gender || undefined,
                    preferred_language: form.preferred_language || 'en',
                });

            } else if (role === 'counsellor') {
                // Backend expects: name, email, password, phone, employee_id,
                //   institution_id, specialization[], languages[], qualifications[],
                //   max_slots_per_day, profile_bio
                await registerCounsellor({
                    name: form.name,
                    email: form.email,
                    password: form.password,
                    phone: form.phone,              // required for counsellor
                    institution_id: form.institution_id,
                    employee_id: form.employee_id || undefined,
                    specialization: form.specialization ? form.specialization.split(',').map(s => s.trim()) : [],
                    languages: form.languages ? form.languages.split(',').map(s => s.trim()) : [],
                    qualifications: form.qualifications ? form.qualifications.split(',').map(s => s.trim()) : [],
                    max_slots_per_day: form.max_slots_per_day ? parseInt(form.max_slots_per_day) : 8,
                    profile_bio: form.profile_bio || undefined,
                });

            } else if (role === 'admin') {
                // Backend expects: name, email, password, institution_id
                await registerAdmin({
                    name: form.name,
                    email: form.email,
                    password: form.password,
                    institution_id: form.institution_id,
                });
            }

            toast.success('Account created! Signing you in...');

            // Auto-login after registration
            const data = await login(form.email, form.password, role);
            const effectiveRole = data.effectiveRole;

            const homeMap = {
                student: '/student',
                peer: '/peer',
                counsellor: '/counsellor',
                admin: '/admin',
            };
            navigate(homeMap[effectiveRole] || '/student');

        } catch (err) {
            const msg = err.response?.data?.message || 'Registration failed';
            toast.error(msg);
        } finally {
            setIsLoading(false);
        }
    };

    const roles = [
        { value: 'student', label: 'Student', color: 'bg-indigo-500' },
        { value: 'counsellor', label: 'Counsellor', color: 'bg-amber-500' },
        { value: 'admin', label: 'Admin', color: 'bg-rose-500' },
    ];

    const inputClass = "w-full px-4 py-3 bg-slate-800/50 border border-slate-700 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all";

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-950 flex items-center justify-center p-4">
            <div className="w-full max-w-lg">
                {/* Logo */}
                <div className="text-center mb-8">
                    <div className="inline-flex items-center justify-center w-16 h-16 bg-indigo-500/20 rounded-2xl mb-4">
                        <Brain className="w-8 h-8 text-indigo-400" />
                    </div>
                    <h1 className="text-3xl font-bold text-white">Join MANAS</h1>
                    <p className="text-slate-400 mt-1">Create your account</p>
                </div>

                {/* Card */}
                <div className="bg-slate-900/80 backdrop-blur-xl border border-slate-800 rounded-2xl p-8 shadow-2xl">
                    {/* Role Selector */}
                    <div className="grid grid-cols-3 gap-2 mb-6">
                        {roles.map((r) => (
                            <button
                                key={r.value}
                                type="button"
                                onClick={() => setRole(r.value)}
                                className={`py-2 px-3 rounded-lg text-sm font-medium transition-all duration-200
                                    ${role === r.value
                                        ? `${r.color} text-white shadow-lg scale-105`
                                        : 'bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-white'
                                    }`}
                            >
                                {r.label}
                            </button>
                        ))}
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-4">

                        {/* ════════════ Common Fields ════════════ */}
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-medium text-slate-300 mb-1.5">Full Name *</label>
                                <input name="name" value={form.name} onChange={handleChange} required placeholder="John Doe" className={inputClass} />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-300 mb-1.5">
                                    Phone {role === 'counsellor' && '*'}
                                </label>
                                <input name="phone" value={form.phone} onChange={handleChange}
                                    required={role === 'counsellor'}
                                    placeholder="9123456789" className={inputClass} />
                            </div>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-slate-300 mb-1.5">Email *</label>
                            <input name="email" type="email" value={form.email} onChange={handleChange} required placeholder="you@example.com" className={inputClass} />
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-slate-300 mb-1.5">Password *</label>
                            <div className="relative">
                                <input name="password" type={showPassword ? 'text' : 'password'} value={form.password} onChange={handleChange} required placeholder="Min 6 characters" minLength={6} className={`${inputClass} pr-12`} />
                                <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300">
                                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                                </button>
                            </div>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-slate-300 mb-1.5">Institution ID *</label>
                            <input name="institution_id" value={form.institution_id} onChange={handleChange} required placeholder="e.g. vce-hyd" className={inputClass} />
                        </div>

                        {/* ════════════ Student Fields ════════════ */}
                        {role === 'student' && (
                            <div className="space-y-4 pt-3 border-t border-slate-800">
                                <p className="text-sm text-indigo-400 font-medium">Student Details</p>
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-medium text-slate-300 mb-1.5">Roll Number</label>
                                        <input name="roll_number" value={form.roll_number} onChange={handleChange} placeholder="1602-23-737-130" className={inputClass} />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-slate-300 mb-1.5">Department</label>
                                        <input name="department" value={form.department} onChange={handleChange} placeholder="CSE / IT / ECE" className={inputClass} />
                                    </div>
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-medium text-slate-300 mb-1.5">Year of Study</label>
                                        <select name="year_of_study" value={form.year_of_study} onChange={handleChange} className={inputClass}>
                                            <option value="">Select</option>
                                            {[1, 2, 3, 4, 5, 6].map(y => <option key={y} value={y}>{y}</option>)}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-slate-300 mb-1.5">Gender</label>
                                        <select name="gender" value={form.gender} onChange={handleChange} className={inputClass}>
                                            <option value="">Select</option>
                                            <option value="male">Male</option>
                                            <option value="female">Female</option>
                                            <option value="non_binary">Non-binary</option>
                                            <option value="prefer_not_to_say">Prefer not to say</option>
                                        </select>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* ════════════ Counsellor Fields ════════════ */}
                        {role === 'counsellor' && (
                            <div className="space-y-4 pt-3 border-t border-slate-800">
                                <p className="text-sm text-amber-400 font-medium">Counsellor Details</p>
                                <div>
                                    <label className="block text-sm font-medium text-slate-300 mb-1.5">Employee ID</label>
                                    <input name="employee_id" value={form.employee_id} onChange={handleChange} placeholder="EMP-001" className={inputClass} />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-300 mb-1.5">Specialization (comma-separated)</label>
                                    <input name="specialization" value={form.specialization} onChange={handleChange} placeholder="anxiety, depression, academic_stress" className={inputClass} />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-300 mb-1.5">Languages (comma-separated)</label>
                                    <input name="languages" value={form.languages} onChange={handleChange} placeholder="en, hi, te" className={inputClass} />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-300 mb-1.5">Qualifications (comma-separated)</label>
                                    <input name="qualifications" value={form.qualifications} onChange={handleChange} placeholder="M.A. Psychology, PhD Clinical" className={inputClass} />
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-medium text-slate-300 mb-1.5">Max Slots/Day</label>
                                        <input name="max_slots_per_day" type="number" min="1" max="20" value={form.max_slots_per_day} onChange={handleChange} placeholder="8" className={inputClass} />
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-300 mb-1.5">Profile Bio</label>
                                    <textarea name="profile_bio" value={form.profile_bio} onChange={handleChange} placeholder="Brief introduction about yourself..." rows="2" className={inputClass} />
                                </div>
                            </div>
                        )}

                        {/* ════════════ Admin — no extra fields ════════════ */}
                        {role === 'admin' && (
                            <div className="pt-3 border-t border-slate-800">
                                <p className="text-sm text-rose-400 font-medium">Admin Account</p>
                                <p className="text-xs text-slate-500 mt-1">No additional fields required. You'll be registered as an institution admin.</p>
                            </div>
                        )}

                        <button
                            type="submit"
                            disabled={isLoading}
                            className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold rounded-xl transition-all duration-200 flex items-center justify-center gap-2 shadow-lg shadow-indigo-500/25 mt-2"
                        >
                            {isLoading ? (
                                <div className="animate-spin w-5 h-5 border-2 border-white border-t-transparent rounded-full" />
                            ) : (
                                <>
                                    <UserPlus size={18} />
                                    Create {role.charAt(0).toUpperCase() + role.slice(1)} Account
                                </>
                            )}
                        </button>
                    </form>

                    <p className="text-center text-slate-500 mt-6 text-sm">
                        Already have an account?{' '}
                        <Link to="/login" className="text-indigo-400 hover:text-indigo-300 font-medium">
                            Sign in
                        </Link>
                    </p>
                </div>
            </div>
        </div>
    );
}
