import type { Project } from "@/lib/ai/schemas";

/**
 * One project idea: title, length, brief, what you end up with, and the gaps it closes. Flat by itself: in a roadmap's
 * views it lies inside a card that has the satin finish, and a card inside a card stays flat (Astryx's Card page). Where
 * it lies on the page itself, the page gives it the finish through `className` (the saved ideas, decision 0034).
 */
export function IdeaCard({
  idea,
  control,
  footer,
  className = "",
}: {
  idea: Project;
  control?: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`rounded-[16px] border border-line p-5 sm:p-6 ${className}`.trim()}>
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
      {footer && <div className="mt-4">{footer}</div>}
    </div>
  );
}
