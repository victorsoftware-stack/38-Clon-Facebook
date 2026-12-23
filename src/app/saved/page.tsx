"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useApp } from "@/components/AppProviders";
import { PostCard } from "@/components/PostCard";
import type { PostDTO } from "@/types/social";

export default function SavedPage() {
  const { user, dict } = useApp();
  const [posts, setPosts] = useState<PostDTO[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    fetch("/api/posts?saved=1", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setPosts(d.items ?? []))
      .finally(() => setLoading(false));
  }, [user]);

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
    <div className="max-w-[680px] mx-auto px-4 pt-6 space-y-4">
      <h1 className="text-2xl font-extrabold">{dict.saved.title}</h1>
      {loading ? (
        <p className="text-sm text-[var(--text-secondary)]">{dict.common.loading}</p>
      ) : posts.length === 0 ? (
        <div className="surface-card rounded-xl p-8 text-center text-sm text-[var(--text-secondary)]">
          {dict.saved.empty}
        </div>
      ) : (
        posts.map((p) => (
          <PostCard
            key={p.id}
            post={p}
            onDeleted={(id) => setPosts((prev) => prev.filter((x) => x.id !== id))}
          />
        ))
      )}
    </div>
  );
}
