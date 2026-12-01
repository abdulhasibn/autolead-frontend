import { CredentialsSignin } from "next-auth"
import { API_UNAVAILABLE } from "@/lib/login-error"

/** The API is down, timed out or answered 5xx while signing in. Its `code` reaches the login form. */
export class ApiUnavailableError extends CredentialsSignin {
  override code = API_UNAVAILABLE
}

const AUTH_API_TIMEOUT_MS = 10_000

/**
 * fetch for the sign-in calls: a network failure, timeout or 5xx throws
 * ApiUnavailableError; any other response (401, 4xx) is returned to the caller.
 */
export async function fetchAuthApi(url: string, init: RequestInit = {}, fetchImpl: typeof fetch = fetch): Promise<Response> {
  let res: Response
  try {
    res = await fetchImpl(url, { signal: AbortSignal.timeout(AUTH_API_TIMEOUT_MS), ...init })
  } catch {
    throw new ApiUnavailableError()
  }
  if (res.status >= 500) throw new ApiUnavailableError()
  return res
}
