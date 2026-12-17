import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { getMySessions, getSessionById, sendMessage, createSession, closeSession, escalateSession } from '../../services/chatService';
import { getAvailableCounsellors } from '../../services/bookingService';
import toast from 'react-hot-toast';
import {
    ChevronLeft, Brain, Send, Loader2, Plus, MessageSquare, AlertTriangle, User,
    ShieldAlert, X
} from 'lucide-react';

export default function StudentChatPage() {
    const navigate = useNavigate();
    const { user } = useAuth();

    // Left panel lists
    const [sessions, setSessions] = useState([]);
    const [sessionsLoading, setSessionsLoading] = useState(true);

    // Right panel (active session)
    const [selectedSessionId, setSelectedSessionId] = useState(null);
    const [activeSession, setActiveSession] = useState(null);
    const [messagesLoading, setMessagesLoading] = useState(false);
    const [newMessage, setNewMessage] = useState('');
    const [sending, setSending] = useState(false);

    // New Chat Modal
    const [showNewChatModal, setShowNewChatModal] = useState(false);
    const [newChatType, setNewChatType] = useState('peer'); // peer | counsellor
    const [counsellors, setCounsellors] = useState([]);
    const [selectedCounsellorId, setSelectedCounsellorId] = useState('');
    const [creatingSession, setCreatingSession] = useState(false);
    const [escalating, setEscalating] = useState(false);

    const messagesEndRef = useRef(null);

    useEffect(() => {
        loadSessions();
        loadCounsellors();
    }, []);

    useEffect(() => {
        if (selectedSessionId) {
            loadSessionDetails(selectedSessionId);
        } else {
            setActiveSession(null);
        }
    }, [selectedSessionId]);

    useEffect(() => {
        // Auto scroll to bottom of messages
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [activeSession?.messages]);

    const loadSessions = async () => {
        setSessionsLoading(true);
        try {
            // Include peer and counsellor sessions, not chatbot for now
            const res = await getMySessions({ limit: 50 });
            // Filter out chatbot if needed. The backend allows sessionType filter but no 'not_in' filter.
            // Let's just fetch all and filter client side.
            const allSessions = res.data?.data?.sessions || [];
            const humanSessions = allSessions.filter(s => s.session_type !== 'chatbot');
            setSessions(humanSessions);
        } catch {
            toast.error('Failed to load chats');
        } finally {
            setSessionsLoading(false);
        }
    };

    const loadSessionDetails = async (id) => {
        setMessagesLoading(true);
        try {
            const res = await getSessionById(id);
            setActiveSession(res.data?.data);
        } catch {
            toast.error('Failed to load messages');
            setSelectedSessionId(null);
        } finally {
            setMessagesLoading(false);
        }
    };

    const loadCounsellors = async () => {
        try {
            const res = await getAvailableCounsellors();
            setCounsellors(res.data?.data || []);
        } catch { /* ignore */ }
    };

    const handleSendMessage = async (e) => {
        e.preventDefault();
        if (!newMessage.trim() || !activeSession || activeSession.status !== 'active') return;

        setSending(true);
        try {
            const res = await sendMessage(activeSession._id, newMessage);
            // Optimistic update of UI
            setActiveSession(prev => ({
                ...prev,
                messages: [...prev.messages, res.data?.data?.message]
            }));
            setNewMessage('');
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to send message');
        } finally {
            setSending(false);
        }
    };

    const handleCreateChat = async () => {
        if (newChatType === 'peer' && !user?.assigned_peer_id) {
            toast.error('You do not have an assigned peer.');
            return;
        }
        if (newChatType === 'counsellor' && !selectedCounsellorId) {
            toast.error('Please select a counsellor.');
            return;
        }

        setCreatingSession(true);
        try {
            const payload = {
                session_type: newChatType,
                peer_id: newChatType === 'peer' ? user.assigned_peer_id : undefined,
                counsellor_id: newChatType === 'counsellor' ? selectedCounsellorId : undefined,
            };
            const res = await createSession(payload);
            const created = res.data?.data;
            toast.success('Chat session started');
            setShowNewChatModal(false);

            // Reload sessions and select the new one
            await loadSessions();
            setSelectedSessionId(created._id);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to start chat');
        } finally {
            setCreatingSession(false);
        }
    };

    const handleEscalate = async () => {
        if (!activeSession) return;
        const confirmEscalate = window.confirm("Are you sure you want to escalate this session? Admin or Counsellors will be notified.");
        if (!confirmEscalate) return;

        setEscalating(true);
        try {
            await escalateSession(activeSession._id, { severity_level: 3, notes: 'Student requested escalation' });
            toast.success('Session escalated successfully');
            loadSessionDetails(activeSession._id);
            loadSessions();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to escalate');
        } finally {
            setEscalating(false);
        }
    };

    const handleClose = async () => {
        if (!activeSession) return;
        const confirmClose = window.confirm("Are you sure you want to close this session? You will not be able to send more messages.");
        if (!confirmClose) return;

        try {
            await closeSession(activeSession._id);
            toast.success('Session closed');
            loadSessionDetails(activeSession._id);
            loadSessions();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to close session');
        }
    };

    const formatDate = (dateStr) => {
        const d = new Date(dateStr);
        return d.toLocaleDateString([], { month: 'short', day: 'numeric' }) + ' ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    };

    return (
        <div className="h-screen flex flex-col bg-slate-950">
            {/* Top Nav */}
            <nav className="border-b border-slate-800 bg-slate-950/80 backdrop-blur-xl shrink-0">
                <div className="max-w-7xl mx-auto px-6 py-3 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <button onClick={() => navigate(-1)} className="text-slate-400 hover:text-white p-1">
                            <ChevronLeft size={20} />
                        </button>
                        <Brain className="w-6 h-6 text-indigo-400" />
                        <span className="text-lg font-bold text-white">Peer & Counsellor Chat</span>
                    </div>
                </div>
            </nav>

            {/* Main Chat Area */}
            <main className="flex-1 overflow-hidden flex max-w-7xl mx-auto w-full">

                {/* ─── Left Sidebar (Session List) ─── */}
                <div className="w-1/3 min-w-[280px] max-w-[350px] border-r border-slate-800 bg-slate-900/50 flex flex-col">
                    <div className="p-4 border-b border-slate-800 flex justify-between items-center">
                        <h2 className="text-white font-semibold flex items-center gap-2">
                            <MessageSquare size={18} className="text-indigo-400" /> My Chats
                        </h2>
                        <button onClick={() => setShowNewChatModal(true)}
                            className="bg-indigo-600 hover:bg-indigo-500 text-white p-1.5 rounded-lg transition-colors" title="New Chat">
                            <Plus size={18} />
                        </button>
                    </div>

                    <div className="flex-1 overflow-y-auto p-2 space-y-1">
                        {sessionsLoading ? (
                            <div className="flex justify-center p-8"><Loader2 className="w-6 h-6 text-indigo-500 animate-spin" /></div>
                        ) : sessions.length === 0 ? (
                            <div className="text-center p-8 text-slate-500 text-sm">
                                <MessageSquare className="w-10 h-10 mx-auto mb-3 opacity-50" />
                                No active chats.<br />Click + to start one.
                            </div>
                        ) : (
                            sessions.map(s => {
                                const isSelected = selectedSessionId === s._id;
                                const participantName = s.session_type === 'peer'
                                    ? (s.peer_id?.name || 'Assigned Peer')
                                    : (s.counsellor_id?.name || 'Counsellor');

                                const statusColor =
                                    s.status === 'active' ? 'bg-emerald-500' :
                                        s.status === 'closed' ? 'bg-slate-500' : 'bg-rose-500';

                                return (
                                    <button key={s._id} onClick={() => setSelectedSessionId(s._id)}
                                        className={`w-full flex flex-col p-3 rounded-xl text-left transition-colors border ${isSelected
                                                ? 'bg-indigo-500/10 border-indigo-500/30'
                                                : 'bg-transparent border-transparent hover:bg-slate-800/50'
                                            }`}>
                                        <div className="flex justify-between items-center w-full mb-1">
                                            <span className="font-medium text-white truncate pr-2 flex items-center gap-2">
                                                {s.session_type === 'peer' ? <User size={14} className="text-emerald-400" /> : <ShieldAlert size={14} className="text-amber-400" />}
                                                {participantName}
                                            </span>
                                            <span className="text-[10px] text-slate-500 shrink-0">
                                                {new Date(s.updatedAt).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                                            </span>
                                        </div>
                                        <div className="flex justify-between items-center w-full">
                                            <span className="text-xs text-slate-400 capitalize">{s.session_type}</span>
                                            <div className="flex items-center gap-1.5">
                                                <span className={`w-2 h-2 rounded-full ${statusColor}`} />
                                                <span className="text-[10px] text-slate-500 uppercase">{s.status}</span>
                                            </div>
                                        </div>
                                    </button>
                                );
                            })
                        )}
                    </div>
                </div>

                {/* ─── Right Sidebar (Chat Messages) ─── */}
                <div className="flex-1 flex flex-col bg-slate-950/50">
                    {!selectedSessionId ? (
                        <div className="flex-1 flex flex-col items-center justify-center text-slate-500">
                            <MessageSquare className="w-16 h-16 mb-4 opacity-20" />
                            <p>Select a chat to view messages</p>
                        </div>
                    ) : messagesLoading ? (
                        <div className="flex-1 flex items-center justify-center">
                            <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
                        </div>
                    ) : activeSession ? (
                        <>
                            {/* Chat Header */}
                            <div className="px-6 py-4 border-b border-slate-800 flex justify-between items-center bg-slate-900/40">
                                <div>
                                    <h3 className="text-white font-semibold text-lg flex items-center gap-2">
                                        Chat with {activeSession.session_type === 'peer'
                                            ? (activeSession.peer_id?.name || 'Peer')
                                            : (activeSession.counsellor_id?.name || 'Counsellor')}
                                    </h3>
                                    <p className="text-xs text-slate-400 uppercase tracking-widest">{activeSession.status}</p>
                                </div>

                                {activeSession.status === 'active' && (
                                    <div className="flex items-center gap-2">
                                        <button onClick={handleEscalate} disabled={escalating}
                                            className="px-3 py-1.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5">
                                            {escalating ? <Loader2 size={14} className="animate-spin" /> : <AlertTriangle size={14} />}
                                            Escalate
                                        </button>
                                        <button onClick={handleClose}
                                            className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-xs font-medium transition-colors">
                                            Close
                                        </button>
                                    </div>
                                )}
                            </div>

                            {/* Chat Messages */}
                            <div className="flex-1 overflow-y-auto p-6 space-y-4">
                                {activeSession.messages.map((msg, idx) => {
                                    const isMe = msg.sender_role === 'student' && (!msg.sender_id || msg.sender_id === user?._id);

                                    return (
                                        <div key={msg._id || idx} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                                            <span className="text-[10px] text-slate-500 mb-1 px-1">
                                                {isMe ? 'You' : msg.sender_role.charAt(0).toUpperCase() + msg.sender_role.slice(1)} • {formatDate(msg.sent_at)}
                                            </span>
                                            <div className={`max-w-[75%] px-4 py-2.5 rounded-2xl text-sm ${isMe
                                                    ? 'bg-indigo-600 text-white rounded-br-none'
                                                    : 'bg-slate-800 text-slate-200 border border-slate-700 rounded-bl-none'
                                                }`}>
                                                {msg.content}
                                            </div>
                                        </div>
                                    )
                                })}
                                <div ref={messagesEndRef} />
                            </div>

                            {/* Chat Input */}
                            <div className="p-4 bg-slate-900/60 border-t border-slate-800">
                                {activeSession.status === 'active' ? (
                                    <form onSubmit={handleSendMessage} className="flex items-center gap-3">
                                        <input
                                            type="text"
                                            value={newMessage}
                                            onChange={e => setNewMessage(e.target.value)}
                                            placeholder="Type your message..."
                                            className="flex-1 bg-slate-800/80 border border-slate-700 rounded-xl px-4 py-3 text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                        />
                                        <button type="submit" disabled={sending || !newMessage.trim()}
                                            className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white p-3 rounded-xl transition-colors shrink-0">
                                            {sending ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
                                        </button>
                                    </form>
                                ) : (
                                    <div className="text-center p-3 text-slate-500 bg-slate-800/30 rounded-xl border border-slate-800 text-sm">
                                        This conversation is closed.
                                    </div>
                                )}
                            </div>
                        </>
                    ) : null}
                </div>
            </main>

            {/* ─── New Chat Modal ─── */}
            {showNewChatModal && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4" onClick={() => setShowNewChatModal(false)}>
                    <div className="bg-slate-900 border border-slate-700 rounded-2xl p-6 w-full max-w-md" onClick={e => e.stopPropagation()}>
                        <div className="flex justify-between items-center mb-5">
                            <h3 className="text-xl font-bold text-white">New Conversation</h3>
                            <button onClick={() => setShowNewChatModal(false)} className="text-slate-500 hover:text-white"><X size={20} /></button>
                        </div>

                        <div className="space-y-4">
                            {/* Type Selection */}
                            <div className="grid grid-cols-2 gap-3 p-1 bg-slate-800 rounded-xl">
                                <button className={`py-2 rounded-lg text-sm font-medium transition-all ${newChatType === 'peer' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}
                                    onClick={() => setNewChatType('peer')}>
                                    Peer Support
                                </button>
                                <button className={`py-2 rounded-lg text-sm font-medium transition-all ${newChatType === 'counsellor' ? 'bg-rose-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}
                                    onClick={() => setNewChatType('counsellor')}>
                                    Professional Counsellor
                                </button>
                            </div>

                            {/* Details based on selection */}
                            <div className="bg-slate-800/50 p-4 rounded-xl border border-slate-700">
                                {newChatType === 'peer' ? (
                                    <div>
                                        <p className="text-sm text-slate-300 mb-2">Connect with your assigned peer for support.</p>
                                        {user?.assigned_peer_id ? (
                                            <div className="flex items-center gap-2 text-emerald-400 text-sm bg-emerald-500/10 p-2 rounded border border-emerald-500/20">
                                                <CheckCircle2 size={16} /> Assigned peer available.
                                            </div>
                                        ) : (
                                            <div className="flex items-center gap-2 text-amber-400 text-sm bg-amber-500/10 p-2 rounded border border-amber-500/20">
                                                <AlertTriangle size={16} /> You don't have an assigned peer yet.
                                            </div>
                                        )}
                                    </div>
                                ) : (
                                    <div>
                                        <label className="block text-sm text-slate-400 mb-2">Select a Counsellor</label>
                                        {counsellors.length > 0 ? (
                                            <select
                                                value={selectedCounsellorId}
                                                onChange={e => setSelectedCounsellorId(e.target.value)}
                                                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2.5 text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500">
                                                <option value="">-- Choose Counsellor --</option>
                                                {counsellors.map(c => (
                                                    <option key={c._id} value={c._id}>{c.name} {c.specialization?.length ? `(${c.specialization[0]})` : ''}</option>
                                                ))}
                                            </select>
                                        ) : (
                                            <p className="text-sm text-rose-400">No available counsellors right now.</p>
                                        )}
                                    </div>
                                )}
                            </div>

                            <button onClick={handleCreateChat}
                                disabled={creatingSession || (newChatType === 'peer' && !user?.assigned_peer_id) || (newChatType === 'counsellor' && !selectedCounsellorId)}
                                className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-semibold py-3 rounded-xl transition-colors flex justify-center items-center gap-2">
                                {creatingSession ? <Loader2 className="w-5 h-5 animate-spin" /> : <MessageSquare className="w-5 h-5" />}
                                Start Conversation
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

// Ensure icon is defined explicitly
function CheckCircle2(props) {
    return <svg viewBox="0 0 24 24" width="24" height="24" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" {...props}><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>;
}
