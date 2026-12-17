import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { getAllResources, getRecommendedResources, getSavedResources, toggleLike, toggleSave, incrementViewCount } from '../../services/resourceService';
import toast from 'react-hot-toast';
import {
    ChevronLeft, Brain, Search, Heart, Bookmark, Eye, Clock, Play,
    FileText, Headphones, Dumbbell, Image, X, Loader2, Filter, Sparkles, BookmarkCheck, ExternalLink, Download
} from 'lucide-react';

// ─── Helpers ───
function extractYouTubeId(url) {
    if (!url) return null;

    try {
        const parsed = new URL(url);

        // youtu.be/<id>
        if (parsed.hostname.includes('youtu.be')) {
            return parsed.pathname.slice(1);
        }

        // youtube.com/watch?v=<id>
        if (parsed.searchParams.get('v')) {
            return parsed.searchParams.get('v');
        }

        // youtube.com/embed/<id> OR /shorts/<id> OR /live/<id>
        const pathMatch = parsed.pathname.match(/\/(embed|shorts|live)\/([a-zA-Z0-9_-]{11})/);
        if (pathMatch) return pathMatch[2];

        return null;
    } catch {
        return null;
    }
}

const TYPE_CONFIG = {
    video: { icon: Play, color: 'from-rose-500 to-pink-500', label: 'Video' },
    audio: { icon: Headphones, color: 'from-violet-500 to-purple-500', label: 'Audio' },
    article: { icon: FileText, color: 'from-sky-500 to-blue-500', label: 'Article' },
    exercise: { icon: Dumbbell, color: 'from-emerald-500 to-teal-500', label: 'Exercise' },
    infographic: { icon: Image, color: 'from-amber-500 to-orange-500', label: 'Infographic' },
};

const SEVERITY_COLORS = {
    minimal: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/20',
    mild: 'bg-sky-500/15 text-sky-400 border-sky-500/20',
    moderate: 'bg-amber-500/15 text-amber-400 border-amber-500/20',
    moderately_severe: 'bg-orange-500/15 text-orange-400 border-orange-500/20',
    severe: 'bg-rose-500/15 text-rose-400 border-rose-500/20',
};

