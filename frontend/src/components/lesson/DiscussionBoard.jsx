import { useState, useEffect, useCallback } from 'react';
import { ThumbsUp, Reply, Trash2, Pin, Send, Loader2, MessageSquare, ChevronDown, ChevronUp, GraduationCap } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/context/AuthContext';
import { API_BASE } from '@/lib/api';

const EMPTY_DISCUSSIONS = Object.freeze([]);

const api = async (url, opts = {}) => {
  const token = sessionStorage.getItem('auth_token');
  const res = await fetch(`${API_BASE}${url}`, {
    ...opts,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(opts.headers || {}),
    },
  });
  const d = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(d.error || `Error ${res.status}`);
  return d;
};

const timeAgo = (str) => {
  if (!str) return '';
  const diff = (Date.now() - new Date(str).getTime()) / 1000;
  if (diff < 60)    return 'just now';
  if (diff < 3600)  return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
};

const Avatar = ({ name, role, size = 'sm', zipMode = false }) => {
  const s = size === 'sm' ? 'h-8 w-8 text-xs' : 'h-10 w-10 text-sm';
  const colors = {
    instructor: 'bg-primary/10 text-primary border-primary/30',
    admin:      'bg-destructive/10 text-destructive border-destructive/30',
    superadmin: 'bg-destructive/10 text-destructive border-destructive/30',
    student:    'bg-muted text-muted-foreground border-border',
  };
  return (
    <div className={cn(zipMode && 'rav', zipMode && size === 'md' && 'md', zipMode && role === 'instructor' && 'ins', 'flex items-center justify-center rounded-full border-2 font-bold shrink-0', s, colors[role] || colors.student)}>
      {(name || 'U')[0].toUpperCase()}
    </div>
  );
};

function ReplyBox({ onSubmit, onCancel, isLoading, zipMode = false }) {
  const [text, setText] = useState('');
  const submit = (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    onSubmit(text.trim());
    setText('');
  };
  return (
    <form onSubmit={submit} className={cn("ml-11 mt-3 space-y-2", zipMode && "rb")}>
      <textarea id={zipMode ? "dtext" : undefined} value={text} onChange={e => setText(e.target.value)}
        placeholder="Write a reply…" rows={2}
        className={cn("w-full rounded-xl border border-input bg-background px-3 py-2 text-sm resize-none outline-none focus:ring-2 focus:ring-primary/20", zipMode && "rb-text")} />
      <div className={cn("flex gap-2 justify-end", zipMode && "br")}>
        <button type="button" onClick={onCancel}
          className={cn("text-xs text-muted-foreground hover:text-foreground px-3 py-1.5 rounded-lg hover:bg-muted transition-colors", zipMode && "cn")}>
          Cancel
        </button>
        <button type="submit" disabled={!text.trim() || isLoading}
          className={cn("flex items-center gap-1.5 text-xs font-bold bg-primary text-primary-foreground px-4 py-1.5 rounded-lg disabled:opacity-50 hover:bg-primary/90 transition-colors", zipMode && "sb")}>
          {isLoading ? <Loader2 className="h-3 w-3 animate-spin" /> : <Send className="h-3 w-3" />}
          Reply
        </button>
      </div>
    </form>
  );
}

