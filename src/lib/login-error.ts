/** `code` the sign-in returns when the API couldn't be reached or failed (not a wrong password). */
export const API_UNAVAILABLE = "api_unavailable"

export const LOGIN_ERROR_MESSAGES = {
  invalid: "Invalid email or password. Please try again.",
  unavailable: "Can't reach the server right now. Please try again later.",
  server: "Something went wrong on the server. Please try again later.",
} as const

/**
 * What the login form shows for a `signIn("credentials", { redirect: false })`
 * result. Only a plain `CredentialsSignin` means the email or password is wrong.
 */
export function loginErrorMessage(result: { error?: string; code?: string } | undefined): string | null {
  if (!result?.error) return null
  if (result.code === API_UNAVAILABLE) return LOGIN_ERROR_MESSAGES.unavailable
  if (result.error === "CredentialsSignin") return LOGIN_ERROR_MESSAGES.invalid
  return LOGIN_ERROR_MESSAGES.server
}
