import { z } from "zod";
import { POST_AUDIENCES, REACTION_TYPES } from "./constants";

export const registerSchema = z.object({
  email: z.string().trim().email().max(255),
  username: z
    .string()
    .trim()
    .min(3)
    .max(30)
    .regex(/^[a-zA-Z0-9_]+$/, "Solo letras, números y guion bajo"),
  displayName: z.string().trim().min(2).max(100),
  password: z.string().min(8).max(128),
});

export const loginSchema = z.object({
  email: z.string().trim().email().max(255),
  password: z.string().min(1).max(128),
});

export const createPostSchema = z.object({
  content: z.string().trim().max(5000).default(""),
  audience: z.enum(POST_AUDIENCES).default("public"),
  groupId: z.string().uuid().optional().nullable(),
  sharedPostId: z.string().uuid().optional().nullable(),
  media: z
    .array(
      z.object({
        url: z.string().min(1).max(1000),
        alt: z.string().max(240).default(""),
        mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
        sizeBytes: z.number().int().positive(),
        width: z.number().int().positive().optional().nullable(),
        height: z.number().int().positive().optional().nullable(),
      })
    )
    .max(4)
    .default([]),
});

export const updatePostSchema = z.object({
  content: z.string().trim().min(1).max(5000),
  audience: z.enum(POST_AUDIENCES).optional(),
});

export const reactionSchema = z.object({
  targetType: z.enum(["post", "comment"]),
  targetId: z.string().uuid(),
  type: z.enum(REACTION_TYPES),
});

export const createCommentSchema = z.object({
  postId: z.string().uuid(),
  parentId: z.string().uuid().optional().nullable(),
  content: z.string().trim().min(1).max(2000),
});

export const updateProfileSchema = z.object({
  displayName: z.string().trim().min(2).max(100).optional(),
  bio: z.string().trim().max(400).optional(),
  location: z.string().trim().max(120).optional(),
  occupation: z.string().trim().max(120).optional(),
  avatarUrl: z.string().max(1000).optional().nullable(),
  coverUrl: z.string().max(1000).optional().nullable(),
  preferredLocale: z.enum(["es", "en"]).optional(),
});

export const createGroupSchema = z.object({
  name: z.string().trim().min(3).max(100),
  description: z.string().trim().max(600).default(""),
  visibility: z.enum(["public", "private"]).default("public"),
  coverUrl: z.string().max(1000).optional().nullable(),
});

export const createReportSchema = z.object({
  targetType: z.enum(["post", "comment", "user"]),
  targetId: z.string().uuid(),
  reason: z.string().trim().min(3).max(120),
  details: z.string().trim().max(600).default(""),
});

export const resolveReportSchema = z.object({
  action: z.enum(["dismiss", "hide_content"]),
});

export const friendshipActionSchema = z.object({
  targetUserId: z.string().uuid(),
  action: z.enum(["send", "accept", "decline", "cancel", "unfriend"]),
});