export default function ResourcesPage() {
    const navigate = useNavigate();
    const { user } = useAuth();

    const [resources, setResources] = useState([]);
    const [recommended, setRecommended] = useState([]);
    const [loading, setLoading] = useState(true);
    const [total, setTotal] = useState(0);

    // Filters
    const [searchQuery, setSearchQuery] = useState('');
    const [activeType, setActiveType] = useState('');
    const [activeSort, setActiveSort] = useState('');
    const [activeTab, setActiveTab] = useState('all'); // all | recommended | saved

    // Video player modal
    const [playingVideo, setPlayingVideo] = useState(null);

    // Like/Save tracking (local optimistic state)
    const [likedIds, setLikedIds] = useState(new Set());
    const [savedIds, setSavedIds] = useState(new Set());

    useEffect(() => {
        loadResources();
        loadRecommended();
    }, []);

    useEffect(() => {
        if (activeTab === 'all') {
            loadResources();
        } else if (activeTab === 'saved') {
            loadSaved();
        }
    }, [activeType, activeSort, searchQuery, activeTab]);

    const loadResources = async () => {
        setLoading(true);
        try {
            const params = { limit: 50 };
            if (activeType) params.type = activeType;
            if (activeSort) params.sort = activeSort;
            if (searchQuery) params.search = searchQuery;

            const res = await getAllResources(params);
            const data = res.data?.data;
            setResources(data?.resources || []);
            setTotal(data?.total || 0);
        } catch {
            toast.error('Failed to load resources');
        } finally {
            setLoading(false);
        }
    };

    const loadRecommended = async () => {
        try {
            const res = await getRecommendedResources({ limit: 10 });
            setRecommended(res.data?.data?.resources || []);
        } catch { /* ok */ }
    };

    const loadSaved = async () => {
        setLoading(true);
        try {
            const res = await getSavedResources({ limit: 50 });
            const data = res.data?.data;
            setResources(data?.resources || []);
            setTotal(data?.total || 0);

            // Mark all loaded as saved
            const ids = new Set(data?.resources?.map(r => r._id));
            setSavedIds(prev => new Set([...prev, ...ids]));
        } catch {
            toast.error('Failed to load saved resources');
        } finally {
            setLoading(false);
        }
    };

    const handleLike = async (e, resourceId) => {
        e.stopPropagation();
        try {
            const res = await toggleLike(resourceId);
            const { liked, like_count } = res.data?.data;

            setLikedIds(prev => {
                const next = new Set(prev);
                liked ? next.add(resourceId) : next.delete(resourceId);
                return next;
            });

            // Update count in local state
            setResources(prev => prev.map(r => r._id === resourceId ? { ...r, like_count } : r));
            setRecommended(prev => prev.map(r => r._id === resourceId ? { ...r, like_count } : r));
        } catch {
            toast.error('Failed to like');
        }
    };

    const handleSave = async (e, resourceId) => {
        e.stopPropagation();
        try {
            const res = await toggleSave(resourceId);
            const { saved, save_count } = res.data?.data;

            setSavedIds(prev => {
                const next = new Set(prev);
                saved ? next.add(resourceId) : next.delete(resourceId);
                return next;
            });

            setResources(prev => prev.map(r => r._id === resourceId ? { ...r, save_count } : r));
            setRecommended(prev => prev.map(r => r._id === resourceId ? { ...r, save_count } : r));
            toast.success(saved ? 'Bookmarked!' : 'Removed bookmark');
        } catch {
            toast.error('Failed to save');
        }
    };

    const handleCardClick = (resource) => {
        const ytId = extractYouTubeId(resource.url);

        // ✅ FIX: Don't depend on resource.type
        if (ytId) {
            setPlayingVideo({ ...resource, ytId });
            incrementViewCount(resource._id).catch(() => { });
        } else {
            incrementViewCount(resource._id).catch(() => { });
            window.open(resource.url, '_blank', 'noopener,noreferrer');
        }
    };

    const handleDownload = (e, resource) => {
        e.stopPropagation();
        incrementViewCount(resource._id).catch(() => { });
        const content = [
            `MANAS Self-Help Resource`,
            `========================`,
            `Title: ${resource.title}`,
            `Type: ${resource.type}`,
            `Language: ${resource.language || 'en'}`,
            `Tags: ${(resource.tags || []).join(', ') || 'general'}`,
            `Target Severity: ${(resource.target_severity || []).join(', ') || 'all'}`,
            `URL: ${resource.url}`,
            ``,
            `Description:`,
            resource.description || 'No description provided.',
        ].join('\n');

        const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
        const dlUrl = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = dlUrl;
        link.download = `${(resource.title || 'resource').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.txt`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(dlUrl);
        toast.success('Resource guide downloaded');
    };

    const displayedResources = activeTab === 'recommended' ? recommended : resources;

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-950">
            {/* Navbar */}
            <nav className="border-b border-slate-800 bg-slate-950/80 backdrop-blur-xl sticky top-0 z-50">
                <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <button onClick={() => navigate('/student')} className="text-slate-400 hover:text-white p-1">
                            <ChevronLeft size={20} />
                        </button>
                        <Brain className="w-6 h-6 text-indigo-400" />
                        <span className="text-lg font-bold text-white">Resources</span>
                    </div>
                </div>
            </nav>

            <main className="max-w-6xl mx-auto px-6 py-8">
                {/* Header */}
                <div className="mb-8">
                    <h1 className="text-3xl font-bold text-white mb-2">Mental Health Resources 📚</h1>
                    <p className="text-slate-400">Articles, videos, exercises & tools curated for your wellbeing.</p>
                </div>

                {/* Search & Filters Bar */}
                <div className="mb-6 space-y-4">
                    {/* Search */}
                    <div className="relative">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Search resources..."
                            className="w-full bg-slate-900/60 border border-slate-800 rounded-xl pl-12 pr-4 py-3 text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all"
                        />
                        {searchQuery && (
                            <button onClick={() => setSearchQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white">
                                <X size={18} />
                            </button>
                        )}
                    </div>

                    {/* Tabs + Filters Row */}
                    <div className="flex flex-wrap gap-3 items-center justify-between">
                        {/* Tabs */}
                        <div className="flex items-center gap-1 bg-slate-900/60 border border-slate-800 rounded-xl p-1">
                            {[
                                { key: 'all', label: 'All' },
                                { key: 'recommended', label: '✨ For You' },
                                { key: 'saved', label: '🔖 Saved' },
                            ].map(tab => (
                                <button key={tab.key} onClick={() => setActiveTab(tab.key)}
                                    className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === tab.key ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'
                                        }`}>
                                    {tab.label}
                                </button>
                            ))}
                        </div>

                        {/* Type Filter + Sort */}
                        <div className="flex items-center gap-2">
                            <select value={activeType} onChange={e => setActiveType(e.target.value)}
                                className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-1 focus:ring-indigo-500">
                                <option value="">All Types</option>
                                <option value="video">🎬 Video</option>
                                <option value="article">📄 Article</option>
                                <option value="exercise">💪 Exercise</option>
                                <option value="audio">🎧 Audio</option>
                                <option value="infographic">🖼️ Infographic</option>
                            </select>
                            <select value={activeSort} onChange={e => setActiveSort(e.target.value)}
                                className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-1 focus:ring-indigo-500">
                                <option value="">Newest</option>
                                <option value="popular">Most Liked</option>
                                <option value="views">Most Viewed</option>
                                <option value="oldest">Oldest</option>
                            </select>
                        </div>
                    </div>
                </div>

                {/* Recommended Banner (only in "For You" tab) */}
                {activeTab === 'recommended' && recommended.length > 0 && (
                    <div className="mb-6 bg-gradient-to-r from-indigo-600/10 to-violet-600/10 border border-indigo-500/20 rounded-2xl p-5 flex items-center gap-3">
                        <Sparkles className="w-6 h-6 text-indigo-400 shrink-0" />
                        <div>
                            <h3 className="text-white font-semibold">Personalized for you</h3>
                            <p className="text-xs text-slate-400">Based on your PHQ-9 score ({user?.latest_phq_score ?? 'N/A'}) — {user?.latest_phq_severity || 'unknown'} severity</p>
                        </div>
                    </div>
                )}

                {/* Resource Grid */}
                {loading ? (
                    <div className="flex justify-center py-20">
                        <Loader2 className="w-10 h-10 text-indigo-500 animate-spin" />
                    </div>
                ) : displayedResources.length === 0 ? (
                    <div className="text-center py-20">
                        <FileText className="w-16 h-16 text-slate-700 mx-auto mb-4" />
                        <p className="text-slate-400 text-lg">No resources found.</p>
                        {activeTab === 'saved' && <p className="text-slate-500 text-sm mt-1">Bookmark resources to see them here.</p>}
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                        {displayedResources.map(resource => (
                            <ResourceCard
                                key={resource._id}
                                resource={resource}
                                liked={likedIds.has(resource._id)}
                                saved={savedIds.has(resource._id)}
                                onLike={handleLike}
                                onSave={handleSave}
                                onDownload={handleDownload}
                                onClick={handleCardClick}
                            />
                        ))}
                    </div>
                )}

                {/* Total count */}
                {!loading && activeTab !== 'recommended' && (
                    <p className="text-center text-slate-500 text-sm mt-6">{total} resource{total !== 1 ? 's' : ''} found</p>
                )}
            </main>

            {/* ─── Video Player Modal ─── */}
            {playingVideo && (
                <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-[100] flex items-center justify-center p-4" onClick={() => setPlayingVideo(null)}>
                    <div className="w-full max-w-3xl" onClick={e => e.stopPropagation()}>
                        <div className="flex justify-between items-center mb-3">
                            <h3 className="text-white font-semibold text-lg truncate pr-4">{playingVideo.title}</h3>
                            <button onClick={() => setPlayingVideo(null)} className="text-slate-400 hover:text-white bg-slate-800 p-2 rounded-full">
                                <X size={20} />
                            </button>
                        </div>
                        <div className="relative w-full rounded-2xl overflow-hidden bg-black" style={{ paddingBottom: '56.25%' }}>
                            <iframe
                                className="absolute inset-0 w-full h-full"
                                src={`https://www.youtube.com/embed/${playingVideo.ytId}?autoplay=1&rel=0`}
                                title={playingVideo.title}
                                frameBorder="0"
                                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                allowFullScreen
                            />
                        </div>
                        {playingVideo.description && (
                            <p className="text-slate-400 text-sm mt-3 line-clamp-2">{playingVideo.description}</p>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}


// ─── Resource Card Component ───
function ResourceCard({ resource, liked, saved, onLike, onSave, onDownload, onClick }) {
    const typeConf = TYPE_CONFIG[resource.type] || TYPE_CONFIG.article;
    const TypeIcon = typeConf.icon;
    const ytId = extractYouTubeId(resource.url);
    const isVideo = resource.type === 'video' && ytId;

    return (
        <div
            onClick={() => onClick(resource)}
            className="group bg-slate-900/60 border border-slate-800 rounded-2xl overflow-hidden cursor-pointer hover:border-slate-700 transition-all duration-300 hover:shadow-xl hover:shadow-indigo-500/5 flex flex-col"
        >
            {/* Thumbnail / Video Preview */}
            <div className="relative h-44 bg-slate-800 overflow-hidden">
                {isVideo ? (
                    <>
                        <img
                            src={resource.thumbnail_url || `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`}
                            alt={resource.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                        {/* Play overlay */}
                        <div className="absolute inset-0 bg-black/30 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                            <div className="w-14 h-14 bg-white/90 rounded-full flex items-center justify-center shadow-xl">
                                <Play className="w-7 h-7 text-slate-900 ml-1" />
                            </div>
                        </div>
                    </>
                ) : resource.thumbnail_url ? (
                    <img
                        src={resource.thumbnail_url}
                        alt={resource.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                ) : (
                    <div className={`w-full h-full bg-gradient-to-br ${typeConf.color} flex items-center justify-center opacity-80`}>
                        <TypeIcon className="w-16 h-16 text-white/50" />
                    </div>
                )}

                {/* Type badge */}
                <span className={`absolute top-3 left-3 bg-gradient-to-r ${typeConf.color} text-white text-[10px] font-bold uppercase px-2.5 py-1 rounded-full tracking-wider shadow-lg`}>
                    {typeConf.label}
                </span>

                {/* Duration */}
                {resource.duration_mins && (
                    <span className="absolute bottom-3 right-3 bg-black/70 backdrop-blur-sm text-white text-[11px] px-2.5 py-1 rounded-lg flex items-center gap-1">
                        <Clock size={12} /> {resource.duration_mins} min
                    </span>
                )}
            </div>

            {/* Content */}
            <div className="p-4 flex-1 flex flex-col">
                <h3 className="text-white font-semibold leading-snug mb-1.5 line-clamp-2 group-hover:text-indigo-300 transition-colors">
                    {resource.title}
                </h3>

                {resource.description && (
                    <p className="text-slate-400 text-xs leading-relaxed line-clamp-2 mb-3">{resource.description}</p>
                )}

                {/* Tags */}
                {resource.tags?.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mb-3">
                        {resource.tags.slice(0, 3).map(tag => (
                            <span key={tag} className="text-[10px] bg-slate-800 text-slate-400 px-2 py-0.5 rounded-full border border-slate-700">
                                #{tag}
                            </span>
                        ))}
                        {resource.tags.length > 3 && (
                            <span className="text-[10px] text-slate-500">+{resource.tags.length - 3}</span>
                        )}
                    </div>
                )}

                {/* Severity badges */}
                {resource.target_severity?.length > 0 && (
                    <div className="flex flex-wrap gap-1 mb-3">
                        {resource.target_severity.map(sev => (
                            <span key={sev} className={`text-[9px] px-2 py-0.5 rounded-full border font-medium ${SEVERITY_COLORS[sev] || 'bg-slate-800 text-slate-400 border-slate-700'}`}>
                                {sev}
                            </span>
                        ))}
                    </div>
                )}

                {/* Footer: Stats + Actions */}
                <div className="mt-auto pt-3 border-t border-slate-800/50 flex items-center justify-between">
                    <div className="flex items-center gap-3 text-slate-500 text-xs">
                        <span className="flex items-center gap-1"><Eye size={13} /> {resource.view_count || 0}</span>
                        <span className="flex items-center gap-1"><Heart size={13} /> {resource.like_count || 0}</span>
                    </div>

                    <div className="flex items-center gap-1">
                        <button
                            onClick={(e) => onLike(e, resource._id)}
                            className={`p-1.5 rounded-lg transition-all ${liked ? 'text-rose-400 bg-rose-500/10' : 'text-slate-500 hover:text-rose-400 hover:bg-rose-500/10'}`}
                            title="Like"
                        >
                            <Heart size={16} fill={liked ? 'currentColor' : 'none'} />
                        </button>
                        <button
                            onClick={(e) => onSave(e, resource._id)}
                            className={`p-1.5 rounded-lg transition-all ${saved ? 'text-indigo-400 bg-indigo-500/10' : 'text-slate-500 hover:text-indigo-400 hover:bg-indigo-500/10'}`}
                            title="Bookmark"
                        >
                            <Bookmark size={16} fill={saved ? 'currentColor' : 'none'} />
                        </button>
                        <button
                            onClick={(e) => onDownload(e, resource)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-400 hover:bg-emerald-500/10 transition-all"
                            title="Download guide"
                        >
                            <Download size={16} />
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
