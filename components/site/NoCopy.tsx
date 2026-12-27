import { NO_COPY } from "@/lib/edge-copies";

/**
 * Stands where a page left something out because nobody answered in time as it was drawn: Google's button while Supabase is slow,
 * or who sent somebody while the database is. The page is right for this visitor, and no copy of it is kept for the next (decision 0064).
 */
export const NoCopy = () => <span hidden {...{ [NO_COPY]: "" }} />;
