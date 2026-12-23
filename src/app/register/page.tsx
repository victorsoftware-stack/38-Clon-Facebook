"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/AppProviders";

export default function RegisterPage() {
  const { setUser, dict } = useApp();
  const router = useRouter();
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName, username, email, password }),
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
          <h1 className="text-2xl font-bold">{dict.auth.registerTitle}</h1>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            type="text"
            required
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder={dict.auth.displayName}
            className="w-full rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] px-4 py-2.5 text-sm outline-none focus:border-[#1877F2]"
          />
          <input
            type="text"
            required
            value={username}
            onChange={(e) => setUsername(e.target.value.replace(/\s+/g, ""))}
            placeholder={dict.auth.username}
            className="w-full rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] px-4 py-2.5 text-sm outline-none focus:border-[#1877F2]"
          />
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
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={dict.auth.password}
            className="w-full rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] px-4 py-2.5 text-sm outline-none focus:border-[#1877F2]"
          />
          {error && <p className="text-xs text-[#E41E3F] font-medium">{error}</p>}
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-xl bg-[#42B72A] hover:bg-[#36A420] text-white font-semibold text-sm disabled:opacity-50 transition-colors"
          >
            {loading ? dict.common.loading : dict.auth.submitRegister}
          </button>
        </form>

        <p className="text-center text-sm text-[var(--text-secondary)]">
          {dict.auth.haveAccount}{" "}
          <Link href="/login" className="text-[#1877F2] font-semibold hover:underline">
            {dict.auth.submitLogin}
          </Link>
        </p>
      </div>
    </div>
  );
}
