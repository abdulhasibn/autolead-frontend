/**
 * The jwt callback drops a session cookie that a late response put back after
 * sign-out (only reproducible over real network latency, so unit-tested here).
 */
import type { JWT } from "next-auth/jwt"
import { beforeEach, describe, expect, it, vi } from "vitest"

type Config = { callbacks: { jwt: (args: { token: JWT; user?: unknown }) => Promise<JWT | null> } }
let lazyConfig: (req: Request | undefined) => Promise<Config>
let headerCookie = ""

vi.mock("next-auth", () => ({
  default: (cfg: typeof lazyConfig) => {
    lazyConfig = cfg
    return { auth: vi.fn(), handlers: {}, signIn: vi.fn(), signOut: vi.fn() }
  },
  CredentialsSignin: class extends Error {},
}))
vi.mock("next-auth/providers/credentials", () => ({ default: (c: unknown) => c }))
vi.mock("next/headers", () => ({ headers: async () => new Headers({ cookie: headerCookie }) }))
vi.mock("@/lib/env", () => ({ env: { API_BASE_URL: "http://api.test" } }))

await import("../auth")

const LOGIN_AT = 1_000_000
const token = (extra: Partial<JWT> = {}): JWT =>
  ({
    sub: "user-1",
    accessToken: "a",
    refreshToken: "r",
    accessTokenExpiresAt: Date.now() + 10 * 60_000,
    phone: null,
    avatarUrl: null,
    roles: ["admin"],
    loginAt: LOGIN_AT,
    ...extra,
  }) as JWT

async function jwtFor(cookie: string, via: "request" | "headers" = "request") {
  headerCookie = via === "headers" ? cookie : ""
  const req = via === "request" ? new Request("https://app.test/leads", { headers: { cookie } }) : undefined
  return (await lazyConfig(req)).callbacks.jwt
}

describe("auth jwt callback and the signed-out marker", () => {
  beforeEach(() => {
    headerCookie = ""
  })

  it("keeps a session when the browser never signed out", async () => {
    const jwt = await jwtFor("")
    expect(await jwt({ token: token() })).toMatchObject({ sub: "user-1" })
  })

  it("drops a session that began before this browser signed out (proxy / route handler)", async () => {
    const jwt = await jwtFor(`al_signed_out=${LOGIN_AT + 5}`)
    expect(await jwt({ token: token() })).toBeNull()
  })

  it("drops it in Server Components too, reading the request headers", async () => {
    const jwt = await jwtFor(`al_signed_out=${LOGIN_AT + 5}`, "headers")
    expect(await jwt({ token: token() })).toBeNull()
  })

  it("drops a pre-existing session that has no loginAt", async () => {
    const jwt = await jwtFor(`al_signed_out=${LOGIN_AT}`)
    expect(await jwt({ token: token({ loginAt: undefined }) })).toBeNull()
  })

  it("keeps a session signed in after the sign-out", async () => {
    const jwt = await jwtFor(`al_signed_out=${LOGIN_AT - 5}`)
    expect(await jwt({ token: token() })).toMatchObject({ sub: "user-1" })
  })

  it("a fresh sign-in gets a loginAt later than an existing marker", async () => {
    const marker = Date.now() - 1
    const jwt = await jwtFor(`al_signed_out=${marker}`)
    const signedIn = await jwt({
      token: { sub: "user-1" } as JWT,
      user: { accessToken: "a", refreshToken: "r", accessTokenExpiresAt: Date.now() + 60_000, roles: [] },
    })
    expect(signedIn?.loginAt).toBeGreaterThan(marker)
    expect(await jwt({ token: signedIn! })).not.toBeNull()
  })
})
