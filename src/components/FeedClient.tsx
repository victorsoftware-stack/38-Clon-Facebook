"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Bookmark, ShieldAlert, UserPlus, Users, UsersRound } from "lucide-react";
import { useApp } from "./AppProviders";
import { Avatar } from "./Avatar";
import { PostComposer } from "./PostComposer";
import { PostCard } from "./PostCard";
import type { PostDTO, UserSummary } from "@/types/social";

export function FeedClient({
  initialPosts,
  initialCursor,
  suggestions,
}: {
  initialPosts: PostDTO[];
  initialCursor: string | null;
  suggestions: UserSummary[];
}) {
  const { user, dict } = useApp();
  const [tab, setTab] = useState<"all" | "friends" | "groups">("all");
  const [posts, setPosts] = useState<PostDTO[]>(initialPosts);
  const [cursor, setCursor] = useState<string | null>(initialCursor);
  const [loading, setLoading] = useState(false);
  const [sentRequests, setSentRequests] = useState<Set<string>>(new Set());

  const loadTab = async (nextTab: "all" | "friends" | "groups") => {
    setTab(nextTab);
    setLoading(true);
    try {
      const res = await fetch(`/api/posts?tab=${nextTab}`, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setPosts(data.items ?? []);
        setCursor(data.nextCursor ?? null);
      }
    } finally {
      setLoading(false);
    }
  };

  const loadMore = async () => {
    if (!cursor || loading) return;
    setLoading(true);
    try {
      const res = await fetch(
        `/api/posts?tab=${tab}&cursor=${encodeURIComponent(cursor)}`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const data = await res.json();
        const incoming: PostDTO[] = data.items ?? [];
        setPosts((prev) => {
          const seen = new Set(prev.map((p) => p.id));
          return [...prev, ...incoming.filter((p) => !seen.has(p.id))];
        });
        setCursor(data.nextCursor ?? null);
      }
    } finally {
      setLoading(false);
    }
  };

  const sendFriendRequest = async (targetUserId: string) => {
    if (!user) return;
    const res = await fetch("/api/friends", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ targetUserId, action: "send" }),
    });
    if (res.ok) {
      setSentRequests((prev) => new Set([...prev, targetUserId]));
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-3 sm:px-4 pt-5 grid grid-cols-1 lg:grid-cols-[260px_minmax(0,680px)_280px] justify-between gap-6">
      {/* Left Navigation Rail */}
      <aside className="hidden lg:block sticky top-20 self-start space-y-1">
        {user && (
          <Link
            href={`/profile/${user.username}`}
            className="flex items-center gap-3 p-2.5 rounded-xl hover:bg-[var(--bg-hover)] transition-colors font-semibold text-sm"
          >
            <Avatar src={user.avatarUrl} name={user.displayName} size={36} />
            <span className="truncate">{user.displayName}</span>
          </Link>
        )}
        <Link
          href="/friends"
          className="flex items-center gap-3 p-2.5 rounded-xl hover:bg-[var(--bg-hover)] transition-colors font-medium text-sm"
        >
          <span className="w-9 h-9 rounded-full bg-[#1877F2]/10 text-[#1877F2] flex items-center justify-center">
            <Users className="w-5 h-5" />
          </span>
          <span>{dict.nav.friends}</span>
        </Link>
        <Link
          href="/groups"
          className="flex items-center gap-3 p-2.5 rounded-xl hover:bg-[var(--bg-hover)] transition-colors font-medium text-sm"
        >
          <span className="w-9 h-9 rounded-full bg-[#45BD62]/15 text-[#45BD62] flex items-center justify-center">
            <UsersRound className="w-5 h-5" />
          </span>
          <span>{dict.nav.groups}</span>
        </Link>
        <Link
          href="/saved"
          className="flex items-center gap-3 p-2.5 rounded-xl hover:bg-[var(--bg-hover)] transition-colors font-medium text-sm"
        >
          <span className="w-9 h-9 rounded-full bg-[#F33E58]/10 text-[#F33E58] flex items-center justify-center">
            <Bookmark className="w-5 h-5" />
          </span>
          <span>{dict.nav.saved}</span>
        </Link>
        {user && (user.role === "admin" || user.role === "moderator") && (
          <Link
            href="/moderation"
            className="flex items-center gap-3 p-2.5 rounded-xl hover:bg-[var(--bg-hover)] transition-colors font-medium text-sm"
          >
            <span className="w-9 h-9 rounded-full bg-[#E9710F]/15 text-[#E9710F] flex items-center justify-center">
              <ShieldAlert className="w-5 h-5" />
            </span>
            <span>{dict.nav.moderation}</span>
          </Link>
        )}
      </aside>

      {/* Central Feed Column */}
      <section className="space-y-4 w-full max-w-[680px] mx-auto">
        {!user && (
          <div className="surface-card rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-[#1877F2]/10 to-transparent">
            <p className="text-sm font-medium">{dict.feed.loginBanner}</p>
            <div className="flex gap-2">
              <Link
                href="/login"
                className="px-4 py-1.5 rounded-lg text-sm font-semibold border border-[#1877F2] text-[#1877F2] hover:bg-[#1877F2]/10"
              >
                {dict.nav.login}
              </Link>
              <Link
                href="/register"
                className="px-4 py-1.5 rounded-lg text-sm font-semibold bg-[#1877F2] text-white hover:bg-[#166FE5]"
              >
                {dict.nav.register}
              </Link>
            </div>
          </div>
        )}

        <PostComposer onCreated={(p) => setPosts((prev) => [p, ...prev])} />

        {/* Feed Filter Tabs */}
        <div className="surface-card rounded-xl p-1.5 grid grid-cols-3 gap-1">
          {(["all", "friends", "groups"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => loadTab(t)}
              className={`py-2 rounded-lg text-sm font-semibold transition-colors ${
                tab === t
                  ? "bg-[#1877F2]/10 text-[#1877F2] dark:text-[#4599FF]"
                  : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
              }`}
            >
              {t === "all"
                ? dict.feed.tabAll
                : t === "friends"
                  ? dict.feed.tabFriends
                  : dict.feed.tabGroups}
            </button>
          ))}
        </div>

        {/* Posts List */}
        {loading && posts.length === 0 ? (
          <div className="surface-card rounded-xl p-8 text-center text-sm text-[var(--text-secondary)]">
            {dict.common.loading}
          </div>
        ) : posts.length === 0 ? (
          <div className="surface-card rounded-xl p-8 text-center space-y-1">
            <h3 className="font-bold">{dict.feed.emptyTitle}</h3>
            <p className="text-sm text-[var(--text-secondary)]">
              {dict.feed.emptySubtitle}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {posts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                onDeleted={(id) =>
                  setPosts((prev) => prev.filter((p) => p.id !== id))
                }
                onShared={(np) => setPosts((prev) => [np, ...prev])}
              />
            ))}
          </div>
        )}

        {cursor && (
          <div className="flex justify-center pt-2 pb-4">
            <button
              type="button"
              onClick={loadMore}
              disabled={loading}
              className="surface-card px-6 py-2 rounded-xl text-sm font-semibold text-[#1877F2] hover:bg-[var(--bg-hover)] disabled:opacity-50"
            >
              {loading ? dict.common.loading : dict.feed.loadMore}
            </button>
          </div>
        )}
      </section>

      {/* Right Rail: Suggestions */}
      <aside className="hidden lg:block sticky top-20 self-start space-y-4">
        <div className="surface-card rounded-xl p-4 space-y-3">
          <h2 className="text-sm font-bold text-[var(--text-secondary)]">
            {dict.friends.suggestions}
          </h2>
          {suggestions.length === 0 ? (
            <p className="text-xs text-[var(--text-secondary)]">
              {dict.friends.noSuggestions}
            </p>
          ) : (
            <div className="space-y-3">
              {suggestions.map((s) => (
                <div key={s.id} className="flex items-center gap-2.5">
                  <Link href={`/profile/${s.username}`}>
                    <Avatar src={s.avatarUrl} name={s.displayName} size={36} />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/profile/${s.username}`}
                      className="text-sm font-semibold hover:underline block truncate"
                    >
                      {s.displayName}
                    </Link>
                    <p className="text-xs text-[var(--text-secondary)] truncate">
                      {s.mutualFriends
                        ? `${s.mutualFriends} ${dict.friends.mutualFriends}`
                        : `@${s.username}`}
                    </p>
                  </div>
                  {user && (
                    <button
                      type="button"
                      disabled={sentRequests.has(s.id)}
                      onClick={() => sendFriendRequest(s.id)}
                      aria-label={dict.friends.addFriend}
                      className="p-1.5 rounded-lg bg-[#1877F2]/10 text-[#1877F2] hover:bg-[#1877F2]/20 disabled:opacity-50"
                    >
                      <UserPlus className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
        <p className="text-[11px] text-[var(--text-secondary)] px-2">
          Comuna · Next.js · Neon PostgreSQL · OWASP
        </p>
      </aside>
    </div>
  );
}
