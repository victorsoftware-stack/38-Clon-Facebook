import type { PostAudience } from "./constants";

export function canonicalUserPair(a: string, b: string): [string, string] {
  return a < b ? [a, b] : [b, a];
}

export function canViewPost(params: {
  viewerId: string | null;
  viewerRole?: string | null;
  authorId: string;
  audience: PostAudience;
  isFriend: boolean;
  isBlocked: boolean;
  isHidden?: boolean;
  groupVisibility?: "public" | "private" | null;
  isGroupMember?: boolean;
}): boolean {
  const {
    viewerId,
    viewerRole,
    authorId,
    audience,
    isFriend,
    isBlocked,
    isHidden,
    groupVisibility,
    isGroupMember,
  } = params;

  const isMod = viewerRole === "moderator" || viewerRole === "admin";

  // Hidden posts are only visible to moderators/admins
  if (isHidden && !isMod) return false;

  // Bidirectional block hides content completely (except moderators)
  if (isBlocked && !isMod) return false;

  // Author always sees their own non-hidden posts
  if (viewerId && viewerId === authorId) return true;

  // Private group check
  if (groupVisibility === "private" && !isGroupMember && !isMod) {
    return false;
  }

  if (audience === "only_me") return false;
  if (audience === "friends") return Boolean(viewerId && isFriend);
  return true;
}

export function canSharePost(params: {
  audience: PostAudience;
  isBlocked: boolean;
  isHidden?: boolean;
  groupVisibility?: "public" | "private" | null;
}): boolean {
  if (params.isHidden || params.isBlocked) return false;
  if (params.groupVisibility === "private") return false;
  return params.audience === "public";
}

export function canModifyContent(params: {
  viewerId: string | null;
  viewerRole?: string | null;
  ownerId: string;
}): boolean {
  if (!params.viewerId) return false;
  if (params.viewerId === params.ownerId) return true;
  return params.viewerRole === "moderator" || params.viewerRole === "admin";
}

export function isValidSafeUrl(raw: string): boolean {
  if (!raw) return false;
  if (raw.startsWith("/")) {
    // Reject protocol-relative URLs
    return !raw.startsWith("//");
  }
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function extractMentions(text: string): string[] {
  const regex = /@([a-zA-Z0-9_]{2,30})/g;
  const set = new Set<string>();
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    set.add(match[1].toLowerCase());
  }
  return Array.from(set).slice(0, 10);
}

export function slugifyGroupName(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}
