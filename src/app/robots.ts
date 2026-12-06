import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

// Personal results pages are client-only and hold no indexable content.
const PRIVATE = ["/processing", "/wrapped", "/dashboard", "/friendship", "/meme-personality", "/roast", "/share"];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: PRIVATE }],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
