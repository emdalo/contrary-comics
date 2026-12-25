import { upload } from "@vercel/blob/client";
import { ArrowLeft, ArrowRight, Plus, X } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { isWebUrl, mediaKind, MAX_UPLOAD_MB, type Media } from "@/lib/comics/model";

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

export function MediaField({
  media,
  uploadsEnabled,
  onChange,
  onBusy,
}: {
  media: Media[];
  uploadsEnabled: boolean;
  onChange: (update: (media: Media[]) => Media[]) => void;
  onBusy: (busy: boolean) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [link, setLink] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  async function uploadFiles(files: File[]) {
    if (!files.length) return;
    onBusy(true);
    setError("");
    const failed: string[] = [];
    for (const [i, original] of files.entries()) {
      setStatus(`Uploading ${i + 1} of ${files.length}…`);
      try {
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
        const blob = await upload(`comics/${file.name.replace(/[^\w.-]+/g, "-")}`, file, {
          access: "public",
          handleUploadUrl: "/api/admin/media",
          multipart: file.size > 20 * 1024 * 1024,
        });
        const kind = file.type.startsWith("video/") ? "video" : "image";
        onChange((current) => [...current, { url: blob.url, kind }]);
      } catch (e) {
        failed.push(`${original.name}: ${(e as Error).message}`);
      }
    }
    setStatus("");
    setError(failed.join(" "));
    onBusy(false);
  }

  function addLink() {
    const url = link.trim();
    if (!url) return;
    if (!isWebUrl(url)) return setError("A link must start with http:// or https://");
    setError("");
    onChange((current) => [...current, { url, kind: mediaKind(url) }]);
    setLink("");
  }

  const move = (from: number, to: number) =>
    onChange((current) => {
      const next = [...current];
      next.splice(to, 0, ...next.splice(from, 1));
      return next;
    });

  return (
    <div
      className="rounded-md border border-dashed border-line p-3"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        if (uploadsEnabled) void uploadFiles([...e.dataTransfer.files]);
      }}
    >
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
        {media.map((m, i) => (
          <figure key={`${m.url}-${i}`} className="rounded-md border border-line bg-surface p-1">
            {m.kind === "image" ? (
              <img src={m.url} alt="" className="aspect-square w-full object-contain" />
            ) : m.kind === "video" ? (
              <video src={m.url} controls className="aspect-square w-full" />
            ) : (
              <a
                href={m.url}
                target="_blank"
                rel="noreferrer"
                className="flex aspect-square items-center justify-center break-all p-1 text-center text-xs text-teal"
              >
                {m.url.slice(0, 60)}
              </a>
            )}
            <figcaption className="mt-1 flex items-center justify-between text-muted">
              <button
                type="button"
                aria-label="Move earlier"
                disabled={i === 0}
                className="disabled:opacity-30"
                onClick={() => move(i, i - 1)}
              >
                <ArrowLeft className="size-4" />
              </button>
              <span className="text-[10px]">{i === 0 ? "Cover" : i + 1}</span>
              <button
                type="button"
                aria-label="Move later"
                disabled={i === media.length - 1}
                className="disabled:opacity-30"
                onClick={() => move(i, i + 1)}
              >
                <ArrowRight className="size-4" />
              </button>
              <button
                type="button"
                aria-label="Remove"
                className="text-danger"
                onClick={() => onChange((current) => current.filter((_, at) => at !== i))}
              >
                <X className="size-4" />
              </button>
            </figcaption>
          </figure>
        ))}
        <button
          type="button"
          aria-label="Add photos or videos"
          disabled={!uploadsEnabled || Boolean(status)}
          onClick={() => input.current?.click()}
          className="flex aspect-square items-center justify-center rounded-md border border-line bg-surface text-teal hover:border-teal disabled:opacity-40"
        >
          <Plus className="size-8" />
        </button>
      </div>
      <input
        ref={input}
        type="file"
        multiple
        hidden
        accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime"
        onChange={(e) => {
          void uploadFiles([...(e.target.files ?? [])]);
          e.target.value = "";
        }}
      />
      <p className="mt-2 text-xs text-subtle">
        {uploadsEnabled
          ? "Click + or drop photos and videos here. The first item is the cover."
          : "File upload is not switched on yet: no storage is connected. Links work already."}
      </p>
      <p className="mt-1 text-xs text-subtle">
        Maximum size: photos any size (shrunk automatically to 2000 px), videos and GIFs{" "}
        {MAX_UPLOAD_MB} MB per file. All files together: 1 GB (free plan).
      </p>
      <div className="mt-3 flex gap-2">
        <Input
          aria-label="Photo or video link"
          value={link}
          placeholder="Or paste a link to a photo or video (e.g. YouTube)"
          onChange={(e) => setLink(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            addLink();
          }}
        />
        <Button type="button" variant="outline" onClick={addLink}>
          Add link
        </Button>
      </div>
      {status && <p className="mt-2 text-sm text-teal">{status}</p>}
      {error && <p className="mt-2 text-sm text-danger">{error}</p>}
    </div>
  );
}
