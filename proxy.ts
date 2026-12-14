import { NextResponse, type NextRequest } from "next/server";
import {
  storeCategorySlugExists,
  storeProductSkuExists,
  storeProductSlugExists,
} from "@/lib/catalog";

const existingSingleSegmentRoutes = new Set([
  "/about",
  "/admin",
  "/agent-home",
  "/api",
  "/cart",
  "/categories",
  "/checkout",
  "/contact",
  "/forgot-password",
  "/orders",
  "/privacy-policy",
  "/profile",
  "/reset-password",
  "/returns-refunds",
  "/robots.txt",
  "/search",
  "/shipping-policy",
  "/sign-in",
  "/sign-up",
  "/sitemap.xml",
  "/terms-and-conditions",
  "/verify-email",
  "/wishlist",
  "/llms.txt",
]);

function acceptsMarkdown(acceptHeader: string | null) {
  if (!acceptHeader) return false;

  return acceptHeader.split(",").some((mediaRange) => {
    const [mediaType, ...parameters] = mediaRange.split(";");
    if (mediaType.trim().toLowerCase() !== "text/markdown") return false;

    const quality = parameters
      .map((parameter) => parameter.trim())
      .find((parameter) => parameter.toLowerCase().startsWith("q="));

    return !quality || Number(quality.slice(2)) > 0;
  });
}

export async function proxy(request: NextRequest) {
  if (
    request.nextUrl.pathname === "/" &&
    acceptsMarkdown(request.headers.get("accept"))
  ) {
    const response = NextResponse.rewrite(new URL("/agent-home", request.url));
    response.headers.set("Vary", "Accept");
    return response;
  }

  return checkPublicDynamicRoute(request);
}

async function checkPublicDynamicRoute(request: NextRequest) {
  const segments = request.nextUrl.pathname.split("/").filter(Boolean);

  if (segments.length === 1) {
    const path = `/${segments[0]}`;
    if (existingSingleSegmentRoutes.has(path)) return NextResponse.next();

    const slug = decodeRouteSegment(segments[0]);
    if (slug && (await storeProductSlugExists(slug))) {
      return NextResponse.next();
    }

    return notFoundResponse();
  }

  if (segments.length === 2) {
    const first = `/${segments[0]}`;
    const value = decodeRouteSegment(segments[1]);
    if (!value) return notFoundResponse();

    if (first === "/category" && !(await storeCategorySlugExists(value))) {
      return notFoundResponse();
    }

    if (first === "/product" && !(await storeProductSkuExists(value))) {
      return notFoundResponse();
    }

    if (first === "/products" && !(await storeProductSlugExists(value))) {
      return notFoundResponse();
    }
  }

  return NextResponse.next();
}

function decodeRouteSegment(segment: string): string | null {
  try {
    return decodeURIComponent(segment);
  } catch {
    return null;
  }
}

function notFoundResponse() {
  return new Response(
    "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><meta name=\"robots\" content=\"noindex\"><title>Page not found | Tulsimalas</title><style>*{box-sizing:border-box}body{margin:0;background:#f7f6f2;color:#1f2924;font-family:Arial,sans-serif}main{min-height:100vh;display:grid;place-items:center;padding:24px}.card{width:min(100%,720px);padding:clamp(28px,6vw,72px);border:1px solid #e6e2d9;background:#fff}.kicker{color:#66776d;font-size:12px;letter-spacing:.16em;text-transform:uppercase}h1{margin:18px 0;font-size:clamp(36px,7vw,64px);font-weight:500;letter-spacing:-.06em;line-height:1.04}p{line-height:1.7;color:#626b66}a{display:inline-flex;margin-top:12px;padding:12px 18px;background:#203d34;color:#fff;text-decoration:none}</style></head><body><main><section class=\"card\"><p class=\"kicker\">404 · Page not found</p><h1>This page isn’t here</h1><p>The link may be out of date, or the page may have moved. Browse the store or search for a product instead.</p><a href=\"/\">Go to the store</a></section></main></body></html>",
    {
      status: 404,
      headers: {
        "Cache-Control": "no-store",
        "Content-Type": "text/html; charset=utf-8",
        "X-Content-Type-Options": "nosniff",
        "X-Robots-Tag": "noindex",
      },
    },
  );
}

export const config = {
  matcher: ["/", "/:slug", "/category/:slug", "/product/:sku", "/products/:slug"],
};