function DiscussionPost({ post, courseId, lessonId, user, onDelete, onReply, readOnly = false, zipMode = false }) {
  const [showReplies, setShowReplies]   = useState(false);
  const [showReplyBox, setShowReplyBox] = useState(false);
  const [replyLoading, setReplyLoading] = useState(false);
  const [upvotes, setUpvotes]           = useState(post.upvotes || 0);
  const [upvoted, setUpvoted]           = useState(false);
  const [localReplies, setLocalReplies] = useState(post.replies || []);

  const isInstructor = ['instructor','admin','superadmin'].includes(post.user_role);

  const handleUpvote = async () => {
    if (upvoted) return;
    try {
      const d = await api(`/api/courses/${courseId}/lessons/${lessonId}/discussions/${post.id}/upvote`, { method:'POST' });
      setUpvotes(d.upvotes); setUpvoted(true);
    } catch {}
  };

  const handleReply = async (text) => {
    setReplyLoading(true);
    const reply = await onReply(post.id, text);
    if (reply) { setLocalReplies(prev => [...prev, reply]); setShowReplies(true); }
    setReplyLoading(false);
    setShowReplyBox(false);
  };

  const canDelete = post.user_id === user?.id || ['admin','superadmin','instructor'].includes(user?.role);

  return (
    <div className={cn(zipMode && 'rp', 'rounded-xl border p-4 transition-all', post.is_pinned ? 'border-primary/30 bg-primary/5' : 'border-border bg-card')}>
      {post.is_pinned && (
        <div className="flex items-center gap-1.5 text-3xs font-bold text-primary uppercase tracking-widest mb-3">
          <Pin className="h-3 w-3" /> Pinned
        </div>
      )}
      <div className={cn("flex gap-3", zipMode && "rd-fr")}>
        <Avatar name={post.user_name} role={post.user_role} zipMode={zipMode} />
        <div className={cn("flex-1 min-w-0", zipMode && "rp-c")}>
          <div className={cn("flex items-center gap-2 mb-1 flex-wrap", zipMode && "rp-m")}>
            <b className={cn("font-bold text-sm", zipMode && "rp-name")}>{post.user_name}</b>
            {isInstructor && (
              <span className={cn("flex items-center gap-0.5 text-3xs font-bold bg-primary/10 text-primary px-1.5 py-0.5 rounded-full uppercase", zipMode && "rp-badge")}>
                <GraduationCap className="h-2.5 w-2.5" />
                {post.user_role === 'instructor' ? 'Instructor' : 'Staff'}
              </span>
            )}
            <span className={cn("text-2xs text-muted-foreground", zipMode && "rp-t")}>{timeAgo(post.created_at)}</span>
          </div>
          <p className={cn("text-sm text-foreground/90 leading-relaxed whitespace-pre-wrap break-words", zipMode && "rp-txt")}>{post.content}</p>
          <div className={cn("flex items-center gap-2 mt-3 flex-wrap", zipMode && "rp-act")}>
            {!readOnly && <button onClick={handleUpvote}
              className={cn('flex items-center gap-1.5 text-xs font-medium rounded-lg px-2.5 py-1 transition-all',
                upvoted ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-muted', zipMode && upvoted && 'lk')}>
              <ThumbsUp className="h-3.5 w-3.5" />
              {upvotes > 0 && <span>{upvotes}</span>}
              <span>{upvoted ? 'Liked' : 'Like'}</span>
            </button>}
            {!readOnly && user && (
              <button onClick={() => setShowReplyBox(!showReplyBox)}
                className={cn("flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:bg-muted rounded-lg px-2.5 py-1 transition-all", zipMode && "tg")}>
                <Reply className="h-3.5 w-3.5" /> Reply
              </button>
            )}
            {localReplies.length > 0 && (
              <button onClick={() => setShowReplies(!showReplies)}
                className={cn("flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors", zipMode && "tg")}>
                {showReplies ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                {localReplies.length} {localReplies.length === 1 ? 'reply' : 'replies'}
              </button>
            )}
            {!readOnly && canDelete && (
              <button onClick={() => onDelete(post.id)}
                className={cn("flex items-center gap-1 text-xs text-muted-foreground hover:text-destructive transition-colors ml-auto", zipMode && "del")}>
                <Trash2 className="h-3 w-3" />
              </button>
            )}
          </div>
          {!readOnly && showReplyBox && <ReplyBox onSubmit={handleReply} onCancel={() => setShowReplyBox(false)} isLoading={replyLoading} zipMode={zipMode} />}
          {showReplies && localReplies.length > 0 && (
            <div className={cn("mt-4 space-y-3 border-l-2 border-border pl-4", zipMode && "rp-reps")}>
              {localReplies.map(reply => (
                <div key={reply.id} className={cn("flex gap-3", zipMode && "rp-rep")}>
                  <Avatar name={reply.user_name} role={reply.user_role} size="sm" zipMode={zipMode} />
                  <div className={cn("flex-1 min-w-0", zipMode && "rp-c")}>
                    <div className={cn("flex items-center gap-2 mb-1 flex-wrap", zipMode && "rp-m")}>
                      <b className={cn("font-bold text-sm", zipMode && "rp-name")}>{reply.user_name}</b>
                      {['instructor','admin','superadmin'].includes(reply.user_role) && (
                        <span className={cn("text-3xs font-bold bg-primary/10 text-primary px-1.5 py-0.5 rounded-full uppercase", zipMode && "rp-badge")}>
                          {reply.user_role === 'instructor' ? 'Instructor' : 'Staff'}
                        </span>
                      )}
                      <span className={cn("text-2xs text-muted-foreground", zipMode && "rp-t")}>{timeAgo(reply.created_at)}</span>
                    </div>
                    <p className={cn("text-sm text-foreground/90 leading-relaxed whitespace-pre-wrap", zipMode && "rp-txt")}>{reply.content}</p>
                    {!readOnly && (reply.user_id === user?.id || ['admin','superadmin','instructor'].includes(user?.role)) && (
                      <button onClick={() => onDelete(reply.id)}
                        className={cn("mt-1 flex items-center gap-1 text-xs text-muted-foreground hover:text-destructive transition-colors", zipMode && "del2")}>
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function DiscussionBoard({ courseId, lessonId, readOnly = false, initialPosts = EMPTY_DISCUSSIONS, layoutVariant = 'default' }) {
  const zipMode = layoutVariant === 'zip-welcome';
  const { user, isAuthenticated } = useAuth();
  const [posts, setPosts]   = useState(() => (readOnly ? initialPosts : []));
  const [loading, setLoading] = useState(true);
  const [posting, setPosting] = useState(false);
  const [text, setText]       = useState('');
  const [error, setError]     = useState('');

  const load = useCallback(async () => {
    if (!courseId || !lessonId) return;
    setLoading(true);
    try {
      const d = await api(`/api/courses/${courseId}/lessons/${lessonId}/discussions`);
      setPosts(d.discussions || []);
    } catch (e) { setError(e.message); }
    setLoading(false);
  }, [courseId, lessonId]);

  useEffect(() => {
    if (!readOnly) load();
    else { setPosts(Array.isArray(initialPosts) ? initialPosts : []); setLoading(false); }
  }, [load, readOnly, initialPosts]);

  const handlePost = async (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    setPosting(true); setError('');
    try {
      const d = await api(`/api/courses/${courseId}/lessons/${lessonId}/discussions`, {
        method: 'POST', body: JSON.stringify({ content: text.trim() }),
      });
      setPosts(prev => [{ ...d.discussion, replies: [] }, ...prev]);
      setText('');
    } catch (e) { setError(e.message); }
    setPosting(false);
  };

  const handleReply = async (parentId, content) => {
    try {
      const d = await api(`/api/courses/${courseId}/lessons/${lessonId}/discussions`, {
        method: 'POST', body: JSON.stringify({ content, parent_id: parentId }),
      });
      return d.discussion;
    } catch (e) { setError(e.message); return null; }
  };

  const handleDelete = async (postId) => {
    try {
      await api(`/api/courses/${courseId}/lessons/${lessonId}/discussions/${postId}`, { method:'DELETE' });
      setPosts(prev => prev
        .filter(p => p.id !== postId)
        .map(p => ({ ...p, replies: (p.replies || []).filter(r => r.id !== postId) }))
      );
    } catch (e) { setError(e.message); }
  };

  const totalCount = posts.length + posts.reduce((a, p) => a + (p.replies?.length || 0), 0);

  return (
    <div className={cn("space-y-6", zipMode && "rd")}>
      <div className={cn("flex items-center justify-between", zipMode && "rd-h")}>
        <h3 className="font-bold text-lg flex items-center gap-2">
          <MessageSquare className="h-5 w-5 text-primary" />
          Discussion
          {totalCount > 0 && <span id={zipMode ? "dcount" : undefined} className="text-sm font-normal text-muted-foreground ml-1">({totalCount})</span>}
        </h3>
      </div>

      {!readOnly && isAuthenticated ? (
        <form onSubmit={handlePost} className={cn("space-y-3", zipMode && "rd-form")}>
          <div className={cn("flex gap-3", zipMode && "rd-fr")}>
            <Avatar name={user?.name} role={user?.role} size="md" zipMode={zipMode} />
            <textarea id={zipMode ? "dtext" : undefined} value={text} onChange={e => setText(e.target.value)}
              placeholder="Ask a question or share your thoughts about this lesson…"
              rows={3} maxLength={2000}
              className={cn("flex-1 rounded-xl border border-input bg-background px-4 py-3 text-sm resize-none outline-none focus:ring-2 focus:ring-primary/20 transition-all", zipMode && "rd-textarea")} />
          </div>
          {error && <p className={cn("text-xs text-destructive ml-11", zipMode && "rd-error")}>{error}</p>}
          <div className={cn("flex items-center justify-between ml-11", zipMode && "rd-fb")}>
            <span id={zipMode ? "dlen" : undefined} className="text-xs text-muted-foreground">{text.length}/2000</span>
            <button id={zipMode ? "dpost" : undefined} type="submit" disabled={!text.trim() || posting}
              className="flex items-center gap-2 bg-primary text-primary-foreground font-bold px-5 py-2 rounded-xl text-sm disabled:opacity-50 hover:bg-primary/90 transition-all active:scale-95">
              {posting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              Post
            </button>
          </div>
        </form>
      ) : !readOnly ? (
        <div className="p-5 rounded-xl bg-muted/30 border border-border text-center">
          <p className="text-sm text-muted-foreground">
            <a href="/login" className="text-primary font-semibold hover:underline">Log in</a> and enroll in this course to join the discussion.
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-700 dark:text-amber-400">Instructor preview is read-only. Posting, replying, liking and deleting are disabled.</div>
      )}

      {loading ? (
        <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-primary/50" /></div>
      ) : posts.length === 0 ? (
        <div className={cn("text-center py-12 border border-dashed border-border rounded-xl", zipMode && "rd-empty")}>
          <MessageSquare className="h-10 w-10 text-muted-foreground/30 mx-auto mb-3" />
          <p className="font-semibold text-sm">No discussions yet</p>
          <p className="text-xs text-muted-foreground mt-1">Be the first to ask a question!</p>
        </div>
      ) : (
        <div className={cn("space-y-4 max-h-[700px] overflow-y-auto pr-2", zipMode && "rd-posts")}>
          {posts.map(post => (
            <DiscussionPost key={post.id} post={post} courseId={courseId} lessonId={lessonId}
              user={user} onDelete={handleDelete} onReply={handleReply} readOnly={readOnly} zipMode={zipMode} />
          ))}
        </div>
      )}
    </div>
  );
}
