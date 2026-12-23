"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ShieldAlert } from "lucide-react";
import { useApp } from "@/components/AppProviders";

type ReportRow = {
  id: string;
  targetType: string;
  targetId: string;
  reason: string;
  details: string;
  status: string;
  createdAt: string;
  reporter: { displayName: string; username: string } | null;
};

export default function ModerationPage() {
  const { user, dict } = useApp();
  const [reports, setReports] = useState<ReportRow[]>([]);
  const [loading, setLoading] = useState(true);

  const isMod = user && (user.role === "admin" || user.role === "moderator");

  const load = useCallback(async () => {
    if (!isMod) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/reports", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setReports(data.reports ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [isMod]);

  useEffect(() => {
    load();
  }, [load]);

  const resolve = async (id: string, action: "dismiss" | "hide_content") => {
    const res = await fetch(`/api/reports/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    if (res.ok) load();
  };

  if (!isMod) {
    return (
      <div className="max-w-xl mx-auto mt-10 surface-card rounded-xl p-8 text-center">
        <ShieldAlert className="w-8 h-8 mx-auto text-[#E41E3F] mb-2" />
        <p className="font-semibold">{dict.moderation.forbidden}</p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 pt-6 space-y-5">
      <h1 className="text-2xl font-extrabold flex items-center gap-2">
        <ShieldAlert className="w-6 h-6 text-[#E9710F]" />
        <span>{dict.moderation.title}</span>
      </h1>

      {loading ? (
        <p className="text-sm text-[var(--text-secondary)]">{dict.common.loading}</p>
      ) : reports.length === 0 ? (
        <div className="surface-card rounded-xl p-8 text-center text-sm text-[var(--text-secondary)]">
          No hay reportes pendientes en la cola de moderación.
        </div>
      ) : (
        <div className="space-y-3">
          {reports.map((r) => (
            <div
              key={r.id}
              className="surface-card rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold uppercase px-2 py-0.5 rounded bg-[#E9710F]/15 text-[#E9710F]">
                    {r.targetType}
                  </span>
                  <span className="text-xs font-semibold px-2 py-0.5 rounded bg-[var(--bg-canvas)]">
                    {r.status}
                  </span>
                </div>
                <p className="font-semibold text-sm">{r.reason}</p>
                {r.details && (
                  <p className="text-xs text-[var(--text-secondary)]">{r.details}</p>
                )}
                <p className="text-xs text-[var(--text-secondary)]">
                  Reportado por {r.reporter?.displayName ?? "Usuario"} · ID: {r.targetId.slice(0, 8)}
                </p>
              </div>
              {r.status === "pending" && (
                <div className="flex gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => resolve(r.id, "dismiss")}
                    className="px-3 py-1.5 rounded-lg bg-[var(--bg-canvas)] text-xs font-semibold hover:bg-[var(--bg-hover)]"
                  >
                    {dict.moderation.dismiss}
                  </button>
                  <button
                    type="button"
                    onClick={() => resolve(r.id, "hide_content")}
                    className="px-3 py-1.5 rounded-lg bg-[#E41E3F] text-white text-xs font-semibold"
                  >
                    {dict.moderation.hideContent}
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
