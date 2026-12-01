/**
 * "This browser signed out at T" marker.
 *
 * Signing out deletes the Auth.js session cookie, but every response that
 * reads the session (the proxy on each page/RSC request, /api/auth/session)
 * re-issues that cookie with a fresh expiry. A request sent with the old
 * cookie just before sign-out (Next re-prefetches visible links as soon as the
 * sign-out Server Action changes a cookie) can come back after the deletion
 * and put the whole session back. Over real network latency this happens
 * every time; on localhost the requests finish first, so CI never saw it.
 *
 * So sign-out also leaves this marker, which nothing but sign-out writes, and
 * the `jwt` callback refuses any session that was signed in at or before it.
 * A resurrected cookie is then dropped on its next use, everywhere.
 *
 * Pure: no Next imports, so the proxy, the auth config and tests can share it.
 */

export const SIGNED_OUT_COOKIE = "al_signed_out"

/**
 * Outlives any session cookie issued before sign-out (Auth.js default maxAge
 * is 30 days), so a resurrected cookie can never outlive its marker.
 */
export const SIGNED_OUT_COOKIE_MAX_AGE = 31 * 24 * 60 * 60

export function signedOutCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: SIGNED_OUT_COOKIE_MAX_AGE,
  }
}

/** Value of `name` in a raw `Cookie:` header, or undefined. */
export function readCookie(header: string | null | undefined, name: string): string | undefined {
  if (!header) return undefined
  for (const part of header.split(";")) {
    const eq = part.indexOf("=")
    if (eq === -1) continue
    if (part.slice(0, eq).trim() === name) return decodeURIComponent(part.slice(eq + 1).trim())
  }
  return undefined
}

/**
 * True when a session signed in at `loginAt` (ms) belongs to before the
 * browser's last sign-out. Sessions from before `loginAt` existed count as
 * signed in at 0. A missing or unreadable marker never signs anyone out.
 */
export function isSignedOutSession(loginAt: number | undefined, marker: string | undefined): boolean {
  if (!marker) return false
  const signedOutAt = Number(marker)
  if (!Number.isFinite(signedOutAt) || signedOutAt <= 0) return false
  return (loginAt ?? 0) <= signedOutAt
}
