import { getRequest } from "@tanstack/react-start/server";
import { auth } from "./server";

/** Thrown when the caller has no valid session. */
export class UnauthorizedError extends Error {
  readonly status = 401;
  constructor() {
    super("Unauthorized");
    this.name = "UnauthorizedError";
  }
}

/**
 * The id of the signed-in user, taken from the session cookie. Never trust a
 * user id sent by the browser.
 */
export async function requireUserId(): Promise<string> {
  const request = getRequest();
  const session = request ? await auth.api.getSession({ headers: request.headers }) : null;
  if (!session?.user) throw new UnauthorizedError();
  return session.user.id;
}
