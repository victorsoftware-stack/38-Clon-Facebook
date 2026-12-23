"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import {
  Ban,
  Briefcase,
  Edit3,
  MapPin,
  UserCheck,
  UserMinus,
  UserPlus,
  X,
} from "lucide-react";
import { useApp } from "@/components/AppProviders";
import { Avatar } from "@/components/Avatar";
import { PostCard } from "@/components/PostCard";
import { PostComposer } from "@/components/PostComposer";
import type { PostDTO, UserSummary } from "@/types/social";

export default function ProfilePage() {
  const { username } = useParams<{ username: string }>();
  const { user, setUser, dict } = useApp();
  const [profile, setProfile] = useState<UserSummary | null>(null);
  const [posts, setPosts] = useState<PostDTO[]>([]);
  const [status, setStatus] = useState<
    "self" | "none" | "accepted" | "pending_sent" | "pending_received"
  >("none");
  const [mutuals, setMutuals] = useState(0);
  const [blocked, setBlocked] = useState(false);
  const [loading, setLoading] = useState(true);
  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState({
    displayName: "",
    bio: "",
    location: "",
    occupation: "",
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/users/${encodeURIComponent(username)}`, {
        cache: "no-store",
      });
      if (res.status === 403) {
        setBlocked(true);
        return;
      }
      if (!res.ok) return;
      const data = await res.json();
      setProfile(data.profile);
      setPosts(data.posts ?? []);
      setStatus(data.friendshipStatus);
      setMutuals(data.mutualFriends ?? 0);
      setEditForm({
        displayName: data.profile.displayName || "",
        bio: data.profile.bio || "",
        location: data.profile.location || "",
        occupation: data.profile.occupation || "",
      });
    } finally {
      setLoading(false);
    }
  }, [username]);

  useEffect(() => {
    load();
  }, [load]);

  const friendAction = async (
    action: "send" | "accept" | "decline" | "cancel" | "unfriend"
  ) => {
    if (!profile) return;
    const res = await fetch("/api/friends", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ targetUserId: profile.id, action }),
    });
    if (res.ok) load();
  };

  const blockUser = async () => {
    if (!profile) return;
    const res = await fetch("/api/blocks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ targetUserId: profile.id, action: "block" }),
    });
    if (res.ok) setBlocked(true);
  };

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/users/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(editForm),
    });
    if (res.ok) {
      const data = await res.json();
      setProfile((p) => (p ? { ...p, ...data.user } : data.user));
      if (user) setUser({ ...user, ...data.user });
      setEditOpen(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto p-6 text-center text-sm text-[var(--text-secondary)]">
        {dict.common.loading}
      </div>
    );
  }

  if (blocked || !profile) {
    return (
      <div className="max-w-xl mx-auto mt-10 surface-card rounded-xl p-8 text-center">
        <p className="font-semibold">{dict.profile.blockedMessage}</p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-3 sm:px-4 pt-4 space-y-5">
      {/* Cover & Header */}
      <div className="surface-card rounded-2xl overflow-hidden shadow-sm">
        <div className="h-44 sm:h-64 bg-gradient-to-r from-[#1877F2] to-[#0A5AD4] relative">
          {profile.coverUrl && (
            <img
              src={profile.coverUrl}
              alt="Portada"
              className="w-full h-full object-cover"
            />
          )}
        </div>
        <div className="px-5 pb-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-12 sm:-mt-16 relative">
            <div className="flex flex-col sm:flex-row sm:items-end gap-4">
              <Avatar
                src={profile.avatarUrl}
                name={profile.displayName}
                size={120}
                className="ring-4 ring-[var(--bg-card)]"
              />
              <div className="pb-1">
                <h1 className="text-2xl font-extrabold">{profile.displayName}</h1>
                <p className="text-sm text-[var(--text-secondary)]">
                  @{profile.username}
                  {mutuals > 0 && ` · ${mutuals} ${dict.friends.mutualFriends}`}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 pb-1">
              {status === "self" && (
                <button
                  type="button"
                  onClick={() => setEditOpen(true)}
                  className="px-4 py-2 rounded-lg bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-sm font-semibold flex items-center gap-1.5"
                >
                  <Edit3 className="w-4 h-4" />
                  <span>{dict.profile.editProfile}</span>
                </button>
              )}
              {user && status === "none" && (
                <button
                  type="button"
                  onClick={() => friendAction("send")}
                  className="px-4 py-2 rounded-lg bg-[#1877F2] text-white text-sm font-semibold flex items-center gap-1.5"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>{dict.friends.addFriend}</span>
                </button>
              )}
              {status === "pending_sent" && (
                <button
                  type="button"
                  onClick={() => friendAction("cancel")}
                  className="px-4 py-2 rounded-lg bg-[var(--bg-canvas)] text-sm font-semibold"
                >
                  {dict.friends.cancelRequest}
                </button>
              )}
              {status === "pending_received" && (
                <>
                  <button
                    type="button"
                    onClick={() => friendAction("accept")}
                    className="px-4 py-2 rounded-lg bg-[#1877F2] text-white text-sm font-semibold"
                  >
                    {dict.friends.accept}
                  </button>
                  <button
                    type="button"
                    onClick={() => friendAction("decline")}
                    className="px-4 py-2 rounded-lg bg-[var(--bg-canvas)] text-sm font-semibold"
                  >
                    {dict.friends.decline}
                  </button>
                </>
              )}
              {status === "accepted" && (
                <button
                  type="button"
                  onClick={() => friendAction("unfriend")}
                  className="px-4 py-2 rounded-lg bg-[#1877F2]/10 text-[#1877F2] text-sm font-semibold flex items-center gap-1.5"
                >
                  <UserCheck className="w-4 h-4" />
                  <span>{dict.friends.friendsStatus}</span>
                </button>
              )}
              {user && status !== "self" && (
                <button
                  type="button"
                  onClick={blockUser}
                  title={dict.friends.block}
                  className="px-3 py-2 rounded-lg bg-[var(--bg-canvas)] hover:bg-[#E41E3F]/10 hover:text-[#E41E3F] text-sm font-semibold flex items-center gap-1"
                >
                  <Ban className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {profile.bio && (
            <p className="mt-4 text-sm leading-relaxed max-w-2xl">{profile.bio}</p>
          )}
          <div className="mt-3 flex flex-wrap gap-4 text-xs text-[var(--text-secondary)]">
            {profile.location && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5" /> {profile.location}
              </span>
            )}
            {profile.occupation && (
              <span className="inline-flex items-center gap-1">
                <Briefcase className="w-3.5 h-3.5" /> {profile.occupation}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Wall Posts */}
      <div className="max-w-[680px] mx-auto space-y-4">
        {status === "self" && (
          <PostComposer onCreated={(p) => setPosts((prev) => [p, ...prev])} />
        )}
        {posts.length === 0 ? (
          <div className="surface-card rounded-xl p-8 text-center text-sm text-[var(--text-secondary)]">
            {dict.profile.noPosts}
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

      {/* Edit Profile Modal */}
      {editOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={saveProfile}
            className="surface-card rounded-xl w-full max-w-md p-5 space-y-3 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-2">
              <h3 className="font-bold">{dict.profile.editProfile}</h3>
              <button type="button" onClick={() => setEditOpen(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <input
              type="text"
              value={editForm.displayName}
              onChange={(e) =>
                setEditForm((f) => ({ ...f, displayName: e.target.value }))
              }
              placeholder={dict.profile.displayName}
              className="w-full rounded-lg bg-[var(--bg-canvas)] px-3 py-2 text-sm outline-none"
            />
            <textarea
              value={editForm.bio}
              onChange={(e) => setEditForm((f) => ({ ...f, bio: e.target.value }))}
              placeholder={dict.profile.bio}
              rows={3}
              className="w-full rounded-lg bg-[var(--bg-canvas)] px-3 py-2 text-sm outline-none"
            />
            <input
              type="text"
              value={editForm.location}
              onChange={(e) =>
                setEditForm((f) => ({ ...f, location: e.target.value }))
              }
              placeholder={dict.profile.location}
              className="w-full rounded-lg bg-[var(--bg-canvas)] px-3 py-2 text-sm outline-none"
            />
            <input
              type="text"
              value={editForm.occupation}
              onChange={(e) =>
                setEditForm((f) => ({ ...f, occupation: e.target.value }))
              }
              placeholder={dict.profile.occupation}
              className="w-full rounded-lg bg-[var(--bg-canvas)] px-3 py-2 text-sm outline-none"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="px-4 py-1.5 rounded-lg text-sm font-semibold hover:bg-[var(--bg-hover)]"
              >
                {dict.common.cancel}
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg text-sm font-semibold bg-[#1877F2] text-white"
              >
                {dict.common.save}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
