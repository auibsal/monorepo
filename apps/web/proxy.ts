import { internationalizationMiddleware } from "@repo/internationalization/proxy";
import { NextRequest, NextResponse } from "next/server";
import { FIRST_VISIT_COOKIE, firstVisitToArabic } from "@/lib/i18n/first-visit";
import {
  contentSecurityPolicy,
  createNonce,
  scriptHash,
  securityOptionsWith,
  telegramMiniApp,
  withNonce,
  withSecurityHeaders,
} from "@/lib/security/proxy";
import { themeScript } from "@/lib/theme";

export const config = {
  // Every page, in both languages: the public site, Membership and the Diwan. Not the
  // API routes, the design system's files (/diwan/media/design/kit),
  // the service worker, the manifest, the feeds or static files.
  matcher: [
    "/((?!api/|_design|diwan/media/design/kit/|ar/diwan/media/design/kit/|_next/static|_next/image|favicon.ico|robots.txt|calendar.ics|sw.js|manifest.webmanifest|icons/|\\.well-known|sitemap.xml|.*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|pdf|docx?|xlsx?|zip|webmanifest)).*)",
  ],
};

const securityOptions = securityOptionsWith();

// The daily word is also the Telegram bot's Main App: Telegram's web app
// shows Mini Apps in a frame, so that page (and only that page) may be framed
// by it.
const WORD_GAME = /^(\/[a-z]{2})?\/qirtas\/games\/word\/?$/u;
const miniAppOptions = telegramMiniApp(securityOptions);

// Your account and the Diwan (the (account) and diwan route groups, which
// render for each request): their scripts need a per-request nonce instead
// of 'unsafe-inline'. The public site is prerendered, so it keeps the
// static policy.
const PER_REQUEST =
  /^(\/[a-z]{2})?\/(account|auth|chapters\/[a-z0-9-]+\/petition|company\/auditions|continue|diwan|forgot-password|forms|get-involved|invite|partners\/(apply|dashboard)|qirtas\/(read|write)|sign-in|sign-up|welcome)(\/|$)/u;
const themeHash = scriptHash(themeScript);

// English has no prefix (AGENTS.md, URLs): "/en/..." is the same page
// without it, for good, so the redirect is permanent (308), not
// next-intl's temporary one.
const ENGLISH_PREFIX = /^\/en(\/|$)/u;

// The proxy picks the language and sets the security headers. Sign-in and
// permissions stay in the browser (UX) and in Row Level Security and the
// API routes (security); the members' pages and the Diwan check them client-side.
export default async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  if (ENGLISH_PREFIX.test(path)) {
    const url = request.nextUrl.clone();
    url.pathname = path.replace(ENGLISH_PREFIX, "/");
    return withSecurityHeaders(
      NextResponse.redirect(url, 308),
      securityOptions
    );
  }
  // A first visit goes to the browser's language (7h); the cookie marks
  // every later one, which follows its address.
  if (firstVisitToArabic(request)) {
    const url = request.nextUrl.clone();
    url.pathname = path === "/" ? "/ar" : `/ar${path}`;
    const response = NextResponse.redirect(url, 307);
    response.cookies.set(FIRST_VISIT_COOKIE, "1", {
      maxAge: 60 * 60 * 24 * 365,
      path: "/",
      sameSite: "lax",
    });
    return withSecurityHeaders(response, securityOptions);
  }
  const response = await serve(request, path);
  if (!request.cookies.has(FIRST_VISIT_COOKIE)) {
    response.cookies.set(FIRST_VISIT_COOKIE, "1", {
      maxAge: 60 * 60 * 24 * 365,
      path: "/",
      sameSite: "lax",
    });
  }
  return response;
}

const serve = async (request: NextRequest, path: string) => {
  if (PER_REQUEST.test(path)) {
    const options = withNonce(securityOptions, createNonce(), [
      await themeHash,
    ]);
    // Next reads the nonce from the request's policy and puts it on the
    // scripts it renders.
    const headers = new Headers(request.headers);
    headers.set("Content-Security-Policy", contentSecurityPolicy(options));
    return withSecurityHeaders(
      internationalizationMiddleware(new NextRequest(request, { headers })),
      options
    );
  }
  return withSecurityHeaders(
    internationalizationMiddleware(request),
    WORD_GAME.test(path) ? miniAppOptions : securityOptions
  );
};
