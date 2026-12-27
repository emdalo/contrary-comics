/** Upload one photo or video from the browser to the shop's photo storage. */
import { upload } from "@vercel/blob/client";
import { MAX_UPLOAD_MB, type Media } from "./model";

const MAX_SIDE = 2000;

/**
 * Re-draw a photo before uploading: smaller files, and the camera's hidden data
 * (often including GPS location) is left behind.
 */
async function shrink(file: File): Promise<File> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => {
    throw new Error(`${file.name}: this photo format cannot be read. Save it as JPEG.`);
  });
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.85));
  if (!blob) throw new Error(`${file.name}: could not process this photo.`);
  return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
}

export async function uploadMedia(original: File): Promise<Media> {
  const file =
    original.type.startsWith("image/") && original.type !== "image/gif"
      ? await shrink(original)
      : original;
  if (file.size > MAX_UPLOAD_MB * 1024 * 1024) {
    const size = Math.ceil(file.size / 1024 / 1024);
    throw new Error(
      `${size} MB is too big (maximum ${MAX_UPLOAD_MB} MB). Put long videos on YouTube and paste the link.`,
    );
  }
  return { url: await store(file), kind: file.type.startsWith("video/") ? "video" : "image" };
}

type Permit = { url: string; fields: Record<string, string> };

async function store(file: File): Promise<string> {
  const response = await fetch("/api/admin/media");
  if (!response.ok) throw new Error(`${file.name}: not allowed to upload. Sign in again.`);
  const { cloudinary } = (await response.json()) as { cloudinary: Permit | null };

  if (!cloudinary) {
    const blob = await upload(`comics/${file.name.replace(/[^\w.-]+/g, "-")}`, file, {
      access: "public",
      handleUploadUrl: "/api/admin/media",
      multipart: file.size > 20 * 1024 * 1024,
    });
    return blob.url;
  }

  const form = new FormData();
  for (const [key, value] of Object.entries(cloudinary.fields)) form.set(key, value);
  form.set("file", file);
  const sent = await fetch(cloudinary.url, { method: "POST", body: form });
  const body = (await sent.json()) as { secure_url?: string; error?: { message?: string } };
  if (!sent.ok || !body.secure_url) {
    throw new Error(`${file.name}: ${body.error?.message ?? "upload failed"}`);
  }
  return body.secure_url;
}
