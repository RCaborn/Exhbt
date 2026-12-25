/**
 * Links must be https (no javascript:, data: or http:). In a file of its own, because the words of a project are drawn in the
 * browser too (RichText in ImageZoom), and blocks.ts would bring the whole check of a project with it, to every visitor.
 */
export function safeHref(href: string | undefined): string | null {
  if (!href) return null;
  try {
    const u = new URL(href);
    return u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}
