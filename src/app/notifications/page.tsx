"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useApp } from "@/components/AppProviders";
import { Avatar } from "@/components/Avatar";
import { formatRelativeTime } from "@/lib/i18n";
import type { NotificationDTO } from "@/types/social";

export default function NotificationsPage() {
  const { user, dict, locale } = useApp();
  const [items, setItems] = useState<NotificationDTO[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/notifications", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setItems(data.notifications ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  const markAllRead = async () => {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ all: true }),
    });
    setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
  };

  if (!user) {
    return (
      <div className="max-w-xl mx-auto mt-10 surface-card rounded-xl p-8 text-center">
        <Link href="/login" className="text-[#1877F2] font-semibold hover:underline">
          {dict.nav.login}
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 pt-6 space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold">{dict.notifications.title}</h1>
        <button
          type="button"
          onClick={markAllRead}
          className="text-sm font-semibold text-[#1877F2] hover:underline"
        >
          {dict.notifications.markAllRead}
        </button>
      </div>

      <div className="surface-card rounded-xl overflow-hidden divide-y divide-[var(--border-subtle)]">
        {loading ? (
          <p className="p-6 text-sm text-[var(--text-secondary)]">
            {dict.common.loading}
          </p>
        ) : items.length === 0 ? (
          <p className="p-8 text-center text-sm text-[var(--text-secondary)]">
            {dict.notifications.empty}
          </p>
        ) : (
          items.map((n) => (
            <Link
              key={n.id}
              href={n.entityType === "user" ? `/profile/${n.actor.username}` : "/"}
              className={`flex items-start gap-3 p-4 hover:bg-[var(--bg-hover)] ${
                !n.isRead ? "bg-[#1877F2]/5 dark:bg-[#2D88FF]/10" : ""
              }`}
            >
              <Avatar src={n.actor.avatarUrl} name={n.actor.displayName} size={44} />
              <div className="min-w-0 flex-1">
                <p className="text-sm">{n.message}</p>
                <p className="text-xs text-[#1877F2] mt-1">
                  {formatRelativeTime(n.createdAt, locale)}
                </p>
              </div>
            </Link>
          ))
        )}
      </div>
    </div>
  );
}
