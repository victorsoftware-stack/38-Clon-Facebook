"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Globe, Lock, Users } from "lucide-react";
import { useApp } from "@/components/AppProviders";
import { PostCard } from "@/components/PostCard";
import { PostComposer } from "@/components/PostComposer";
import type { GroupDTO, PostDTO } from "@/types/social";

export default function GroupDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { user, dict } = useApp();
  const [group, setGroup] = useState<GroupDTO | null>(null);
  const [posts, setPosts] = useState<PostDTO[]>([]);
  const [canViewFeed, setCanViewFeed] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/groups/${encodeURIComponent(slug)}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = await res.json();
      setGroup(data.group);
      setPosts(data.posts ?? []);
      setCanViewFeed(Boolean(data.canViewFeed));
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    load();
  }, [load]);

  const toggleJoin = async () => {
    if (!group || !user) return;
    const res = await fetch(`/api/groups/${group.slug}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: group.isMember ? "leave" : "join" }),
    });
    if (res.ok) load();
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto p-6 text-center text-sm text-[var(--text-secondary)]">
        {dict.common.loading}
      </div>
    );
  }

  if (!group) {
    return (
      <div className="max-w-xl mx-auto mt-10 surface-card rounded-xl p-8 text-center">
        Grupo no encontrado.
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-3 sm:px-4 pt-4 space-y-5">
      <div className="surface-card rounded-2xl overflow-hidden shadow-sm">
        <div className="h-44 sm:h-56 bg-[#1877F2]/20">
          {group.coverUrl && (
            <img
              src={group.coverUrl}
              alt={group.name}
              className="w-full h-full object-cover"
            />
          )}
        </div>
        <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold">{group.name}</h1>
            <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)] mt-1">
              {group.visibility === "public" ? (
                <span className="inline-flex items-center gap-1">
                  <Globe className="w-3.5 h-3.5" /> {dict.groups.public}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1">
                  <Lock className="w-3.5 h-3.5" /> {dict.groups.private}
                </span>
              )}
              <span>·</span>
              <span className="inline-flex items-center gap-1">
                <Users className="w-3.5 h-3.5" /> {group.memberCount} {dict.groups.members}
              </span>
            </div>
            <p className="text-sm text-[var(--text-secondary)] mt-2 max-w-2xl">
              {group.description}
            </p>
          </div>
          {user && (
            <button
              type="button"
              onClick={toggleJoin}
              className={`px-5 py-2 rounded-lg text-sm font-semibold shrink-0 ${
                group.isMember
                  ? "bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)]"
                  : "bg-[#1877F2] text-white hover:bg-[#166FE5]"
              }`}
            >
              {group.isMember ? dict.groups.leave : dict.groups.join}
            </button>
          )}
        </div>
      </div>

      <div className="max-w-[680px] mx-auto space-y-4">
        {!canViewFeed ? (
          <div className="surface-card rounded-xl p-8 text-center text-sm text-[var(--text-secondary)]">
            {dict.groups.privateNotice}
          </div>
        ) : (
          <>
            {group.isMember && (
              <PostComposer
                groupId={group.id}
                onCreated={(p) => setPosts((prev) => [p, ...prev])}
              />
            )}
            {posts.map((p) => (
              <PostCard
                key={p.id}
                post={p}
                onDeleted={(id) => setPosts((prev) => prev.filter((x) => x.id !== id))}
              />
            ))}
          </>
        )}
      </div>
    </div>
  );
}
