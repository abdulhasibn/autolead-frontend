import { describe, expect, it } from "vitest"
import { isSignedOutSession, readCookie, SIGNED_OUT_COOKIE } from "../signed-out"

describe("readCookie", () => {
  it("finds a cookie among others", () => {
    expect(readCookie(`a=1; ${SIGNED_OUT_COOKIE}=1733000000000; __Secure-authjs.session-token=x`, SIGNED_OUT_COOKIE)).toBe(
      "1733000000000"
    )
  })

  it("doesn't match on a name prefix or suffix", () => {
    expect(readCookie(`x${SIGNED_OUT_COOKIE}=1; ${SIGNED_OUT_COOKIE}x=2`, SIGNED_OUT_COOKIE)).toBeUndefined()
  })

  it("is undefined without a header", () => {
    expect(readCookie(null, SIGNED_OUT_COOKIE)).toBeUndefined()
    expect(readCookie("", SIGNED_OUT_COOKIE)).toBeUndefined()
  })
})

describe("isSignedOutSession", () => {
  it("refuses a session that signed in before the browser signed out", () => {
    expect(isSignedOutSession(1_000, "2000")).toBe(true)
    expect(isSignedOutSession(2_000, "2000")).toBe(true)
  })

  it("keeps a session signed in after the sign-out", () => {
    expect(isSignedOutSession(3_000, "2000")).toBe(false)
  })

  it("treats sessions from before loginAt existed as signed in at 0", () => {
    expect(isSignedOutSession(undefined, "2000")).toBe(true)
  })

  it("never signs anyone out without a usable marker", () => {
    expect(isSignedOutSession(undefined, undefined)).toBe(false)
    expect(isSignedOutSession(1_000, "")).toBe(false)
    expect(isSignedOutSession(1_000, "garbage")).toBe(false)
    expect(isSignedOutSession(1_000, "-5")).toBe(false)
  })
})
