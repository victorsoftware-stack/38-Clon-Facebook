import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { MAX_UPLOAD_BYTES } from "./constants";

export type DetectedImageType = "image/jpeg" | "image/png" | "image/webp";

export function detectImageMimeFromMagicBytes(
  buffer: Buffer
): DetectedImageType | null {
  if (buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return "image/png";
  }

  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp";
  }

  return null;
}

export function isSvgOrDangerousPayload(buffer: Buffer): boolean {
  const head = buffer.subarray(0, 256).toString("utf8").trimStart().toLowerCase();
  return (
    head.startsWith("<svg") ||
    head.startsWith("<?xml") ||
    head.startsWith("<script") ||
    head.startsWith("<!doctype html") ||
    head.startsWith("<html")
  );
}

export type StoredImageResult = {
  url: string;
  mimeType: DetectedImageType;
  sizeBytes: number;
  width: number | null;
  height: number | null;
};

async function stripExifAndReencode(
  buffer: Buffer,
  mimeType: DetectedImageType
): Promise<{ output: Buffer; width: number | null; height: number | null }> {
  const sharpModule = await import("sharp");
  const sharp = sharpModule.default;

  // By default sharp strips EXIF/GPS metadata unless .withMetadata() is called
  const pipeline = sharp(buffer).rotate();
  let formatted;
  if (mimeType === "image/png") {
    formatted = pipeline.png({ compressionLevel: 8 });
  } else if (mimeType === "image/webp") {
    formatted = pipeline.webp({ quality: 85 });
  } else {
    formatted = pipeline.jpeg({ quality: 85, mozjpeg: true });
  }

  const { data, info } = await formatted.toBuffer({ resolveWithObject: true });
  return {
    output: data,
    width: info.width ?? null,
    height: info.height ?? null,
  };
}

export async function uploadImageSafe(
  inputBuffer: Buffer
): Promise<StoredImageResult> {
  if (inputBuffer.length === 0) {
    throw new Error("Empty file");
  }
  if (inputBuffer.length > MAX_UPLOAD_BYTES) {
    throw new Error("File exceeds maximum size of 5 MB");
  }
  if (isSvgOrDangerousPayload(inputBuffer)) {
    throw new Error("SVG and active HTML payloads are strictly rejected");
  }

  const detectedMime = detectImageMimeFromMagicBytes(inputBuffer);
  if (!detectedMime) {
    throw new Error("Invalid image format. Only JPEG, PNG, and WebP are allowed");
  }

  const { output, width, height } = await stripExifAndReencode(
    inputBuffer,
    detectedMime
  );

  const ext =
    detectedMime === "image/png"
      ? "png"
      : detectedMime === "image/webp"
        ? "webp"
        : "jpg";
  const filename = `${crypto.randomUUID()}.${ext}`;

  // 1) Cloudinary Free Tier if configured
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (cloudName && apiKey && apiSecret) {
    const timestamp = Math.floor(Date.now() / 1000).toString();
    const publicId = `comuna/${crypto.randomUUID()}`;
    const signBase = `public_id=${publicId}&timestamp=${timestamp}${apiSecret}`;
    const signature = crypto.createHash("sha1").update(signBase).digest("hex");

    const form = new FormData();
    form.append(
      "file",
      new Blob([new Uint8Array(output)], { type: detectedMime }),
      filename
    );
    form.append("api_key", apiKey);
    form.append("timestamp", timestamp);
    form.append("public_id", publicId);
    form.append("signature", signature);

    const res = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`,
      { method: "POST", body: form }
    );
    if (!res.ok) {
      throw new Error("Cloudinary upload failed");
    }
    const json = (await res.json()) as { secure_url: string };
    return {
      url: json.secure_url,
      mimeType: detectedMime,
      sizeBytes: output.length,
      width,
      height,
    };
  }

  // 2) Local filesystem adapter (for dev / CI / testing)
  const uploadDir = path.join(process.cwd(), "public", "uploads");
  await fs.mkdir(uploadDir, { recursive: true });
  await fs.writeFile(path.join(uploadDir, filename), output);

  return {
    url: `/uploads/${filename}`,
    mimeType: detectedMime,
    sizeBytes: output.length,
    width,
    height,
  };
}
