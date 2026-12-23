import type { PostAudience, ReactionType } from "@/lib/constants";

export type UserSummary = {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  bio?: string;
  location?: string;
  occupation?: string;
  coverUrl?: string | null;
  role?: "user" | "moderator" | "admin";
  mutualFriends?: number;
};

export type PostMediaDTO = {
  id: string;
  url: string;
  alt: string;
  mimeType: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  sortOrder: number;
};

export type ReactionCounts = Partial<Record<ReactionType, number>>;

export type SharedPostDTO = {
  id: string;
  author: UserSummary;
  content: string;
  audience: PostAudience;
  createdAt: string;
  media: PostMediaDTO[];
  isHidden: boolean;
};

export type PostDTO = {
  id: string;
  author: UserSummary;
  content: string;
  audience: PostAudience;
  createdAt: string;
  updatedAt: string;
  isHidden: boolean;
  group: {
    id: string;
    name: string;
    slug: string;
    visibility: "public" | "private";
  } | null;
  media: PostMediaDTO[];
  sharedPost: SharedPostDTO | null;
  reactionCounts: ReactionCounts;
  totalReactions: number;
  viewerReaction: ReactionType | null;
  commentCount: number;
  isSaved: boolean;
};

export type CommentDTO = {
  id: string;
  postId: string;
  parentId: string | null;
  author: UserSummary;
  content: string;
  createdAt: string;
  updatedAt: string;
  reactionCounts: ReactionCounts;
  totalReactions: number;
  viewerReaction: ReactionType | null;
  replies: CommentDTO[];
};

export type GroupDTO = {
  id: string;
  name: string;
  slug: string;
  description: string;
  coverUrl: string | null;
  visibility: "public" | "private";
  memberCount: number;
  isMember: boolean;
  viewerRole: "member" | "moderator" | "admin" | null;
  createdAt: string;
};

export type NotificationDTO = {
  id: string;
  type:
    | "friend_request"
    | "friend_accepted"
    | "reaction"
    | "comment"
    | "reply"
    | "mention"
    | "share";
  entityType: string;
  entityId: string;
  message: string;
  isRead: boolean;
  createdAt: string;
  actor: UserSummary;
};
