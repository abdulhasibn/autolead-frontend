import { beforeEach, describe, expect, it, vi } from "vitest"

const set = vi.fn()
const auth = vi.fn()
const logout = vi.fn()

vi.mock("next/headers", () => ({ cookies: async () => ({ set }) }))
vi.mock("@/lib/auth", () => ({ auth: () => auth() }))
vi.mock("../api", () => ({ logout: (...a: unknown[]) => logout(...a) }))
vi.mock("@/features/finance/api", () => ({ lockVault: vi.fn().mockResolvedValue(undefined) }))
vi.mock("@/features/finance/session", () => ({ clearFinanceSession: vi.fn().mockResolvedValue(undefined) }))

import { revokeSessionAction } from "../actions"
import { SIGNED_OUT_COOKIE } from "../signed-out"

const SESSION = { accessToken: "a", user: { id: "user-1" } }

function markerSet() {
  return set.mock.calls.find(([name]) => name === SIGNED_OUT_COOKIE)
}

describe("revokeSessionAction", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    auth.mockResolvedValue(SESSION)
    logout.mockResolvedValue(undefined)
  })

  it.each(["local", "global"] as const)("%s: revokes on the API and marks this browser signed out", async (scope) => {
    const before = Date.now()
    expect(await revokeSessionAction(scope)).toEqual({ ok: true, data: undefined })
    expect(logout).toHaveBeenCalledWith(scope)
    const call = markerSet()
    expect(call).toBeTruthy()
    expect(Number(call![1])).toBeGreaterThanOrEqual(before)
    expect(call![2]).toMatchObject({ httpOnly: true, path: "/" })
  })

  it("local: still marks signed out when the API call fails", async () => {
    logout.mockRejectedValue(new Error("down"))
    expect((await revokeSessionAction("local")).ok).toBe(false)
    expect(markerSet()).toBeTruthy()
  })

  it("global: stays signed in (no marker) when the API call fails", async () => {
    logout.mockRejectedValue(new Error("down"))
    expect((await revokeSessionAction("global")).ok).toBe(false)
    expect(markerSet()).toBeUndefined()
  })

  it("marks signed out even when there's no backend session left to revoke", async () => {
    auth.mockResolvedValue({ ...SESSION, error: "RefreshTokenError" })
    expect((await revokeSessionAction("local")).ok).toBe(true)
    expect(logout).not.toHaveBeenCalled()
    expect(markerSet()).toBeTruthy()
  })

  it("rejects an unknown scope without touching anything", async () => {
    expect((await revokeSessionAction("everything")).ok).toBe(false)
    expect(set).not.toHaveBeenCalled()
  })
})
