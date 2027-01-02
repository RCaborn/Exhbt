import type { MetadataRoute } from "next";
import { affiliatesSwitch } from "@/lib/affiliates-switch-server";
import { marketingSitemapPages } from "@/lib/seo";

// Made again at most once a minute, because the affiliates' switch is read at runtime.
export const revalidate = 60;

/**
 * The public marketing pages, with `lastmod` where a date is recorded (the legal pages; lib/legal.ts).
 * Roadmaps, accounts and /start (ads only) are left out, and so are /demo and /demo/<slug>: the example
 * portfolio is kept out of search (lib/seo.ts, decision 0038). Each portfolio host has its own sitemap
 * (app/(portfolio)/p/[username]/sitemap.xml).
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  return marketingSitemapPages(await affiliatesSwitch());
}
