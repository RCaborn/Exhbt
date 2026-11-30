import type { Project } from "@/lib/ai/schemas";

/**
 * One project idea: title, length, brief, what you end up with, and the gaps it closes. Flat by itself: in a roadmap's
 * views it lies inside a card that has the satin finish, and a card inside a card stays flat (Astryx's Card page). Where
 * it lies on the page itself, the page gives it the finish through `className` (the saved ideas, decision 0034).
 *
 * `chosen`: the idea whose "Email me a link" brought the person back here (lib/roadmap/chosen.ts). Its edge turns ink,
 * as a card under the pointer does, and one line says so in words above its buttons, so the mark is not colour alone.
 * The line promises no button: on a full plan the footer gives the reason instead.
 */
export function IdeaCard({
  idea,
  control,
  footer,
  chosen = false,
  className = "",
}: {
  idea: Project;
  control?: React.ReactNode;
  footer?: React.ReactNode;
  chosen?: boolean;
  className?: string;
}) {
  return (
    <div className={`rounded-[16px] border p-5 sm:p-6 ${chosen ? "border-ink ring-1 ring-ink" : "border-line"} ${className}`.trim()}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h2 className="text-[1.375rem]">{idea.title}</h2>
        <div className="flex items-center gap-3">
          <span className="chip font-mono">
            {idea.weeks} {idea.weeks === 1 ? "week" : "weeks"}
          </span>
          {control}
        </div>
      </div>
      <p className="mt-2 text-graphite">{idea.brief}</p>
      <dl className="mt-4 grid gap-3 text-[0.95rem] sm:grid-cols-2">
        <div>
          <dt className="text-sm text-graphite">You end up with</dt>
          <dd className="font-medium">{idea.deliverable}</dd>
        </div>
        {idea.closesGaps.length > 0 && (
          <div>
            <dt className="text-sm text-graphite">Closes</dt>
            <dd className="font-medium">{idea.closesGaps.join(", ")}</dd>
          </div>
        )}
      </dl>
      {chosen && <p className="mt-4 font-semibold text-ink">You chose this idea.</p>}
      {footer && <div className={chosen ? "mt-3" : "mt-4"}>{footer}</div>}
    </div>
  );
}
