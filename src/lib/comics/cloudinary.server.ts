/**
 * Photo storage on Cloudinary. Used only when CLOUDINARY_URL is set; without it
 * photos go to Vercel Blob as before. Server only: it holds the API secret.
 */
import { createHash } from "node:crypto";

export type Cloudinary = { cloudName: string; apiKey: string; apiSecret: string };

/** `CLOUDINARY_URL` as Cloudinary shows it: cloudinary://<key>:<secret>@<cloud>. */
export function cloudinary(value = process.env.CLOUDINARY_URL): Cloudinary | null {
  if (!value?.trim()) return null;
  const url = new URL(value.trim());
  if (url.protocol !== "cloudinary:" || !url.username || !url.password || !url.hostname) {
    throw new Error("CLOUDINARY_URL must look like cloudinary://key:secret@cloud-name");
  }
  return {
    cloudName: url.hostname,
    apiKey: decodeURIComponent(url.username),
    apiSecret: decodeURIComponent(url.password),
  };
}

/** Cloudinary's signature: the parameters in A-Z order, then the secret, as SHA-1. */
export function signature(params: Record<string, string>, secret: string) {
  const query = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join("&");
  return createHash("sha1")
    .update(query + secret)
    .digest("hex");
}

/** A permit for one upload into the shop's folder. Cloudinary rejects it after an hour. */
export function uploadPermit(config: Cloudinary, now = Date.now()) {
  const params = {
    allowed_formats: "jpg,png,webp,gif,mp4,webm,mov",
    folder: "comics",
    timestamp: String(Math.floor(now / 1000)),
  };
  return {
    url: `https://api.cloudinary.com/v1_1/${config.cloudName}/auto/upload`,
    fields: {
      ...params,
      api_key: config.apiKey,
      signature: signature(params, config.apiSecret),
    },
  };
}

/** Let Cloudinary fetch a file from a public address; returns its new address. */
export async function copyFromUrl(config: Cloudinary, source: string): Promise<string> {
  const { url, fields } = uploadPermit(config);
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) form.set(key, value);
  form.set("file", source);
  const response = await fetch(url, { method: "POST", body: form });
  const body = (await response.json()) as { secure_url?: string; error?: { message?: string } };
  if (!response.ok || !body.secure_url) {
    throw new Error(body.error?.message ?? `Cloudinary answered ${response.status}`);
  }
  return body.secure_url;
}
