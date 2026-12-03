import { auth } from "@/lib/auth"
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server"

const PUBLIC_PATHS = ["/login", "/forgot-password"]

const authProxy = auth((req) => {
  const { pathname } = req.nextUrl
  const session = req.auth

  const isLoggedIn = !!session
  const hasRefreshError = session?.error === "RefreshTokenError"
  const isAuthPage = PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`))

  // Refresh failed — clear session and send to login
  if (hasRefreshError && !isAuthPage) {
    const loginUrl = new URL("/login", req.url)
    loginUrl.searchParams.set("error", "SessionExpired")
    return NextResponse.redirect(loginUrl)
  }

  // Unauthenticated user trying to access a protected route
  if (!isLoggedIn && !isAuthPage) {
    const loginUrl = new URL("/login", req.url)
    loginUrl.searchParams.set("callbackUrl", pathname)
    return NextResponse.redirect(loginUrl)
  }

  // Authenticated user hitting the login page — send to dashboard
  if (isLoggedIn && !hasRefreshError && isAuthPage) {
    return NextResponse.redirect(new URL("/dashboard", req.url))
  }

  // Lets server code (the finance 423 handler) build a `?next=` back-link.
  const requestHeaders = new Headers(req.headers)
  requestHeaders.set("x-pathname", pathname + req.nextUrl.search)
  return NextResponse.next({ request: { headers: requestHeaders } })
})

/**
 * The auth config is lazy (it reads the signed-out marker per request), and
 * with a lazy config next-auth's `auth(handler)` resolves to the middleware
 * asynchronously, so it can't be the default export itself.
 */
export default async function proxy(req: NextRequest, ev: NextFetchEvent) {
  const run = await authProxy
  // Typed as a route handler; as a proxy next-auth forwards (req, event) as is.
  return run(req, ev as unknown as Parameters<typeof run>[1])
}

export const config = {
  matcher: [
    /*
     * Match all paths except:
     * - api (NextAuth session/csrf must not re-enter this proxy)
     * - _next/static, _next/image
     * - favicon.ico, sitemap.xml, robots.txt
     * - public image assets
     */
    "/((?!api|_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|.*\\.(?:png|jpg|jpeg|gif|svg|ico|webp)$).*)",
  ],
}
