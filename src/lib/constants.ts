export const APP_NAME = "Comuna";
export const SESSION_COOKIE_NAME = "comuna_session";
export const SESSION_TTL_DAYS = 14;
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_POST_IMAGES = 4;
export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export const REACTION_TYPES = [
  "like",
  "love",
  "haha",
  "wow",
  "sad",
  "angry",
] as const;

export type ReactionType = (typeof REACTION_TYPES)[number];

export const REACTION_META: Record<
  ReactionType,
  { emoji: string; color: string; bg: string; labelEs: string; labelEn: string }
> = {
  like: {
    emoji: "👍",
    color: "text-[#1877F2]",
    bg: "bg-[#1877F2]/10",
    labelEs: "Me gusta",
    labelEn: "Like",
  },
  love: {
    emoji: "❤️",
    color: "text-[#F33E58]",
    bg: "bg-[#F33E58]/10",
    labelEs: "Me encanta",
    labelEn: "Love",
  },
  haha: {
    emoji: "😂",
    color: "text-[#F7B125]",
    bg: "bg-[#F7B125]/15",
    labelEs: "Me divierte",
    labelEn: "Haha",
  },
  wow: {
    emoji: "😮",
    color: "text-[#F7B125]",
    bg: "bg-[#F7B125]/15",
    labelEs: "Me asombra",
    labelEn: "Wow",
  },
  sad: {
    emoji: "😢",
    color: "text-[#F7B125]",
    bg: "bg-[#F7B125]/15",
    labelEs: "Me entristece",
    labelEn: "Sad",
  },
  angry: {
    emoji: "😡",
    color: "text-[#E9710F]",
    bg: "bg-[#E9710F]/10",
    labelEs: "Me enoja",
    labelEn: "Angry",
  },
};

export const POST_AUDIENCES = ["public", "friends", "only_me"] as const;
export type PostAudience = (typeof POST_AUDIENCES)[number];

export const FEED_PAGE_SIZE = 10;
