"use server"

import { cookies } from "next/headers"
import { z } from "zod"
import { auth } from "@/lib/auth"
import { actionError, actionOk, validationError, type ActionResult } from "@/lib/action-result"
import { logout } from "./api"
import { lockVault } from "@/features/finance/api"
import { clearFinanceSession } from "@/features/finance/session"
import { SIGNED_OUT_COOKIE, signedOutCookieOptions } from "./signed-out"

const scopeSchema = z.enum(["local", "global"])

/**
 * Revokes the signed-in user's backend session(s) before the client clears
 * its own cookie. Clearing the cookie alone would leave the refresh token
 * valid on the API. The token never leaves the server.
 */
export async function revokeSessionAction(scope: unknown): Promise<ActionResult> {
  const parsed = scopeSchema.safeParse(scope)
  if (!parsed.success) return validationError()

  // Finance first: end the unlocked session on the API, then drop its cookie.
  // Best effort — signing out must never be blocked by finance.
  try {
    await lockVault()
  } catch {
    // The session expires on its own.
  }
  await clearFinanceSession().catch(() => undefined)

  const session = await auth()
  // Nothing to revoke: no session, or the API already refused its refresh token.
  if (!session?.accessToken || session.error === "RefreshTokenError") {
    await markSignedOut()
    return actionOk(undefined)
  }

  try {
    await logout(parsed.data)
  } catch (err) {
    // `local` signs out here anyway; `global` stays signed in so the user can retry.
    if (parsed.data === "local") await markSignedOut()
    return actionError(err)
  }
  await markSignedOut()
  return actionOk(undefined)
}

/**
 * Every session this browser signed in to before now is over, even if a
 * late response puts its cookie back. See ./signed-out.ts.
 */
async function markSignedOut(): Promise<void> {
  try {
    const store = await cookies()
    store.set(SIGNED_OUT_COOKIE, String(Date.now()), signedOutCookieOptions())
  } catch {
    // Best effort: the client still clears the session cookie.
  }
}
