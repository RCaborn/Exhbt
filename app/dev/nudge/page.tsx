import { notFound } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/store";
import { Parked } from "./Parked";

/** Development and tests only (no Supabase, not production): the fault components/site/Nudge.tsx is there for, every time. */
export default function Page() {
  if (process.env.NODE_ENV === "production" || isSupabaseConfigured()) notFound();
  return <Parked />;
}
