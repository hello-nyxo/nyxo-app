import createMiddleware from "next-intl/middleware";
import { NextRequest, NextResponse } from "next/server";
import { routing } from "./lib/i18n/routing";

const intlMiddleware = createMiddleware(routing);

// A blog post has one URL, in the language it is written in. Detecting the
// visitor's language there would send Finnish browsers to /fi/blog/<post>,
// which redirects straight back to the English post, forever.
const blogPostMiddleware = createMiddleware({ ...routing, localeDetection: false });
const BLOG_POST = /^\/(?:en\/|fi\/)?blog\/[^/]+\/?$/;

const UNSUPPORTED_LOCALES = ["sv", "es", "de", "fr"];

export default function proxy(request: NextRequest) {
  const { hostname, pathname } = request.nextUrl;

  // www → non-www redirect
  if (hostname === "www.nyxo.app") {
    const url = request.nextUrl.clone();
    url.hostname = "nyxo.app";
    return NextResponse.redirect(url, 301);
  }

  // Redirect old locale prefixes that are no longer supported
  for (const locale of UNSUPPORTED_LOCALES) {
    const prefix = `/${locale}`;
    if (pathname === prefix || pathname.startsWith(`${prefix}/`)) {
      const rest = pathname.slice(prefix.length) || "/";
      const url = request.nextUrl.clone();
      url.pathname = rest;
      return NextResponse.redirect(url, 301);
    }
  }

  const response = (BLOG_POST.test(pathname) ? blogPostMiddleware : intlMiddleware)(request);
  if (/^\/(?:fi\/|en\/)?dashboard\/?$/.test(pathname)) {
    response.headers.set("Referrer-Policy", "no-referrer");
    response.headers.set("X-Robots-Tag", "noindex");
    response.headers.set("Content-Security-Policy", "frame-ancestors 'none'; connect-src 'self'; form-action 'none'; object-src 'none'");
  }
  return response;
}

export const config = {
  matcher: ["/", "/(fi|en)/:path*", "/((?!api|_next|images|.*\\..*).*)"],
};
