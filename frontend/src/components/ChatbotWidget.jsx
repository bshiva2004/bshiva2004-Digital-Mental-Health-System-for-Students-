import { useState, useEffect, useRef } from 'react';
import { MessageSquare, X, Send, Loader2, Bot, ShieldAlert, Plus, Clock, ChevronLeft, Play } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { getMySessions, createSession, getSessionById, sendMessage } from '../services/chatService.js';
import { incrementViewCount } from '../services/resourceService.js';
import toast from 'react-hot-toast';

function extractYouTubeId(url) {
    if (!url) return null;
    try {
        const parsed = new URL(url);
        if (parsed.hostname.includes('youtu.be')) return parsed.pathname.slice(1);
        if (parsed.searchParams.get('v')) return parsed.searchParams.get('v');
        const pathMatch = parsed.pathname.match(/\/(embed|shorts|live)\/([a-zA-Z0-9_-]{11})/);
        if (pathMatch) return pathMatch[2];
        return null;
    } catch { return null; }
}

export default function ChatbotWidget() {
    const { user } = useAuth();
    const [isOpen, setIsOpen] = useState(false);
    
    // View state: 'chat' | 'history'
    const [view, setView] = useState('chat');
    
    // Chat state
    const [sessionId, setSessionId] = useState(null);
    const [messages, setMessages] = useState([]);
    const [loading, setLoading] = useState(false);
    const [sending, setSending] = useState(false);
    const [inputText, setInputText] = useState('');
    
    // History state
    const [historySessions, setHistorySessions] = useState([]);
    const [historyLoading, setHistoryLoading] = useState(false);

    // Crisis Alert
    const [escalationAlert, setEscalationAlert] = useState(null);

    // Video player
    const [playingVideo, setPlayingVideo] = useState(null);

    const messagesEndRef = useRef(null);

    // Load active session when opened
    useEffect(() => {
        if (isOpen && !sessionId && !loading && view === 'chat') {
            initializeChat();
        }
    }, [isOpen]);

    // Auto-scroll to bottom
    useEffect(() => {
        if (view === 'chat') {
            messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
        }
    }, [messages, view]);

    const getGreetingMessage = () => ({
        _id: 'initial',
        sender_role: 'chatbot',
        content: `Hi ${user?.name?.split(' ')[0]}! I'm MANAS, your AI mental health companion. How are you feeling today?`,
        sent_at: new Date().toISOString()
    });

    const initializeChat = async () => {
        setLoading(true);
        try {
            // Check if there's an active chatbot session
            const res = await getMySessions({ session_type: 'chatbot', status: 'active', limit: 1 });
            const sessions = res.data?.data?.sessions || [];
            
            if (sessions.length > 0) {
                // Load its history
                await loadSession(sessions[0]._id);
            } else {
                startNewChat();
            }
        } catch (err) {
            console.error("Failed to load chat history", err);
        } finally {
            setLoading(false);
        }
    };

    const loadSession = async (id) => {
        setLoading(true);
        try {
            setSessionId(id);
            const detailRes = await getSessionById(id);
            const loadedMessages = detailRes.data?.data?.messages || [];
            
            // Add initial greeting if empty
            if (loadedMessages.length === 0) {
                setMessages([getGreetingMessage()]);
            } else {
                setMessages(loadedMessages);
            }
            setView('chat');
        } catch (err) {
            toast.error('Failed to load this session');
        } finally {
            setLoading(false);
        }
    };

    const loadHistory = async () => {
        setView('history');
        setHistoryLoading(true);
        try {
            // Fetch all chatbot sessions
            const res = await getMySessions({ session_type: 'chatbot', limit: 20 });
            setHistorySessions(res.data?.data?.sessions || []);
        } catch (err) {
            toast.error('Failed to load history');
        } finally {
            setHistoryLoading(false);
        }
    };

    const startNewChat = () => {
        setSessionId(null);
        setMessages([getGreetingMessage()]);
        setEscalationAlert(null);
        setView('chat');
    };

    const handleSend = async (e) => {
        e.preventDefault();
        if (!inputText.trim()) return;

        const currentText = inputText.trim();
        setInputText('');
        setSending(true);

        // Optimistically add user message
        const optimisticUserMsg = {
            _id: Date.now().toString(),
            sender_role: 'student',
            content: currentText,
            sent_at: new Date().toISOString()
        };
        setMessages(prev => [...prev, optimisticUserMsg]);

        try {
            let activeId = sessionId;

            // Create session if it doesn't exist
            if (!activeId) {
                const startRes = await createSession({ session_type: 'chatbot' });
                activeId = startRes.data?.data?._id;
                setSessionId(activeId);
            }

            // Send message
            const sendRes = await sendMessage(activeId, currentText);
            const { student_message, bot_message, crisis, escalation } = sendRes.data?.data;

            // Replace optimistic user message with actual, and add bot message
            setMessages(prev => {
                const filtered = prev.filter(m => m._id !== optimisticUserMsg._id);
                return [...filtered, student_message, bot_message];
            });

            // Handle crisis UI element if returned
            if (crisis?.is_crisis && escalation) {
                setEscalationAlert({
                    severity: escalation.severity,
                    message: "Our AI detected you might be in distress. A counsellor has been notified and will reach out to you shortly."
                });
            }

        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to send message');
            // Remove optimistic message if failed
            setMessages(prev => prev.filter(m => m._id !== optimisticUserMsg._id));
        } finally {
            setSending(false);
        }
    };

    const formatTime = (ts) => {
        return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    };

    const formatDate = (ts) => {
        return new Date(ts).toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    };

    const handleResourceClick = (resource) => {
        const ytId = extractYouTubeId(resource.url);
        if (ytId) {
            setPlayingVideo({ ...resource, ytId });
            incrementViewCount(resource._id).catch(() => {});
        } else {
            incrementViewCount(resource._id).catch(() => {});
            window.open(resource.url, '_blank', 'noopener,noreferrer');
        }
    };

    return (
        <>
            {/* Floating Action Button */}
            {!isOpen && (
                <button 
                    onClick={() => setIsOpen(true)}
                    className="fixed bottom-6 right-6 w-14 h-14 bg-indigo-600 hover:bg-indigo-500 text-white rounded-full shadow-2xl flex items-center justify-center transition-transform hover:scale-110 z-[100] group"
                    style={{ animation: 'float 3s ease-in-out infinite' }}
                >
                    <Bot className="w-7 h-7 group-hover:animate-bounce" />
                    {/* Unread badge placeholder */}
                    <span className="absolute top-0 right-0 w-3.5 h-3.5 bg-rose-500 border-2 border-slate-950 rounded-full"></span>
                </button>
            )}

            {/* Floating Chat Window */}
            <div className={`fixed bottom-6 right-6 w-[360px] h-[550px] max-h-[85vh] bg-slate-900 border border-slate-700/60 rounded-3xl shadow-2xl flex flex-col z-[100] transition-all duration-300 transform origin-bottom-right overflow-hidden ${
                isOpen ? 'scale-100 opacity-100 pointer-events-auto' : 'scale-0 opacity-0 pointer-events-none'
            }`}>
                
                {/* Header */}
                <div className="bg-gradient-to-r from-indigo-600 to-violet-600 p-4 flex items-center justify-between shrink-0">
                    <div className="flex items-center gap-3">
                        {view === 'history' ? (
                            <button onClick={() => setView('chat')} className="text-white hover:bg-white/20 p-1.5 rounded-full transition-colors -ml-1">
                                <ChevronLeft size={20} />
                            </button>
                        ) : (
                            <div className="w-10 h-10 bg-white/20 backdrop-blur-md rounded-full flex items-center justify-center">
                                <Bot className="w-6 h-6 text-white" />
                            </div>
                        )}
                        <div>
                            <h3 className="text-white font-bold tracking-wide">
                                {view === 'history' ? 'Chat History' : 'MANAS AI'}
                            </h3>
                            {view === 'chat' && (
                                <div className="flex items-center gap-1.5">
                                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                                    <p className="text-xs text-indigo-100">Always here for you</p>
                                </div>
                            )}
                        </div>
                    </div>
                    <div className="flex items-center gap-1">
                        {view === 'chat' && (
                            <>
                                <button onClick={loadHistory} title="View History" className="text-indigo-100 hover:text-white hover:bg-white/10 p-1.5 rounded-full transition-colors">
                                    <Clock size={18} />
                                </button>
                                <button onClick={startNewChat} title="New Chat" className="text-indigo-100 hover:text-white hover:bg-white/10 p-1.5 rounded-full transition-colors">
                                    <Plus size={18} />
                                </button>
                            </>
                        )}
                        <button onClick={() => setIsOpen(false)} title="Close Chat" className="text-white/70 hover:text-white bg-black/10 hover:bg-black/20 p-1.5 rounded-full transition-colors ml-1">
                            <X size={20} />
                        </button>
                    </div>
                </div>

                {view === 'chat' ? (
                    <>
                        {/* Crisis Alert Banner */}
                        {escalationAlert && (
                            <div className="bg-rose-500/10 border-b border-rose-500/20 p-3 flex gap-3 items-start shrink-0">
                                <ShieldAlert className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                                <div>
                                    <p className="text-xs font-semibold text-rose-400">Support Activated</p>
                                    <p className="text-[11px] text-slate-300 mt-0.5 leading-snug">{escalationAlert.message}</p>
                                </div>
                                <button onClick={() => setEscalationAlert(null)} className="text-slate-500 hover:text-white">
                                    <X size={14} />
                                </button>
                            </div>
                        )}

                        {/* Messages Area */}
                        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-950/40 relative no-scrollbar flex flex-col">
                            {loading ? (
                                <div className="absolute inset-0 flex items-center justify-center">
                                    <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
                                </div>
                            ) : (
                                <>
                                    {/* Helper text about escalation status */}
                                    {messages.length > 1 && messages[messages.length - 1]?.sender_role === 'chatbot' && (
                                        <div className="text-center pb-2">
                                            {/* Could add a specific badge if session is escalated */}
                                        </div>
                                    )}
                                    {messages.map((msg, idx) => {
                                        const isMe = msg.sender_role === 'student';
                                        return (
                                            <div key={msg._id || idx} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'} max-w-full`}>
                                                <div className={`max-w-[85%] px-4 py-2.5 text-[13px] leading-relaxed shadow-sm ${
                                                    isMe 
                                                        ? 'bg-indigo-600 text-white rounded-2xl rounded-br-sm' 
                                                        : 'bg-slate-800 text-slate-200 border border-slate-700/50 rounded-2xl rounded-bl-sm'
                                                }`}>
                                                    {msg.content}
                                                    {/* Resources / Recommendations */}
                                                    {msg.resources && msg.resources.length > 0 && (
                                                        <div className="mt-4 space-y-2">
                                                            <p className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">Recommended for you</p>
                                                            <div className="flex flex-col gap-2">
                                                                {msg.resources.map(r => (
                                                                    <div key={r._id} onClick={() => handleResourceClick(r)} className="cursor-pointer bg-slate-900 border border-slate-700/50 hover:border-indigo-500 rounded-xl overflow-hidden flex transition-all duration-300 shadow-sm hover:shadow group">
                                                                        <div className="w-16 h-16 bg-slate-800 shrink-0 relative overflow-hidden">
                                                                            {r.thumbnail_url ? (
                                                                                <img src={r.thumbnail_url} alt={r.title} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" />
                                                                            ) : (
                                                                                <div className="w-full h-full bg-indigo-500/20 flex items-center justify-center">
                                                                                    <Bot size={20} className="text-indigo-400 opacity-50" />
                                                                                </div>
                                                                            )}
                                                                            {r.type === 'video' && (
                                                                                <div className="absolute inset-0 bg-black/20 flex items-center justify-center">
                                                                                    <div className="w-6 h-6 bg-white/90 rounded-full flex items-center justify-center drop-shadow-md">
                                                                                        <Play className="w-3 h-3 text-slate-900 ml-0.5" />
                                                                                    </div>
                                                                                </div>
                                                                            )}
                                                                        </div>
                                                                        <div className="p-2 flex break-words flex-col justify-center flex-1 min-w-0">
                                                                            <h4 className="text-white text-[11px] font-semibold leading-tight line-clamp-2 pr-1">{r.title}</h4>
                                                                            <div className="mt-1 flex items-center gap-1.5">
                                                                                <span className="text-[9px] text-indigo-300 font-medium bg-indigo-500/10 px-1.5 py-0.5 rounded capitalize">{r.type}</span>
                                                                                {r.duration_mins && <span className="text-[9px] text-slate-500 flex items-center gap-0.5"><Clock size={9}/> {r.duration_mins}m</span>}
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                                <span className="text-[9px] text-slate-500 mt-1 px-1">
                                                    {formatTime(msg.sent_at)}
                                                </span>
                                            </div>
                                        );
                                    })}
                                </>
                            )}
                            
                            {/* Typing Indicator */}
                            {sending && (
                                <div className="flex flex-col items-start mt-auto pt-2">
                                    <div className="max-w-[85%] px-4 py-3 bg-slate-800 text-slate-200 border border-slate-700/50 rounded-2xl rounded-bl-sm">
                                        <div className="flex gap-1.5">
                                            <span className="w-1.5 h-1.5 bg-slate-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></span>
                                            <span className="w-1.5 h-1.5 bg-slate-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></span>
                                            <span className="w-1.5 h-1.5 bg-slate-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></span>
                                        </div>
                                    </div>
                                </div>
                            )}
                            <div ref={messagesEndRef} className="h-1 shrink-0" />
                        </div>

                        {/* Input Area */}
                        <div className="p-3 bg-slate-900 border-t border-slate-800 shrink-0">
                            <form onSubmit={handleSend} className="flex items-center gap-2">
                                <input 
                                    type="text" 
                                    value={inputText}
                                    onChange={(e) => setInputText(e.target.value)}
                                    placeholder="Type a message..."
                                    className="flex-1 bg-slate-800/80 border border-slate-700 rounded-full px-4 py-2.5 text-white text-sm focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all"
                                    disabled={loading}
                                />
                                <button 
                                    type="submit" 
                                    disabled={sending || loading || !inputText.trim()}
                                    className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:hover:bg-indigo-600 text-white w-10 h-10 rounded-full flex items-center justify-center transition-colors shrink-0 object-cover"
                                >
                                    <Send className="w-4 h-4 ml-0.5" />
                                </button>
                            </form>
                            <div className="text-center mt-2 flex justify-between px-2">
                                <span className="text-[10px] text-slate-500">AI-generated summary</span>
                                <button onClick={startNewChat} className="text-[10px] text-indigo-400 hover:text-indigo-300">Clean Session</button>
                            </div>
                        </div>
                    </>
                ) : (
                    // ─── History View ─── //
                    <div className="flex-1 bg-slate-950/80 overflow-y-auto relative no-scrollbar">
                        {historyLoading ? (
                            <div className="absolute inset-0 flex items-center justify-center">
                                <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
                            </div>
                        ) : historySessions.length === 0 ? (
                            <div className="flex flex-col items-center justify-center h-full text-slate-500 p-6 text-center">
                                <MessageSquare className="w-12 h-12 opacity-20 mb-3" />
                                <p className="text-sm">No chat history found.</p>
                                <button onClick={startNewChat} className="mt-4 px-4 py-2 bg-indigo-600/20 text-indigo-400 hover:bg-indigo-600/30 rounded-lg text-sm transition-colors">
                                    Start a New Chat
                                </button>
                            </div>
                        ) : (
                            <div className="p-3 space-y-2">
                                {historySessions.map(session => (
                                    <button 
                                        key={session._id} 
                                        onClick={() => loadSession(session._id)}
                                        className={`w-full text-left p-3 rounded-xl border transition-all ${
                                            session._id === sessionId 
                                                ? 'bg-indigo-600/20 border-indigo-500/30' 
                                                : 'bg-slate-900 border-slate-800 hover:border-slate-700 hover:bg-slate-800'
                                        }`}
                                    >
                                        <div className="flex justify-between items-center mb-1">
                                            <span className="text-sm font-semibold text-slate-200">Session {session._id.substring(session._id.length - 4)}</span>
                                            <span className="text-[10px] text-slate-500">{formatDate(session.createdAt)}</span>
                                        </div>
                                        <div className="flex justify-between items-center">
                                            <p className="text-xs text-slate-400 truncate max-w-[80%]">
                                                {session.status === 'escalated' ? 'Action Required' : 'MANAS AI Conversation'}
                                            </p>
                                            <span className={`w-2 h-2 rounded-full ${session.status === 'active' ? 'bg-emerald-500' : session.status === 'escalated' ? 'bg-amber-500' : 'bg-slate-500'}`} />
                                        </div>
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                )}
                
                {/* ─── Video Player Modal overlay within Chat Window ─── */}
                {playingVideo && (
                    <div className="absolute inset-0 bg-slate-950/90 backdrop-blur-sm z-[110] flex flex-col items-center justify-center p-4">
                        <div className="w-full bg-slate-900 rounded-2xl overflow-hidden border border-slate-700 shadow-2xl flex flex-col">
                            <div className="flex justify-between items-center p-3 bg-slate-800">
                                <h3 className="text-white text-xs font-semibold truncate pr-4">{playingVideo.title}</h3>
                                <button onClick={() => setPlayingVideo(null)} className="text-slate-400 hover:text-white bg-slate-700 hover:bg-slate-600 p-1 rounded-full transition-colors shrink-0">
                                    <X size={14} />
                                </button>
                            </div>
                            <div className="relative w-full bg-black aspect-video">
                                <iframe
                                    className="absolute inset-0 w-full h-full"
                                    src={`https://www.youtube.com/embed/${playingVideo.ytId}?autoplay=1&rel=0`}
                                    title={playingVideo.title}
                                    frameBorder="0"
                                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                    allowFullScreen
                                />
                            </div>
                        </div>
                    </div>
                )}
            </div>

            <style>{`
                @keyframes float {
                    0% { transform: translateY(0px) rotate(0deg); }
                    50% { transform: translateY(-8px) rotate(2deg); }
                    100% { transform: translateY(0px) rotate(0deg); }
                }
                
                /* Hide scrollbar for Chrome, Safari and Opera */
                .no-scrollbar::-webkit-scrollbar {
                    display: none;
                }
                /* Hide scrollbar for IE, Edge and Firefox */
                .no-scrollbar {
                    -ms-overflow-style: none; /* IE and Edge */
                    scrollbar-width: none; /* Firefox */
                }
            `}</style>
        </>
    );
}
