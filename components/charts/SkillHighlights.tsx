import { ArrowUp } from "lucide-react";
import { Tick } from "@/components/ui/Tick";

/**
 * The two lists that go with a skill radar, under it or (on the roadmap's Gaps from 64rem) beside it:
 * "Level up next" (every skill below what the job asks, biggest shortfall first) and "In the bag"
 * (every skill at or above it). Together they list each axis once, for the view the radar is showing.
 * They carry the chart's meaning in words, so the radar can stay free of numbers. The markers match
 * the ones on the radar's labels.
 */

/** Arrow in an ink ring: a skill to level up. */
export function UpMarker() {
  return (
    <span aria-hidden className="inline-flex size-4 shrink-0 items-center justify-center rounded-full border border-ink bg-surface">
      <ArrowUp size={10} strokeWidth={3} />
    </span>
  );
}

/** The green tick used for strengths elsewhere in the roadmap: a skill in the bag. */
export function BagMarker() {
  return (
    <Tick size="xs" />
  );
}

/**
 * `className` places the lists. The default gap above them parts them from the chart when they sit under it, and
 * beside it (the roadmap's Gaps from 64rem) starts them about level with the chart's title. When the radar offers
 * After it stacks both views' lists in one place, and the gap comes from its wrapper instead of this default.
 */
export function SkillHighlights({ up, bag, className = "mt-6" }: { up: string[]; bag: string[]; className?: string }) {
  if (up.length === 0 && bag.length === 0) return null;
  return (
    <div className={`grid gap-3 sm:grid-cols-[repeat(auto-fit,minmax(11rem,1fr))] ${className}`}>
      {up.length > 0 && <Group title="Level up next" marker={<UpMarker />} skills={up} />}
      {bag.length > 0 && <Group title="In the bag" marker={<BagMarker />} skills={bag} />}
    </div>
  );
}

function Group({ title, marker, skills }: { title: string; marker: React.ReactNode; skills: string[] }) {
  return (
    <div className="rounded-[var(--radius)] bg-mist px-4 py-3.5">
      <p className="flex items-center gap-2 font-semibold">
        {marker}
        {title}
      </p>
      <ul aria-label={title} className="mt-1.5 space-y-0.5 pl-6">
        {skills.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ul>
    </div>
  );
}
