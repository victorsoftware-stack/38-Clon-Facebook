"use client";

import React, { useRef, useState } from "react";
import { Globe, ImagePlus, Lock, Users, X } from "lucide-react";
import { useApp } from "./AppProviders";
import { Avatar } from "./Avatar";
import type { PostAudience } from "@/lib/constants";
import type { PostDTO } from "@/types/social";

type UploadedMedia = {
  url: string;
  alt: string;
  mimeType: "image/jpeg" | "image/png" | "image/webp";
  sizeBytes: number;
  width: number | null;
  height: number | null;
};

export function PostComposer({
  groupId,
  onCreated,
}: {
  groupId?: string;
  onCreated: (post: PostDTO) => void;
}) {
  const { user, dict } = useApp();
  const [content, setContent] = useState("");
  const [audience, setAudience] = useState<PostAudience>("public");
  const [media, setMedia] = useState<UploadedMedia[]>([]);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  if (!user) return null;

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setError(null);
    setUploading(true);
    try {
      const remaining = 4 - media.length;
      const picked = Array.from(files).slice(0, remaining);
      for (const file of picked) {
        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch("/api/uploads", { method: "POST", body: fd });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Error al subir imagen");
        }
        setMedia((prev) => [
          ...prev,
          {
            url: data.url,
            alt: file.name.slice(0, 120),
            mimeType: data.mimeType,
            sizeBytes: data.sizeBytes,
            width: data.width,
            height: data.height,
          },
        ]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al subir imagen");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() && media.length === 0) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: content.trim(),
          audience,
          groupId: groupId ?? null,
          media,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || dict.common.error);
      onCreated(data.post);
      setContent("");
      setMedia([]);
      setAudience("public");
    } catch (err) {
      setError(err instanceof Error ? err.message : dict.common.error);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="surface-card rounded-xl p-4 shadow-sm space-y-3"
    >
      <div className="flex items-start gap-3">
        <Avatar src={user.avatarUrl} name={user.displayName} size={40} />
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder={`${dict.feed.composerPlaceholder} ${user.displayName.split(" ")[0]}...`}
          rows={2}
          className="flex-1 resize-none rounded-2xl bg-[var(--bg-canvas)] px-4 py-2.5 text-sm sm:text-base outline-none border border-transparent focus:border-[#1877F2] placeholder:text-[var(--text-secondary)]"
        />
      </div>

      {media.length > 0 && (
        <div
          className={`grid gap-2 ${
            media.length === 1 ? "grid-cols-1" : "grid-cols-2"
          }`}
        >
          {media.map((m, idx) => (
            <div key={idx} className="relative rounded-lg overflow-hidden">
              <img
                src={m.url}
                alt={m.alt}
                className="w-full max-h-60 object-cover"
              />
              <button
                type="button"
                onClick={() =>
                  setMedia((prev) => prev.filter((_, i) => i !== idx))
                }
                aria-label="Eliminar imagen"
                className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/70 text-white flex items-center justify-center hover:bg-black"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {error && (
        <p className="text-xs text-[#E41E3F] font-medium px-1">{error}</p>
      )}

      <div className="pt-2 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            className="hidden"
            onChange={(e) => handleFiles(e.target.files)}
          />
          <button
            type="button"
            disabled={uploading || media.length >= 4}
            onClick={() => fileRef.current?.click()}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium hover:bg-[var(--bg-hover)] disabled:opacity-50 transition-colors"
          >
            <ImagePlus className="w-5 h-5 text-[#45BD62]" />
            <span>{uploading ? "..." : dict.feed.composerAddPhoto}</span>
          </button>

          <div className="flex items-center gap-1 bg-[var(--bg-canvas)] rounded-lg px-2 py-1 text-xs font-medium">
            {audience === "public" && <Globe className="w-3.5 h-3.5 text-[#1877F2]" />}
            {audience === "friends" && <Users className="w-3.5 h-3.5 text-[#45BD62]" />}
            {audience === "only_me" && <Lock className="w-3.5 h-3.5 text-[#E9710F]" />}
            <select
              value={audience}
              onChange={(e) => setAudience(e.target.value as PostAudience)}
              aria-label="Audiencia"
              className="bg-transparent outline-none cursor-pointer"
            >
              <option value="public">{dict.feed.audiencePublic}</option>
              <option value="friends">{dict.feed.audienceFriends}</option>
              <option value="only_me">{dict.feed.audienceOnlyMe}</option>
            </select>
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting || uploading || (!content.trim() && media.length === 0)}
          className="px-5 py-1.5 rounded-lg bg-[#1877F2] hover:bg-[#166FE5] text-white text-sm font-semibold disabled:opacity-50 transition-colors"
        >
          {submitting ? dict.feed.composerPosting : dict.feed.composerSubmit}
        </button>
      </div>
    </form>
  );
}
