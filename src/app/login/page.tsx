"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/AppProviders";

export default function LoginPage() {
  const { setUser, dict } = useApp();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || dict.common.error);
      setUser(data.user);
      router.push("/");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : dict.common.error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-56px)] flex items-center justify-center p-4">
      <div className="w-full max-w-md surface-card rounded-2xl p-6 shadow-xl space-y-5">
        <div className="text-center space-y-1">
          <div className="w-12 h-12 mx-auto rounded-full bg-gradient-to-br from-[#1877F2] to-[#0A5AD4] text-white flex items-center justify-center font-extrabold text-2xl">
            C
          </div>
          <h1 className="text-2xl font-bold">{dict.auth.loginTitle}</h1>
          <p className="text-sm text-[var(--text-secondary)]">{dict.tagline}</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={dict.auth.email}
            className="w-full rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] px-4 py-2.5 text-sm outline-none focus:border-[#1877F2]"
          />
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={dict.auth.password}
            className="w-full rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] px-4 py-2.5 text-sm outline-none focus:border-[#1877F2]"
          />
          {error && <p className="text-xs text-[#E41E3F] font-medium">{error}</p>}
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-xl bg-[#1877F2] hover:bg-[#166FE5] text-white font-semibold text-sm disabled:opacity-50 transition-colors"
          >
            {loading ? dict.common.loading : dict.auth.submitLogin}
          </button>
        </form>

        <div className="rounded-xl bg-[var(--bg-canvas)] p-3 text-xs space-y-1 text-[var(--text-secondary)]">
          <p className="font-semibold text-[var(--text-primary)]">{dict.auth.demoHint}:</p>
          <p>Admin: <code className="font-mono">victor@comuna.dev</code></p>
          <p>Mod: <code className="font-mono">camila@comuna.dev</code></p>
          <p>User: <code className="font-mono">mateo@comuna.dev</code></p>
          <p>Password: <code className="font-mono">Comuna2026!</code></p>
        </div>

        <p className="text-center text-sm text-[var(--text-secondary)]">
          {dict.auth.noAccount}{" "}
          <Link href="/register" className="text-[#1877F2] font-semibold hover:underline">
            {dict.auth.submitRegister}
          </Link>
        </p>
      </div>
    </div>
  );
}
