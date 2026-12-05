import type { MetadataRoute } from "next";

function getSiteOrigin() {
  const configured =
    process.env.NEXT_PUBLIC_SITE_URL ?? process.env.BETTER_AUTH_URL;
  if (!configured) return "http://localhost:3000";
  try {
    return new URL(configured).origin;
  } catch {
    return "http://localhost:3000";
  }
}

export default function robots(): MetadataRoute.Robots {
  const origin = getSiteOrigin();
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/admin",
          "/api",
          "/cart",
          "/checkout",
          "/orders",
          "/profile",
          "/sign-in",
          "/sign-up",
          "/wishlist",
        ],
      },
    ],
    sitemap: `${origin}/sitemap.xml`,
  };
}
