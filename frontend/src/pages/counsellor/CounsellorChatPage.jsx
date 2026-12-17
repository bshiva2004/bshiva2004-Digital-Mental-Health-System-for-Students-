import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { getCounsellorSessions, getSessionById, sendMessage, closeSession } from '../../services/chatService';
import toast from 'react-hot-toast';
import {
    ChevronLeft, Brain, Send, Loader2, MessageSquare, AlertTriangle, User,
    ShieldAlert
} from 'lucide-react';

export default function CounsellorChatPage() {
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

    const messagesEndRef = useRef(null);

    useEffect(() => {
        loadSessions();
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
            const res = await getCounsellorSessions({ limit: 50 });
            setSessions(res.data?.data?.sessions || []);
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
                        <button onClick={() => navigate('/counsellor')} className="text-slate-400 hover:text-white p-1">
                            <ChevronLeft size={20} />
                        </button>
                        <Brain className="w-6 h-6 text-indigo-400" />
                        <span className="text-lg font-bold text-white">Student Chats</span>
                    </div>
                </div>
            </nav>

            {/* Main Chat Area */}
            <main className="flex-1 overflow-hidden flex max-w-7xl mx-auto w-full">
                
                {/* ─── Left Sidebar (Session List) ─── */}
                <div className="w-1/3 min-w-[280px] max-w-[350px] border-r border-slate-800 bg-slate-900/50 flex flex-col">
                    <div className="p-4 border-b border-slate-800 flex justify-between items-center">
                        <h2 className="text-white font-semibold flex items-center gap-2">
                            <MessageSquare size={18} className="text-indigo-400" /> Active Sessions
                        </h2>
                    </div>

                    <div className="flex-1 overflow-y-auto p-2 space-y-1">
                        {sessionsLoading ? (
                            <div className="flex justify-center p-8"><Loader2 className="w-6 h-6 text-indigo-500 animate-spin" /></div>
                        ) : sessions.length === 0 ? (
                            <div className="text-center p-8 text-slate-500 text-sm">
                                <User className="w-10 h-10 mx-auto mb-3 opacity-50" />
                                No active chats from students.
                            </div>
                        ) : (
                            sessions.map(s => {
                                const isSelected = selectedSessionId === s._id;
                                const studentName = s.student_id?.name || 'Student';
                                
                                const statusColor = 
                                    s.status === 'active' ? 'bg-emerald-500' :
                                    s.status === 'closed' ? 'bg-slate-500' : 'bg-rose-500';

                                return (
                                    <button key={s._id} onClick={() => setSelectedSessionId(s._id)}
                                        className={`w-full flex flex-col p-3 rounded-xl text-left transition-colors border ${
                                            isSelected 
                                                ? 'bg-indigo-500/10 border-indigo-500/30' 
                                                : 'bg-transparent border-transparent hover:bg-slate-800/50'
                                        }`}>
                                        <div className="flex justify-between items-center w-full mb-1">
                                            <span className="font-medium text-white truncate pr-2 flex items-center gap-2">
                                                <User size={14} className="text-indigo-400" />
                                                {studentName}
                                            </span>
                                            <span className="text-[10px] text-slate-500 shrink-0">
                                                {new Date(s.updatedAt).toLocaleDateString([], {month:'short', day:'numeric'})}
                                            </span>
                                        </div>
                                        <div className="flex justify-between items-center w-full">
                                            <span className="text-xs text-slate-400">PHQ Severity: {s.student_id?.latest_phq_severity || 'Unknown'}</span>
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
                                        Chat with {activeSession.student_id?.name || 'Student'}
                                    </h3>
                                    <p className="text-xs text-slate-400 uppercase tracking-widest">{activeSession.status}</p>
                                </div>
                                
                                {activeSession.status === 'active' && (
                                    <div className="flex items-center gap-2">
                                        <button onClick={handleClose} 
                                            className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-xs font-medium transition-colors border border-slate-700 hover:border-slate-600">
                                            Close Issue
                                        </button>
                                    </div>
                                )}
                            </div>

                            {/* Chat Messages */}
                            <div className="flex-1 overflow-y-auto p-6 space-y-4">
                                {activeSession.messages.map((msg, idx) => {
                                    const isMe = msg.sender_role === 'counsellor' && (!msg.sender_id || msg.sender_id === user?._id);
                                    
                                    return (
                                        <div key={msg._id || idx} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                                            <span className="text-[10px] text-slate-500 mb-1 px-1">
                                                {isMe ? 'You' : msg.sender_role.charAt(0).toUpperCase() + msg.sender_role.slice(1)} • {formatDate(msg.sent_at)}
                                            </span>
                                            <div className={`max-w-[75%] px-4 py-2.5 rounded-2xl text-sm ${
                                                isMe 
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
        </div>
    );
}
