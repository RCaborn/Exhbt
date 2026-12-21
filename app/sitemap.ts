import type { MetadataRoute } from "next";
import { marketingSitemapPages } from "@/lib/seo";

/**
 * The public marketing pages, with `lastmod` where a date is recorded (the legal pages; lib/legal.ts).
 * Roadmaps, accounts and /start (ads only) are left out, and so are /demo and /demo/<slug>: the example
 * portfolio is kept out of search (lib/seo.ts, decision 0038). Each portfolio host has its own sitemap
 * (app/(portfolio)/p/[username]/sitemap.xml).
 */
export default function sitemap(): MetadataRoute.Sitemap {
  return marketingSitemapPages();
}
