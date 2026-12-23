"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useApp } from "@/components/AppProviders";
import { Avatar } from "@/components/Avatar";
import type { UserSummary } from "@/types/social";

export default function FriendsPage() {
  const { user, dict } = useApp();
  const [data, setData] = useState<{
    friends: UserSummary[];
    incoming: UserSummary[];
    sent: UserSummary[];
    suggestions: UserSummary[];
    blocked: UserSummary[];
  }>({ friends: [], incoming: [], sent: [], suggestions: [], blocked: [] });
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/friends", { cache: "no-store" });
      if (res.ok) setData(await res.json());
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  const act = async (
    targetUserId: string,
    action: "send" | "accept" | "decline" | "cancel" | "unfriend"
  ) => {
    const res = await fetch("/api/friends", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ targetUserId, action }),
    });
    if (res.ok) load();
  };

  const unblock = async (targetUserId: string) => {
    const res = await fetch("/api/blocks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ targetUserId, action: "unblock" }),
    });
    if (res.ok) load();
  };

  if (!user) {
    return (
      <div className="max-w-xl mx-auto mt-10 surface-card rounded-xl p-8 text-center space-y-3">
        <p className="font-semibold">{dict.feed.loginBanner}</p>
        <Link
          href="/login"
          className="inline-block px-5 py-2 rounded-lg bg-[#1877F2] text-white text-sm font-semibold"
        >
          {dict.nav.login}
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 pt-6 space-y-6">
      <h1 className="text-2xl font-extrabold">{dict.friends.title}</h1>

      {loading ? (
        <p className="text-sm text-[var(--text-secondary)]">{dict.common.loading}</p>
      ) : (
        <>
          {/* Incoming requests */}
          <section className="space-y-3">
            <h2 className="text-lg font-bold">{dict.friends.requests}</h2>
            {data.incoming.length === 0 ? (
              <p className="text-sm text-[var(--text-secondary)]">
                {dict.friends.noRequests}
              </p>
            ) : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {data.incoming.map((u) => (
                  <div key={u.id} className="surface-card rounded-xl p-4 space-y-3">
                    <div className="flex items-center gap-3">
                      <Avatar src={u.avatarUrl} name={u.displayName} size={48} />
                      <div className="min-w-0">
                        <Link
                          href={`/profile/${u.username}`}
                          className="font-bold text-sm hover:underline block truncate"
                        >
                          {u.displayName}
                        </Link>
                        <p className="text-xs text-[var(--text-secondary)]">
                          {u.mutualFriends ?? 0} {dict.friends.mutualFriends}
                        </p>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => act(u.id, "accept")}
                        className="flex-1 py-1.5 rounded-lg bg-[#1877F2] text-white text-sm font-semibold"
                      >
                        {dict.friends.accept}
                      </button>
                      <button
                        type="button"
                        onClick={() => act(u.id, "decline")}
                        className="flex-1 py-1.5 rounded-lg bg-[var(--bg-canvas)] text-sm font-semibold"
                      >
                        {dict.friends.decline}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Suggestions */}
          <section className="space-y-3">
            <h2 className="text-lg font-bold">{dict.friends.suggestions}</h2>
            {data.suggestions.length === 0 ? (
              <p className="text-sm text-[var(--text-secondary)]">
                {dict.friends.noSuggestions}
              </p>
            ) : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {data.suggestions.map((u) => (
                  <div key={u.id} className="surface-card rounded-xl p-4 space-y-3">
                    <div className="flex items-center gap-3">
                      <Avatar src={u.avatarUrl} name={u.displayName} size={48} />
                      <div className="min-w-0">
                        <Link
                          href={`/profile/${u.username}`}
                          className="font-bold text-sm hover:underline block truncate"
                        >
                          {u.displayName}
                        </Link>
                        <p className="text-xs text-[var(--text-secondary)]">
                          {u.mutualFriends ?? 0} {dict.friends.mutualFriends}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => act(u.id, "send")}
                      className="w-full py-1.5 rounded-lg bg-[#1877F2]/10 text-[#1877F2] text-sm font-semibold hover:bg-[#1877F2]/20"
                    >
                      {dict.friends.addFriend}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* All Friends */}
          <section className="space-y-3">
            <h2 className="text-lg font-bold">{dict.friends.allFriends}</h2>
            {data.friends.length === 0 ? (
              <p className="text-sm text-[var(--text-secondary)]">
                {dict.friends.noFriends}
              </p>
            ) : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {data.friends.map((u) => (
                  <div
                    key={u.id}
                    className="surface-card rounded-xl p-4 flex items-center justify-between gap-2"
                  >
                    <Link
                      href={`/profile/${u.username}`}
                      className="flex items-center gap-3 min-w-0"
                    >
                      <Avatar src={u.avatarUrl} name={u.displayName} size={44} />
                      <div className="min-w-0">
                        <p className="font-bold text-sm truncate">{u.displayName}</p>
                        <p className="text-xs text-[var(--text-secondary)] truncate">
                          @{u.username}
                        </p>
                      </div>
                    </Link>
                    <button
                      type="button"
                      onClick={() => act(u.id, "unfriend")}
                      className="text-xs font-semibold text-[var(--text-secondary)] hover:text-[#E41E3F]"
                    >
                      {dict.friends.unfriend}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Blocked users */}
          {data.blocked.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-lg font-bold">{dict.friends.blocked}</h2>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {data.blocked.map((u) => (
                  <div
                    key={u.id}
                    className="surface-card rounded-xl p-4 flex items-center justify-between"
                  >
                    <span className="font-semibold text-sm">{u.displayName}</span>
                    <button
                      type="button"
                      onClick={() => unblock(u.id)}
                      className="text-xs font-semibold text-[#1877F2] hover:underline"
                    >
                      {dict.friends.unblock}
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
