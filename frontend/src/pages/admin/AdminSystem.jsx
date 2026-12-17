import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Brain, ArrowLeft, Server, Database, Bot, RefreshCw, CheckCircle2, XCircle, Loader2
} from 'lucide-react';
import toast from 'react-hot-toast';
import { getSystemStatusAdmin } from '../../services/adminService';

function StatusPill({ ok, label }) {
    return (
        <span className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border font-medium ${
            ok
                ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                : 'bg-rose-500/15 text-rose-400 border-rose-500/30'
        }`}>
            {ok ? <CheckCircle2 size={12} /> : <XCircle size={12} />}
            {label}
        </span>
    );
}

export default function AdminSystem() {
    const navigate = useNavigate();
    const [status, setStatus] = useState(null);
    const [loading, setLoading] = useState(true);

    const loadStatus = async () => {
        setLoading(true);
        try {
            const res = await getSystemStatusAdmin();
            setStatus(res.data?.data || null);
        } catch {
            toast.error('Failed to load system status');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadStatus();
    }, []);

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-950 via-rose-950/20 to-slate-950">
            <nav className="border-b border-slate-800 bg-slate-950/80 backdrop-blur-xl sticky top-0 z-40">
                <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <button onClick={() => navigate('/admin')} className="text-slate-400 hover:text-white">
                            <ArrowLeft size={18} />
                        </button>
                        <Brain className="w-6 h-6 text-rose-400" />
                        <span className="text-lg font-bold text-white">System & AI Monitor</span>
                    </div>
                    <button onClick={loadStatus} className="flex items-center gap-2 text-slate-400 hover:text-white text-sm">
                        <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
                        Refresh
                    </button>
                </div>
            </nav>

            <main className="max-w-5xl mx-auto px-6 py-8 space-y-6">
                <div>
                    <h1 className="text-2xl font-bold text-white">Platform Health & AI Configuration</h1>
                    <p className="text-sm text-slate-400">Monitor backend services, databases, ChromaDB vector store, and LLM chatbot status.</p>
                </div>

                {loading && !status ? (
                    <div className="flex justify-center py-20">
                        <Loader2 className="w-8 h-8 text-rose-500 animate-spin" />
                    </div>
                ) : status && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                        {/* Backend API */}
                        <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-6 space-y-3">
                            <div className="flex items-center justify-between">
                                <span className="text-white font-semibold flex items-center gap-2">
                                    <Server size={17} className="text-indigo-400" /> Backend API (Node.js)
                                </span>
                                <StatusPill ok={status.backend?.status === 'ok'} label={status.backend?.status || 'unknown'} />
                            </div>
                            <p className="text-xs text-slate-400">Node Version: <strong className="text-slate-200">{status.backend?.node_version}</strong></p>
                            <p className="text-xs text-slate-400">Uptime: <strong className="text-slate-200">{status.backend?.uptime_seconds}s</strong></p>
                        </div>

                        {/* Databases */}
                        <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-6 space-y-3">
                            <div className="flex items-center justify-between">
                                <span className="text-white font-semibold flex items-center gap-2">
                                    <Database size={17} className="text-emerald-400" /> Databases
                                </span>
                            </div>
                            <div className="flex items-center justify-between text-xs text-slate-300">
                                <span>MongoDB (Application Data)</span>
                                <StatusPill ok={status.databases?.mongo === 'connected'} label={status.databases?.mongo} />
                            </div>
                            <div className="flex items-center justify-between text-xs text-slate-300">
                                <span>PostgreSQL (Assessments & Bookings)</span>
                                <StatusPill ok={status.databases?.postgres === 'connected'} label={status.databases?.postgres} />
                            </div>
                        </div>

                        {/* AI Chatbot & Vector DB */}
                        <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-6 space-y-3 md:col-span-2">
                            <div className="flex items-center justify-between">
                                <span className="text-white font-semibold flex items-center gap-2">
                                    <Bot size={18} className="text-amber-400" /> AI Chatbot & NLP Service (FastAPI)
                                </span>
                                <StatusPill ok={status.ai_service?.status === 'ok'} label={status.ai_service?.status || 'unreachable'} />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                                <div className="bg-slate-800/50 rounded-xl p-4">
                                    <p className="text-xs text-slate-400">Primary LLM</p>
                                    <p className="text-sm font-semibold text-white mt-1">{status.ai_service?.gemini_model || 'N/A'}</p>
                                    <p className="text-[11px] text-slate-500 mt-0.5">{status.ai_service?.gemini_keys ?? 0} API keys configured</p>
                                </div>
                                <div className="bg-slate-800/50 rounded-xl p-4">
                                    <p className="text-xs text-slate-400">Fallback LLM</p>
                                    <p className="text-sm font-semibold text-white mt-1">{status.ai_service?.ollama_model || 'N/A'}</p>
                                    <p className="text-[11px] text-slate-500 mt-0.5">Local Ollama fallback</p>
                                </div>
                                <div className="bg-slate-800/50 rounded-xl p-4">
                                    <p className="text-xs text-slate-400">ChromaDB Knowledge Base</p>
                                    <p className="text-sm font-semibold text-white mt-1">{status.ai_service?.chroma?.doc_count ?? 0} chunks</p>
                                    <button
                                        onClick={() => navigate('/admin/resources')}
                                        className="text-[11px] text-indigo-400 hover:underline mt-0.5"
                                    >
                                        Upload RAG PDFs →
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </main>
        </div>
    );
}
