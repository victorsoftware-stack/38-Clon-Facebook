"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Globe, Lock, Plus, Users, X } from "lucide-react";
import { useApp } from "@/components/AppProviders";
import type { GroupDTO } from "@/types/social";

export default function GroupsPage() {
  const { user, dict } = useApp();
  const [groups, setGroups] = useState<GroupDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({
    name: "",
    description: "",
    visibility: "public" as "public" | "private",
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/groups", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setGroups(data.groups ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const toggleJoin = async (slug: string, isMember: boolean) => {
    if (!user) return;
    const res = await fetch(`/api/groups/${slug}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: isMember ? "leave" : "join" }),
    });
    if (res.ok) load();
  };

  const createGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/groups", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    if (res.ok) {
      setCreateOpen(false);
      setForm({ name: "", description: "", visibility: "public" });
      load();
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 pt-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold">{dict.groups.title}</h1>
        {user && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="px-4 py-2 rounded-lg bg-[#1877F2] text-white text-sm font-semibold flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>{dict.groups.createGroup}</span>
          </button>
        )}
      </div>

      {loading ? (
        <p className="text-sm text-[var(--text-secondary)]">{dict.common.loading}</p>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {groups.map((g) => (
            <div
              key={g.id}
              className="surface-card rounded-xl overflow-hidden flex flex-col"
            >
              <Link href={`/groups/${g.slug}`} className="h-32 bg-[#1877F2]/20 block">
                {g.coverUrl && (
                  <img
                    src={g.coverUrl}
                    alt={g.name}
                    className="w-full h-full object-cover"
                  />
                )}
              </Link>
              <div className="p-4 flex-1 flex flex-col gap-2">
                <Link
                  href={`/groups/${g.slug}`}
                  className="font-bold hover:underline leading-snug"
                >
                  {g.name}
                </Link>
                <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                  {g.visibility === "public" ? (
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
                    <Users className="w-3.5 h-3.5" /> {g.memberCount} {dict.groups.members}
                  </span>
                </div>
                <p className="text-xs text-[var(--text-secondary)] line-clamp-2 flex-1">
                  {g.description}
                </p>
                {user && (
                  <button
                    type="button"
                    onClick={() => toggleJoin(g.slug, g.isMember)}
                    className={`mt-2 w-full py-1.5 rounded-lg text-sm font-semibold ${
                      g.isMember
                        ? "bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)]"
                        : "bg-[#1877F2] text-white hover:bg-[#166FE5]"
                    }`}
                  >
                    {g.isMember ? dict.groups.leave : dict.groups.join}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {createOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={createGroup}
            className="surface-card rounded-xl w-full max-w-md p-5 space-y-3 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-2">
              <h3 className="font-bold">{dict.groups.createGroup}</h3>
              <button type="button" onClick={() => setCreateOpen(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder={dict.groups.name}
              className="w-full rounded-lg bg-[var(--bg-canvas)] px-3 py-2 text-sm outline-none"
            />
            <textarea
              value={form.description}
              onChange={(e) =>
                setForm((f) => ({ ...f, description: e.target.value }))
              }
              placeholder={dict.groups.description}
              rows={3}
              className="w-full rounded-lg bg-[var(--bg-canvas)] px-3 py-2 text-sm outline-none"
            />
            <select
              value={form.visibility}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  visibility: e.target.value as "public" | "private",
                }))
              }
              className="w-full rounded-lg bg-[var(--bg-canvas)] px-3 py-2 text-sm outline-none"
            >
              <option value="public">{dict.groups.public}</option>
              <option value="private">{dict.groups.private}</option>
            </select>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="px-4 py-1.5 rounded-lg text-sm font-semibold hover:bg-[var(--bg-hover)]"
              >
                {dict.common.cancel}
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg text-sm font-semibold bg-[#1877F2] text-white"
              >
                {dict.groups.createGroup}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
