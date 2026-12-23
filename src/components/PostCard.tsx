"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Bookmark,
  Flag,
  Globe,
  Lock,
  MessageCircle,
  MoreHorizontal,
  Repeat2,
  Send,
  ThumbsUp,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { useApp } from "./AppProviders";
import { Avatar } from "./Avatar";
import { RichText } from "./RichText";
import { REACTION_META, REACTION_TYPES, type ReactionType } from "@/lib/constants";
import { formatRelativeTime } from "@/lib/i18n";
import type { CommentDTO, PostDTO, ReactionCounts } from "@/types/social";

export function PostCard({
  post,
  onDeleted,
  onShared,
}: {
  post: PostDTO;
  onDeleted?: (id: string) => void;
  onShared?: (newPost: PostDTO) => void;
}) {
  const { user, dict, locale } = useApp();
  const [reactionCounts, setReactionCounts] = useState<ReactionCounts>(
    post.reactionCounts
  );
  const [totalReactions, setTotalReactions] = useState(post.totalReactions);
  const [viewerReaction, setViewerReaction] = useState<ReactionType | null>(
    post.viewerReaction
  );
  const [pickerOpen, setPickerOpen] = useState(false);
  const [isSaved, setIsSaved] = useState(post.isSaved);
  const [menuOpen, setMenuOpen] = useState(false);

  const [commentsOpen, setCommentsOpen] = useState(false);
  const [comments, setComments] = useState<CommentDTO[]>([]);
  const [commentCount, setCommentCount] = useState(post.commentCount);
  const [loadingComments, setLoadingComments] = useState(false);
  const [newComment, setNewComment] = useState("");
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");

  const [shareOpen, setShareOpen] = useState(false);
  const [shareText, setShareText] = useState("");
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState("Contenido inapropiado");
  const [reportDone, setReportDone] = useState(false);

  const canDelete =
    user &&
    (user.id === post.author.id ||
      user.role === "admin" ||
      user.role === "moderator");

  const reactToPost = async (type: ReactionType) => {
    if (!user) return;
    setPickerOpen(false);
    const res = await fetch("/api/reactions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ targetType: "post", targetId: post.id, type }),
    });
    if (res.ok) {
      const data = await res.json();
      setReactionCounts(data.reactionCounts);
      setTotalReactions(data.totalReactions);
      setViewerReaction(data.viewerReaction);
    }
  };

  const toggleSave = async () => {
    if (!user) return;
    const res = await fetch(`/api/posts/${post.id}/save`, { method: "POST" });
    if (res.ok) {
      const data = await res.json();
      setIsSaved(data.saved);
    }
  };

  const deletePost = async () => {
    setMenuOpen(false);
    const res = await fetch(`/api/posts/${post.id}`, { method: "DELETE" });
    if (res.ok && onDeleted) onDeleted(post.id);
  };

  const loadComments = async () => {
    if (commentsOpen) {
      setCommentsOpen(false);
      return;
    }
    setCommentsOpen(true);
    setLoadingComments(true);
    try {
      const res = await fetch(`/api/comments?postId=${post.id}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        setComments(data.comments ?? []);
      }
    } finally {
      setLoadingComments(false);
    }
  };

  const submitComment = async (parentId?: string) => {
    const text = (parentId ? replyText : newComment).trim();
    if (!text || !user) return;
    const res = await fetch("/api/comments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ postId: post.id, parentId: parentId ?? null, content: text }),
    });
    if (res.ok) {
      const data = await res.json();
      const created: CommentDTO = data.comment;
      if (parentId) {
        setComments((prev) =>
          prev.map((c) =>
            c.id === parentId ? { ...c, replies: [...c.replies, created] } : c
          )
        );
        setReplyText("");
        setReplyingTo(null);
      } else {
        setComments((prev) => [...prev, created]);
        setNewComment("");
      }
      setCommentCount((n) => n + 1);
    }
  };

  const reactToComment = async (commentId: string, type: ReactionType) => {
    if (!user) return;
    const res = await fetch("/api/reactions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ targetType: "comment", targetId: commentId, type }),
    });
    if (res.ok) {
      const data = await res.json();
      setComments((prev) =>
        prev.map((c) => {
          if (c.id === commentId) {
            return {
              ...c,
              reactionCounts: data.reactionCounts,
              totalReactions: data.totalReactions,
              viewerReaction: data.viewerReaction,
            };
          }
          return {
            ...c,
            replies: c.replies.map((r) =>
              r.id === commentId
                ? {
                    ...r,
                    reactionCounts: data.reactionCounts,
                    totalReactions: data.totalReactions,
                    viewerReaction: data.viewerReaction,
                  }
                : r
            ),
          };
        })
      );
    }
  };

  const submitShare = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const res = await fetch("/api/posts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        content: shareText.trim(),
        audience: "public",
        sharedPostId: post.id,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      setShareOpen(false);
      setShareText("");
      if (onShared && data.post) onShared(data.post);
    }
  };

  const submitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const res = await fetch("/api/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetType: "post",
        targetId: post.id,
        reason: reportReason,
      }),
    });
    if (res.ok) {
      setReportDone(true);
      setTimeout(() => {
        setReportOpen(false);
        setReportDone(false);
      }, 1200);
    }
  };

  const topReactionEmojis = REACTION_TYPES.filter(
    (t) => (reactionCounts[t] ?? 0) > 0
  )
    .sort((a, b) => (reactionCounts[b] ?? 0) - (reactionCounts[a] ?? 0))
    .slice(0, 3);

  const activeMeta = viewerReaction ? REACTION_META[viewerReaction] : null;

  return (
    <article className="surface-card rounded-xl shadow-sm overflow-visible">
      {/* Header */}
      <div className="p-4 pb-2 flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link href={`/profile/${post.author.username}`}>
            <Avatar
              src={post.author.avatarUrl}
              name={post.author.displayName}
              size={40}
            />
          </Link>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1 text-sm">
              <Link
                href={`/profile/${post.author.username}`}
                className="font-bold hover:underline truncate"
              >
                {post.author.displayName}
              </Link>
              {post.group && (
                <span className="text-[var(--text-secondary)]">
                  ▸{" "}
                  <Link
                    href={`/groups/${post.group.slug}`}
                    className="font-semibold text-[var(--text-primary)] hover:underline"
                  >
                    {post.group.name}
                  </Link>
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
              <span>{formatRelativeTime(post.createdAt, locale)}</span>
              <span>·</span>
              {post.audience === "public" && (
                <span className="inline-flex items-center gap-0.5" title={dict.feed.audiencePublic}>
                  <Globe className="w-3.5 h-3.5" />
                </span>
              )}
              {post.audience === "friends" && (
                <span className="inline-flex items-center gap-0.5" title={dict.feed.audienceFriends}>
                  <Users className="w-3.5 h-3.5" />
                </span>
              )}
              {post.audience === "only_me" && (
                <span className="inline-flex items-center gap-0.5" title={dict.feed.audienceOnlyMe}>
                  <Lock className="w-3.5 h-3.5" />
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label="Opciones"
            className="w-8 h-8 rounded-full hover:bg-[var(--bg-hover)] flex items-center justify-center text-[var(--text-secondary)]"
          >
            <MoreHorizontal className="w-5 h-5" />
          </button>
          {menuOpen && (
            <div className="absolute right-0 mt-1 w-48 surface-card rounded-xl shadow-lg py-1 z-30">
              {user && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    toggleSave();
                  }}
                  className="w-full px-3 py-2 text-left text-sm flex items-center gap-2 hover:bg-[var(--bg-hover)]"
                >
                  <Bookmark className="w-4 h-4" />
                  <span>{isSaved ? dict.post.saved : dict.post.save}</span>
                </button>
              )}
              {user && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setReportOpen(true);
                  }}
                  className="w-full px-3 py-2 text-left text-sm flex items-center gap-2 hover:bg-[var(--bg-hover)]"
                >
                  <Flag className="w-4 h-4" />
                  <span>{dict.post.report}</span>
                </button>
              )}
              {canDelete && (
                <button
                  type="button"
                  onClick={deletePost}
                  className="w-full px-3 py-2 text-left text-sm text-[#E41E3F] flex items-center gap-2 hover:bg-[var(--bg-hover)]"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>{dict.post.delete}</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Content */}
      {post.content && (
        <div className="px-4 pb-3 text-[15px] leading-relaxed">
          <RichText text={post.content} />
        </div>
      )}

      {/* Media Grid */}
      {post.media.length > 0 && (
        <div
          className={`grid gap-0.5 bg-[var(--border-subtle)] ${
            post.media.length === 1 ? "grid-cols-1" : "grid-cols-2"
          }`}
        >
          {post.media.map((m) => (
            <img
              key={m.id}
              src={m.url}
              alt={m.alt || "Imagen de publicación"}
              className={`w-full object-cover ${
                post.media.length === 1 ? "max-h-[480px]" : "h-60 sm:h-72"
              }`}
            />
          ))}
        </div>
      )}

      {/* Shared Post Embed */}
      {post.sharedPost && (
        <div className="mx-4 mb-3 rounded-xl border border-[var(--border-subtle)] overflow-hidden bg-[var(--bg-canvas)]/50">
          <div className="p-3 flex items-center gap-2">
            <Avatar
              src={post.sharedPost.author.avatarUrl}
              name={post.sharedPost.author.displayName}
              size={28}
            />
            <div className="text-xs">
              <Link
                href={`/profile/${post.sharedPost.author.username}`}
                className="font-bold hover:underline"
              >
                {post.sharedPost.author.displayName}
              </Link>
              <span className="text-[var(--text-secondary)]">
                {" "}
                · {formatRelativeTime(post.sharedPost.createdAt, locale)}
              </span>
            </div>
          </div>
          {post.sharedPost.content && (
            <p className="px-3 pb-2 text-sm">
              <RichText text={post.sharedPost.content} />
            </p>
          )}
          {post.sharedPost.media[0] && (
            <img
              src={post.sharedPost.media[0].url}
              alt={post.sharedPost.media[0].alt}
              className="w-full max-h-72 object-cover"
            />
          )}
        </div>
      )}

      {/* Reaction & Comment Stats */}
      {(totalReactions > 0 || commentCount > 0) && (
        <div className="px-4 py-2 flex items-center justify-between text-xs text-[var(--text-secondary)]">
          <div className="flex items-center gap-1.5">
            {topReactionEmojis.length > 0 && (
              <span className="flex -space-x-1">
                {topReactionEmojis.map((t) => (
                  <span
                    key={t}
                    className="w-5 h-5 rounded-full bg-[var(--bg-card)] ring-1 ring-[var(--border-subtle)] flex items-center justify-center text-[11px]"
                  >
                    {REACTION_META[t].emoji}
                  </span>
                ))}
              </span>
            )}
            {totalReactions > 0 && <span>{totalReactions}</span>}
          </div>
          {commentCount > 0 && (
            <button
              type="button"
              onClick={loadComments}
              className="hover:underline"
            >
              {commentCount} {dict.post.commentsCount}
            </button>
          )}
        </div>
      )}

      {/* Action Bar */}
      <div className="mx-3 border-t border-[var(--border-subtle)] py-1 grid grid-cols-3 gap-1 relative">
        {/* Reaction button + hover picker */}
        <div
          className="relative"
          onMouseEnter={() => user && setPickerOpen(true)}
          onMouseLeave={() => setPickerOpen(false)}
        >
          {pickerOpen && (
            <div className="absolute bottom-full left-0 mb-1.5 surface-card rounded-full px-2 py-1.5 shadow-xl flex items-center gap-1 z-30">
              {REACTION_TYPES.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => reactToPost(t)}
                  title={locale === "en" ? REACTION_META[t].labelEn : REACTION_META[t].labelEs}
                  className="text-xl hover:scale-125 transition-transform px-1"
                >
                  {REACTION_META[t].emoji}
                </button>
              ))}
            </div>
          )}
          <button
            type="button"
            disabled={!user}
            onClick={() => reactToPost(viewerReaction ?? "like")}
            className={`w-full py-2 rounded-lg text-sm font-semibold flex items-center justify-center gap-1.5 hover:bg-[var(--bg-hover)] disabled:opacity-50 transition-colors ${
              activeMeta ? activeMeta.color : "text-[var(--text-secondary)]"
            }`}
          >
            {activeMeta ? (
              <span>{activeMeta.emoji}</span>
            ) : (
              <ThumbsUp className="w-4 h-4" />
            )}
            <span>
              {activeMeta
                ? locale === "en"
                  ? activeMeta.labelEn
                  : activeMeta.labelEs
                : dict.post.react}
            </span>
          </button>
        </div>

        <button
          type="button"
          onClick={loadComments}
          className="py-2 rounded-lg text-sm font-semibold text-[var(--text-secondary)] flex items-center justify-center gap-1.5 hover:bg-[var(--bg-hover)] transition-colors"
        >
          <MessageCircle className="w-4 h-4" />
          <span>{dict.post.comment}</span>
        </button>

        <button
          type="button"
          disabled={!user || post.audience !== "public" || Boolean(post.group?.visibility === "private")}
          onClick={() => setShareOpen(true)}
          title={post.audience !== "public" ? dict.post.shareOnlyPublic : dict.post.share}
          className="py-2 rounded-lg text-sm font-semibold text-[var(--text-secondary)] flex items-center justify-center gap-1.5 hover:bg-[var(--bg-hover)] disabled:opacity-40 transition-colors"
        >
          <Repeat2 className="w-4 h-4" />
          <span>{dict.post.share}</span>
        </button>
      </div>

      {/* Comments Thread */}
      {commentsOpen && (
        <div className="px-4 py-3 border-t border-[var(--border-subtle)] space-y-3 bg-[var(--bg-canvas)]/30 rounded-b-xl">
          {loadingComments ? (
            <p className="text-xs text-[var(--text-secondary)]">{dict.common.loading}</p>
          ) : (
            <div className="space-y-3">
              {comments.map((c) => (
                <div key={c.id} className="space-y-2">
                  <div className="flex items-start gap-2">
                    <Avatar src={c.author.avatarUrl} name={c.author.displayName} size={32} />
                    <div className="flex-1 min-w-0">
                      <div className="inline-block max-w-full bg-[var(--bg-canvas)] rounded-2xl px-3 py-2 text-sm">
                        <Link
                          href={`/profile/${c.author.username}`}
                          className="font-bold text-xs hover:underline block"
                        >
                          {c.author.displayName}
                        </Link>
                        <RichText text={c.content} />
                      </div>
                      <div className="flex items-center gap-3 mt-1 px-2 text-xs text-[var(--text-secondary)]">
                        <button
                          type="button"
                          onClick={() => reactToComment(c.id, "like")}
                          className={`font-semibold hover:underline ${
                            c.viewerReaction ? "text-[#1877F2]" : ""
                          }`}
                        >
                          {dict.post.react}
                          {c.totalReactions > 0 ? ` (${c.totalReactions})` : ""}
                        </button>
                        {user && (
                          <button
                            type="button"
                            onClick={() =>
                              setReplyingTo(replyingTo === c.id ? null : c.id)
                            }
                            className="font-semibold hover:underline"
                          >
                            {dict.post.reply}
                          </button>
                        )}
                        <span>{formatRelativeTime(c.createdAt, locale)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Replies (1 level) */}
                  {c.replies.length > 0 && (
                    <div className="ml-10 space-y-2 border-l-2 border-[var(--border-subtle)] pl-3">
                      {c.replies.map((r) => (
                        <div key={r.id} className="flex items-start gap-2">
                          <Avatar
                            src={r.author.avatarUrl}
                            name={r.author.displayName}
                            size={26}
                          />
                          <div className="min-w-0">
                            <div className="inline-block bg-[var(--bg-canvas)] rounded-2xl px-3 py-1.5 text-sm">
                              <Link
                                href={`/profile/${r.author.username}`}
                                className="font-bold text-xs hover:underline block"
                              >
                                {r.author.displayName}
                              </Link>
                              <RichText text={r.content} />
                            </div>
                            <div className="flex items-center gap-3 mt-0.5 px-2 text-[11px] text-[var(--text-secondary)]">
                              <button
                                type="button"
                                onClick={() => reactToComment(r.id, "like")}
                                className={`font-semibold hover:underline ${
                                  r.viewerReaction ? "text-[#1877F2]" : ""
                                }`}
                              >
                                {dict.post.react}
                                {r.totalReactions > 0 ? ` (${r.totalReactions})` : ""}
                              </button>
                              <span>{formatRelativeTime(r.createdAt, locale)}</span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {replyingTo === c.id && (
                    <div className="ml-10 flex items-center gap-2">
                      <input
                        type="text"
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && submitComment(c.id)}
                        placeholder={dict.post.writeReply}
                        className="flex-1 bg-[var(--bg-canvas)] rounded-full px-3 py-1.5 text-sm outline-none border border-[var(--border-subtle)] focus:border-[#1877F2]"
                      />
                      <button
                        type="button"
                        onClick={() => submitComment(c.id)}
                        className="w-8 h-8 rounded-full bg-[#1877F2] text-white flex items-center justify-center"
                        aria-label="Enviar respuesta"
                      >
                        <Send className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {user && (
            <div className="flex items-center gap-2 pt-1">
              <Avatar src={user.avatarUrl} name={user.displayName} size={32} />
              <input
                type="text"
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && submitComment()}
                placeholder={dict.post.writeComment}
                className="flex-1 bg-[var(--bg-canvas)] rounded-full px-3.5 py-2 text-sm outline-none border border-[var(--border-subtle)] focus:border-[#1877F2]"
              />
              <button
                type="button"
                onClick={() => submitComment()}
                disabled={!newComment.trim()}
                className="w-9 h-9 rounded-full bg-[#1877F2] text-white flex items-center justify-center disabled:opacity-40"
                aria-label="Enviar comentario"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Share Modal */}
      {shareOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={submitShare}
            className="surface-card rounded-xl w-full max-w-md p-4 shadow-2xl space-y-3"
          >
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-2">
              <h3 className="font-bold">{dict.post.shareModalTitle}</h3>
              <button type="button" onClick={() => setShareOpen(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <textarea
              value={shareText}
              onChange={(e) => setShareText(e.target.value)}
              placeholder={dict.post.sharePlaceholder}
              rows={3}
              className="w-full rounded-lg bg-[var(--bg-canvas)] p-3 text-sm outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShareOpen(false)}
                className="px-4 py-1.5 rounded-lg text-sm font-semibold hover:bg-[var(--bg-hover)]"
              >
                {dict.common.cancel}
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg text-sm font-semibold bg-[#1877F2] text-white hover:bg-[#166FE5]"
              >
                {dict.post.share}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Report Modal */}
      {reportOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={submitReport}
            className="surface-card rounded-xl w-full max-w-md p-4 shadow-2xl space-y-3"
          >
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-2">
              <h3 className="font-bold">{dict.moderation.reportTitle}</h3>
              <button type="button" onClick={() => setReportOpen(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            {reportDone ? (
              <p className="text-sm text-[#45BD62] font-semibold py-4 text-center">
                ✓ Reporte enviado a moderación
              </p>
            ) : (
              <>
                <select
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  className="w-full rounded-lg bg-[var(--bg-canvas)] p-2.5 text-sm outline-none"
                >
                  <option value="Contenido inapropiado">Contenido inapropiado</option>
                  <option value="Spam o fraude">Spam o fraude</option>
                  <option value="Acoso o discurso de odio">Acoso o discurso de odio</option>
                  <option value="Información falsa">Información falsa</option>
                </select>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setReportOpen(false)}
                    className="px-4 py-1.5 rounded-lg text-sm font-semibold hover:bg-[var(--bg-hover)]"
                  >
                    {dict.common.cancel}
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 rounded-lg text-sm font-semibold bg-[#E41E3F] text-white"
                  >
                    {dict.moderation.submitReport}
                  </button>
                </div>
              </>
            )}
          </form>
        </div>
      )}
    </article>
  );
}
