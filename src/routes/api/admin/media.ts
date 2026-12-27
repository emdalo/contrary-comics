import { createFileRoute } from "@tanstack/react-router";
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { auth } from "@/lib/auth/server";
import { MAX_UPLOAD_MB } from "@/lib/comics/model";

async function isAdmin(request: Request) {
  if (request.headers.get("sec-fetch-site") !== "same-origin") return false;
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session?.user) return false;
  const { getRole } = await import("@/lib/auth/role.server");
  return (await getRole(session.user.id)) === "admin";
}

const forbidden = () => Response.json({ error: "Forbidden" }, { status: 403 });

/**
 * Hands the admin's browser a short-lived permit to upload one file.
 * GET says where to upload: Cloudinary if it is configured, else Vercel Blob,
 * whose permit is then asked for with POST.
 */
export const Route = createFileRoute("/api/admin/media")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (!(await isAdmin(request))) return forbidden();
        const { cloudinary, uploadPermit } = await import("@/lib/comics/cloudinary.server");
        const config = cloudinary();
        return Response.json(
          { cloudinary: config ? uploadPermit(config) : null },
          { headers: { "cache-control": "no-store" } },
        );
      },
      POST: async ({ request }) => {
        if (!(await isAdmin(request))) return forbidden();
        try {
          const body = (await request.json()) as HandleUploadBody;
          const result = await handleUpload({
            body,
            request,
            onBeforeGenerateToken: async () => ({
              allowedContentTypes: [
                "image/jpeg",
                "image/png",
                "image/webp",
                "image/gif",
                "video/mp4",
                "video/webm",
                "video/quicktime",
              ],
              maximumSizeInBytes: MAX_UPLOAD_MB * 1024 * 1024,
              addRandomSuffix: true,
            }),
          });
          return Response.json(result);
        } catch (error) {
          return Response.json({ error: (error as Error).message }, { status: 400 });
        }
      },
    },
  },
});
