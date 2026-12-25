import { createAuthClient } from "better-auth/react";

/** Browser side of sign-in. Talks to this site's own /api/auth/*. */
export const authClient = createAuthClient();

/** Sign out, then reload so nothing of the old session stays on screen. */
export async function signOut(redirectTo = "/"): Promise<void> {
  const { error } = await authClient.signOut();
  if (error) throw new Error(error.message ?? "Sign-out failed");
  window.location.href = redirectTo;
}
