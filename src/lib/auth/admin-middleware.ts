import { createMiddleware } from "@tanstack/react-start";
import { authMiddleware } from "./middleware";

/**
 * Use on EVERY server function that only the shop owner may call.
 * It first requires a signed-in user, then reads the role from the database.
 * Hiding a button in the browser is not security; this check is.
 */
export const adminMiddleware = createMiddleware({ type: "function" })
  .middleware([authMiddleware])
  .server(async ({ next, context }) => {
    const { getRole } = await import("./role.server");
    if ((await getRole(context.userId)) !== "admin") {
      throw new Error("Forbidden");
    }
    return next();
  });
