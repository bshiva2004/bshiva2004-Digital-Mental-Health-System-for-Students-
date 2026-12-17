import { Link } from 'react-router-dom';
import { ShieldX } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export default function UnauthorizedPage() {
    const { logout } = useAuth();
    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-950 via-rose-950/20 to-slate-950 flex items-center justify-center p-4">
            <div className="text-center">
                <ShieldX className="w-16 h-16 text-rose-400 mx-auto mb-6" />
                <h1 className="text-3xl font-bold text-white mb-3">Access Denied</h1>
                <p className="text-slate-400 mb-8 max-w-md">You don't have permission to access this page. Please contact your admin if you believe this is an error.</p>
                <Link
                    to="/login"
                    className="inline-flex px-6 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-xl transition-all"
                >
                    Back to Login
                </Link>
                <button onClick={() => logout()}>Logout</button>
            </div>
        </div>
    );
}
