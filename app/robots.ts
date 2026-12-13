import type { MetadataRoute } from "next";
import { getSiteOrigin } from "@/lib/site-url";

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
        other: {
          "Content-Signal": "search=yes, ai-input=yes, ai-train=no",
        },
      },
    ],
    sitemap: `${origin}/sitemap.xml`,
  };
}
