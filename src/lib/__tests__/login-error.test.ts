import { describe, expect, it, vi } from "vitest"
import { ApiUnavailableError, fetchAuthApi } from "@/lib/auth-api"
import { API_UNAVAILABLE, LOGIN_ERROR_MESSAGES, loginErrorMessage } from "@/lib/login-error"

// next-auth's entry needs the Next.js runtime; only its CredentialsSignin base class is used here.
vi.mock("next-auth", () => ({
  CredentialsSignin: class CredentialsSignin extends Error {
    code = "credentials"
  },
}))

describe("loginErrorMessage", () => {
  it("is empty when sign-in worked", () => {
    expect(loginErrorMessage(undefined)).toBeNull()
    expect(loginErrorMessage({})).toBeNull()
  })

  it("says wrong email or password only for a plain credentials failure", () => {
    expect(loginErrorMessage({ error: "CredentialsSignin", code: "credentials" })).toBe(LOGIN_ERROR_MESSAGES.invalid)
  })

  it("says the server can't be reached when the API is down (AUTH-16)", () => {
    expect(loginErrorMessage({ error: "CredentialsSignin", code: API_UNAVAILABLE })).toBe(LOGIN_ERROR_MESSAGES.unavailable)
  })

  it("shows a server error for any other failure, never 'wrong password'", () => {
    expect(loginErrorMessage({ error: "Configuration" })).toBe(LOGIN_ERROR_MESSAGES.server)
  })
})

describe("fetchAuthApi", () => {
  const url = "http://api.test/auth/login"

  it("returns 2xx and 4xx responses", async () => {
    for (const status of [200, 401, 422]) {
      const res = await fetchAuthApi(url, {}, vi.fn().mockResolvedValue(new Response(null, { status })))
      expect(res.status).toBe(status)
    }
  })

  it("throws ApiUnavailableError on a network failure", async () => {
    const err = await fetchAuthApi(url, {}, vi.fn().mockRejectedValue(new TypeError("fetch failed"))).catch((e) => e)
    expect(err).toBeInstanceOf(ApiUnavailableError)
    expect(err.code).toBe(API_UNAVAILABLE)
  })

  it("throws ApiUnavailableError on a 5xx", async () => {
    await expect(fetchAuthApi(url, {}, vi.fn().mockResolvedValue(new Response(null, { status: 503 })))).rejects.toBeInstanceOf(
      ApiUnavailableError
    )
  })
})
