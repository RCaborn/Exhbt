/**
 * Whether a visitor can open somebody's page: the plan has a public one, there is an address, and a published project is on it.
 * A file of its own, because the editor asks it of every page (components/portfolio-editor/ui/SaveStatus.tsx).
 */
export const isLive = (p: { publicPlan: boolean; username: string | null; published: readonly string[]; hidden: readonly string[] }): boolean => p.publicPlan && Boolean(p.username) && p.published.some((id) => !p.hidden.includes(id));
