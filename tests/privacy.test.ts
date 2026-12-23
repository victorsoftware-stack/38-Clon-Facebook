import { describe, expect, it } from "vitest";
import {
  canModifyContent,
  canSharePost,
  canViewPost,
  canonicalUserPair,
  extractMentions,
  isValidSafeUrl,
  slugifyGroupName,
} from "../src/lib/privacy";
import {
  detectImageMimeFromMagicBytes,
  isSvgOrDangerousPayload,
} from "../src/lib/storage";

describe("Privacy & Access Control Matrix", () => {
  it("orders friendship pairs canonically to prevent (A,B)/(B,A) duplicates", () => {
    expect(canonicalUserPair("user-b", "user-a")).toEqual(["user-a", "user-b"]);
    expect(canonicalUserPair("user-a", "user-b")).toEqual(["user-a", "user-b"]);
  });

  it("enforces only_me visibility strictly for author", () => {
    expect(
      canViewPost({
        viewerId: "stranger",
        authorId: "author",
        audience: "only_me",
        isFriend: true,
        isBlocked: false,
      })
    ).toBe(false);

    expect(
      canViewPost({
        viewerId: "author",
        authorId: "author",
        audience: "only_me",
        isFriend: false,
        isBlocked: false,
      })
    ).toBe(true);
  });

  it("enforces friends-only visibility and bidirectional blocks", () => {
    expect(
      canViewPost({
        viewerId: "viewer",
        authorId: "author",
        audience: "friends",
        isFriend: false,
        isBlocked: false,
      })
    ).toBe(false);

    expect(
      canViewPost({
        viewerId: "viewer",
        authorId: "author",
        audience: "friends",
        isFriend: true,
        isBlocked: false,
      })
    ).toBe(true);

    // Blocked overrides friendship and public audience
    expect(
      canViewPost({
        viewerId: "viewer",
        authorId: "author",
        audience: "public",
        isFriend: true,
        isBlocked: true,
      })
    ).toBe(false);
  });

  it("prevents sharing non-public or private group posts", () => {
    expect(canSharePost({ audience: "public", isBlocked: false })).toBe(true);
    expect(canSharePost({ audience: "friends", isBlocked: false })).toBe(false);
    expect(canSharePost({ audience: "only_me", isBlocked: false })).toBe(false);
    expect(
      canSharePost({
        audience: "public",
        isBlocked: false,
        groupVisibility: "private",
      })
    ).toBe(false);
  });

  it("enforces ownership/RBAC on edit and delete", () => {
    expect(canModifyContent({ viewerId: "u1", ownerId: "u2", viewerRole: "user" })).toBe(false);
    expect(canModifyContent({ viewerId: "u1", ownerId: "u1", viewerRole: "user" })).toBe(true);
    expect(canModifyContent({ viewerId: "mod", ownerId: "u1", viewerRole: "moderator" })).toBe(true);
    expect(canModifyContent({ viewerId: "admin", ownerId: "u1", viewerRole: "admin" })).toBe(true);
  });

  it("validates safe URLs and rejects javascript:/http: schemes", () => {
    expect(isValidSafeUrl("https://images.unsplash.com/photo-1")).toBe(true);
    expect(isValidSafeUrl("/uploads/test.webp")).toBe(true);
    expect(isValidSafeUrl("//evil.com/x.png")).toBe(false);
    expect(isValidSafeUrl("http://insecure.example/x.png")).toBe(false);
    expect(isValidSafeUrl("javascript:alert(1)")).toBe(false);
  });

  it("extracts @mentions cleanly and slugifies group names", () => {
    expect(extractMentions("Hola @Victor_Dev y @camila_ux! @victor_dev")).toEqual([
      "victor_dev",
      "camila_ux",
    ]);
    expect(slugifyGroupName("Fotografía Urbana LATAM")).toBe("fotografia-urbana-latam");
  });
});

describe("File Upload Hardening (OWASP)", () => {
  it("accepts JPEG, PNG, and WebP magic bytes", () => {
    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    const webp = Buffer.from("RIFF1234WEBP");
    expect(detectImageMimeFromMagicBytes(jpeg)).toBe("image/jpeg");
    expect(detectImageMimeFromMagicBytes(png)).toBe("image/png");
    expect(detectImageMimeFromMagicBytes(webp)).toBe("image/webp");
  });

  it("rejects SVG, HTML, and unknown payloads to prevent Stored XSS", () => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
    const fake = Buffer.from("not-an-image-payload");
    expect(isSvgOrDangerousPayload(svg)).toBe(true);
    expect(detectImageMimeFromMagicBytes(svg)).toBeNull();
    expect(detectImageMimeFromMagicBytes(fake)).toBeNull();
  });
});
