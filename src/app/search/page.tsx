"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Search } from "lucide-react";
import { useApp } from "@/components/AppProviders";
import { Avatar } from "@/components/Avatar";
import { PostCard } from "@/components/PostCard";
import type { PostDTO, UserSummary } from "@/types/social";

function SearchInner() {
  const { dict } = useApp();
  const router = useRouter();
  const params = useSearchParams();
  const initialQ = params.get("q") || "";
  const [query, setQuery] = useState(initialQ);
  const [results, setResults] = useState<{
    people: UserSummary[];
    groups: Array<{ id: string; name: string; slug: string; description: string }>;
    posts: PostDTO[];
  }>({ people: [], groups: [], posts: [] });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (initialQ.trim().length < 2) return;
    setLoading(true);
    fetch(`/api/search?q=${encodeURIComponent(initialQ)}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setResults(d))
      .finally(() => setLoading(false));
  }, [initialQ]);

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    router.push(`/search?q=${encodeURIComponent(query.trim())}`);
  };

  return (
    <div className="max-w-3xl mx-auto px-4 pt-6 space-y-6">
      <h1 className="text-2xl font-extrabold">{dict.search.title}</h1>
      <form
        onSubmit={onSubmit}
        className="surface-card rounded-full px-4 py-2 flex items-center gap-2"
      >
        <Search className="w-5 h-5 text-[var(--text-secondary)]" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={dict.search.placeholder}
          className="flex-1 bg-transparent outline-none text-sm"
        />
      </form>

      {loading ? (
        <p className="text-sm text-[var(--text-secondary)]">{dict.common.loading}</p>
      ) : (
        <div className="space-y-6">
          {results.people.length > 0 && (
            <section className="space-y-2">
              <h2 className="font-bold text-lg">{dict.search.people}</h2>
              <div className="grid sm:grid-cols-2 gap-3">
                {results.people.map((u) => (
                  <Link
                    key={u.id}
                    href={`/profile/${u.username}`}
                    className="surface-card rounded-xl p-3 flex items-center gap-3 hover:bg-[var(--bg-hover)]"
                  >
                    <Avatar src={u.avatarUrl} name={u.displayName} size={44} />
                    <div>
                      <p className="font-bold text-sm">{u.displayName}</p>
                      <p className="text-xs text-[var(--text-secondary)]">
                        @{u.username}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {results.groups.length > 0 && (
            <section className="space-y-2">
              <h2 className="font-bold text-lg">{dict.search.groups}</h2>
              <div className="grid sm:grid-cols-2 gap-3">
                {results.groups.map((g) => (
                  <Link
                    key={g.id}
                    href={`/groups/${g.slug}`}
                    className="surface-card rounded-xl p-4 hover:bg-[var(--bg-hover)]"
                  >
                    <p className="font-bold text-sm">{g.name}</p>
                    <p className="text-xs text-[var(--text-secondary)] line-clamp-2 mt-1">
                      {g.description}
                    </p>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {results.posts.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-bold text-lg">{dict.search.posts}</h2>
              {results.posts.map((p) => (
                <PostCard key={p.id} post={p} />
              ))}
            </section>
          )}

          {initialQ.length >= 2 &&
            results.people.length === 0 &&
            results.groups.length === 0 &&
            results.posts.length === 0 && (
              <p className="text-center text-sm text-[var(--text-secondary)] py-8">
                {dict.search.noResults}
              </p>
            )}
        </div>
      )}
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense>
      <SearchInner />
    </Suspense>
  );
}
