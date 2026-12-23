"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  Bookmark,
  Globe,
  Home,
  LogOut,
  Moon,
  Search,
  ShieldAlert,
  Sun,
  Users,
  UsersRound,
} from "lucide-react";
import { useApp } from "./AppProviders";
import { Avatar } from "./Avatar";
import { formatRelativeTime } from "@/lib/i18n";
import type { NotificationDTO } from "@/types/social";

export function Navbar() {
  const { user, setUser, dict, locale, setLocale, theme, toggleTheme } = useApp();
  const pathname = usePathname();
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationDTO[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!user) return;
    let active = true;
    const loadNotifs = async () => {
      try {
        const res = await fetch("/api/notifications", { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        if (active) {
          setNotifications(data.notifications ?? []);
          setUnreadCount(data.unreadCount ?? 0);
        }
      } catch {
        // silent polling failure
      }
    };
    loadNotifs();
    const timer = setInterval(loadNotifs, 25_000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [user]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (q) router.push(`/search?q=${encodeURIComponent(q)}`);
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    router.push("/login");
    router.refresh();
  };

  const markAllRead = async () => {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ all: true }),
    });
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
  };

  const navLinks = [
    { href: "/", icon: Home, label: dict.nav.feed },
    { href: "/friends", icon: Users, label: dict.nav.friends },
    { href: "/groups", icon: UsersRound, label: dict.nav.groups },
    { href: "/saved", icon: Bookmark, label: dict.nav.saved },
  ];

  return (
    <header className="sticky top-0 z-40 h-14 bg-[var(--bg-card)] border-b border-[var(--border-subtle)] shadow-sm">
      <div className="max-w-[1440px] mx-auto h-full px-3 sm:px-4 flex items-center justify-between gap-2">
        {/* Left: Brand + Search */}
        <div className="flex items-center gap-2 min-w-0 flex-1 md:flex-initial">
          <Link
            href="/"
            className="flex items-center gap-2 shrink-0"
            aria-label="Comuna Home"
          >
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#1877F2] to-[#0A5AD4] text-white flex items-center justify-center font-extrabold text-xl shadow-sm">
              C
            </div>
            <span className="hidden xl:inline font-bold text-lg tracking-tight text-[#1877F2] dark:text-[#4599FF]">
              {dict.appName}
            </span>
          </Link>

          <form
            onSubmit={handleSearch}
            className="hidden sm:flex items-center bg-[var(--bg-canvas)] rounded-full px-3 py-1.5 w-48 lg:w-64 border border-transparent focus-within:border-[#1877F2]"
          >
            <Search className="w-4 h-4 text-[var(--text-secondary)] shrink-0" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={dict.nav.searchPlaceholder}
              className="bg-transparent text-sm ml-2 w-full outline-none placeholder:text-[var(--text-secondary)]"
            />
          </form>
        </div>

        {/* Center: Main Navigation Tabs */}
        <nav className="hidden md:flex items-center gap-1 h-full">
          {navLinks.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                title={item.label}
                aria-label={item.label}
                className={`relative h-full px-6 lg:px-8 flex items-center justify-center transition-colors rounded-lg my-1 ${
                  active
                    ? "text-[#1877F2] dark:text-[#4599FF]"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                }`}
              >
                <Icon className="w-6 h-6" />
                {active && (
                  <span className="absolute bottom-0 left-2 right-2 h-[3px] rounded-t bg-[#1877F2] dark:bg-[#4599FF]" />
                )}
              </Link>
            );
          })}
          {user && (user.role === "admin" || user.role === "moderator") && (
            <Link
              href="/moderation"
              title={dict.nav.moderation}
              aria-label={dict.nav.moderation}
              className={`relative h-full px-6 flex items-center justify-center transition-colors rounded-lg my-1 ${
                pathname.startsWith("/moderation")
                  ? "text-[#1877F2] dark:text-[#4599FF]"
                  : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
              }`}
            >
              <ShieldAlert className="w-6 h-6" />
              {pathname.startsWith("/moderation") && (
                <span className="absolute bottom-0 left-2 right-2 h-[3px] rounded-t bg-[#1877F2] dark:bg-[#4599FF]" />
              )}
            </Link>
          )}
        </nav>

        {/* Right: Controls & Account */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setLocale(locale === "es" ? "en" : "es")}
            aria-label={dict.nav.language}
            title={dict.nav.language}
            className="h-9 px-2.5 rounded-full bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-xs font-semibold flex items-center gap-1 transition-colors"
          >
            <Globe className="w-4 h-4" />
            <span>{locale.toUpperCase()}</span>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === "light" ? dict.nav.darkMode : dict.nav.lightMode}
            title={theme === "light" ? dict.nav.darkMode : dict.nav.lightMode}
            className="w-9 h-9 rounded-full bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] flex items-center justify-center transition-colors"
          >
            {theme === "light" ? (
              <Moon className="w-4 h-4" />
            ) : (
              <Sun className="w-4 h-4 text-[#F7B125]" />
            )}
          </button>

          {user ? (
            <>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((o) => !o)}
                  aria-label={dict.nav.notifications}
                  className="relative w-9 h-9 rounded-full bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] flex items-center justify-center transition-colors"
                >
                  <Bell className="w-4 h-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#E41E3F] text-white text-[10px] font-bold flex items-center justify-center">
                      {unreadCount > 9 ? "9+" : unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 sm:w-96 surface-card rounded-xl shadow-xl overflow-hidden z-50">
                    <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between">
                      <h3 className="font-bold text-base">
                        {dict.notifications.title}
                      </h3>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={markAllRead}
                          className="text-xs font-medium text-[#1877F2] hover:underline"
                        >
                          {dict.notifications.markAllRead}
                        </button>
                      )}
                    </div>
                    <div className="max-h-96 overflow-y-auto divide-y divide-[var(--border-subtle)]">
                      {notifications.length === 0 ? (
                        <p className="p-4 text-sm text-[var(--text-secondary)] text-center">
                          {dict.notifications.empty}
                        </p>
                      ) : (
                        notifications.slice(0, 12).map((n) => (
                          <Link
                            key={n.id}
                            href={
                              n.entityType === "user"
                                ? `/profile/${n.actor.username}`
                                : "/"
                            }
                            onClick={() => setNotifOpen(false)}
                            className={`flex items-start gap-3 p-3 hover:bg-[var(--bg-hover)] transition-colors ${
                              !n.isRead
                                ? "bg-[#1877F2]/5 dark:bg-[#2D88FF]/10"
                                : ""
                            }`}
                          >
                            <Avatar
                              src={n.actor.avatarUrl}
                              name={n.actor.displayName}
                              size={36}
                            />
                            <div className="min-w-0 flex-1">
                              <p className="text-sm leading-snug">{n.message}</p>
                              <p className="text-xs text-[#1877F2] mt-0.5">
                                {formatRelativeTime(n.createdAt, locale)}
                              </p>
                            </div>
                          </Link>
                        ))
                      )}
                    </div>
                    <Link
                      href="/notifications"
                      onClick={() => setNotifOpen(false)}
                      className="block text-center text-xs font-semibold py-2.5 text-[#1877F2] hover:bg-[var(--bg-hover)] border-t border-[var(--border-subtle)]"
                    >
                      Ver todas
                    </Link>
                  </div>
                )}
              </div>

              <Link
                href={`/profile/${user.username}`}
                className="flex items-center gap-2 rounded-full pl-1 pr-2 py-1 hover:bg-[var(--bg-hover)] transition-colors"
                title={dict.nav.profile}
              >
                <Avatar src={user.avatarUrl} name={user.displayName} size={32} />
                <span className="hidden lg:inline text-sm font-semibold max-w-[120px] truncate">
                  {user.displayName.split(" ")[0]}
                </span>
              </Link>

              <button
                type="button"
                onClick={handleLogout}
                aria-label={dict.nav.logout}
                title={dict.nav.logout}
                className="w-9 h-9 rounded-full bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] flex items-center justify-center transition-colors text-[var(--text-secondary)]"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </>
          ) : (
            <div className="flex items-center gap-1.5">
              <Link
                href="/login"
                className="px-3 py-1.5 rounded-lg text-sm font-semibold text-[#1877F2] hover:bg-[#1877F2]/10 transition-colors"
              >
                {dict.nav.login}
              </Link>
              <Link
                href="/register"
                className="hidden sm:inline-flex px-3 py-1.5 rounded-lg text-sm font-semibold bg-[#1877F2] text-white hover:bg-[#166FE5] transition-colors"
              >
                {dict.nav.register}
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Mobile bottom quick navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-14 bg-[var(--bg-card)] border-t border-[var(--border-subtle)] flex items-center justify-around">
        {navLinks.map((item) => {
          const Icon = item.icon;
          const active =
            item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-label={item.label}
              className={`p-2 rounded-lg ${
                active ? "text-[#1877F2]" : "text-[var(--text-secondary)]"
              }`}
            >
              <Icon className="w-6 h-6" />
            </Link>
          );
        })}
        <Link
          href="/search"
          aria-label="Buscar"
          className={`p-2 rounded-lg ${
            pathname.startsWith("/search")
              ? "text-[#1877F2]"
              : "text-[var(--text-secondary)]"
          }`}
        >
          <Search className="w-6 h-6" />
        </Link>
      </nav>
    </header>
  );
}
