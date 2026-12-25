"use client";

import { useState, type ComponentProps } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, Plus, X } from "lucide-react";
import { STORY } from "@/components/exhbt-editor/flow/story-words";
import { Button } from "@/components/ui/Button";
import { LIMITS, type FlowStep, type Issue } from "@/lib/exhbt/blocks";
import { moveTurn } from "@/lib/exhbt/story";
import { issuesAt } from "./model";
import { FieldIssues } from "./FieldIssues";
import { TextInput } from "./parts";

/**
 * The process flowchart, edited on the diagram (decision 0007). Drawn like MethodFlow: step
 * boxes joined by arrows, the result (last box) filled ink. Type in a box; "+" between boxes
 * (or at the end) adds one, × removes one, ← and → move it. Within LIMITS.flow, and it redraws as you type.
 * A wrapping row from `lg` up (boxes at least 13rem wide), a vertical pipeline below, so phones stay vertical.
 *
 * Told as a story (`story`, decision 0053), each box also takes the person's own sentence, and one turn sits under the
 * boxes with the box it comes after: a story turns once. `onStory` is the switch, there where a story is offered.
 */
export function FlowEditor({
  steps,
  onChange,
  issues,
  story = false,
  onStory,
}: {
  steps: FlowStep[];
  onChange: (s: FlowStep[]) => void;
  issues: Issue[];
  story?: boolean;
  onStory?: (on: boolean) => void;
}) {
  const { min, max } = LIMITS.flow;
  const set = (i: number, patch: Partial<FlowStep>) =>
    onChange(
      steps.map((s, j) => {
        if (j !== i) return s;
        const next = { ...s, ...patch };
        for (const k of ["detail", "said", "turn", "turnSaid"] as const) if (!next[k]) delete next[k];
        return next;
      }),
    );
  const insert = (at: number) => steps.length < max && onChange([...steps.slice(0, at), { step: "" }, ...steps.slice(at)]);
  const remove = (i: number) => steps.length > min && onChange(steps.filter((_, j) => j !== i));
  const move = (i: number, by: -1 | 1) => {
    const j = i + by;
    if (j < 0 || j >= steps.length) return;
    const next = [...steps];
    [next[i], next[j]] = [next[j]!, next[i]!];
    onChange(next);
  };

  return (
    <div>
      {onStory && (
        <div role="group" aria-label={STORY.how} className="mb-3 flex gap-2">
          {[false, true].map((on) => (
            <Button key={String(on)} size="sm" variant={on === story ? "ink" : "secondary"} aria-pressed={on === story} label={on ? STORY.story : STORY.boxes} onClick={() => on !== story && onStory(on)}>
              {on ? STORY.story : STORY.boxes}
            </Button>
          ))}
        </div>
      )}
      <ol aria-label="Process flowchart" className="flex flex-col lg:flex-row lg:flex-wrap lg:items-stretch">
        {steps.map((s, i) => {
          const last = i === steps.length - 1;
          const n = i + 1;
          const stepIssues = issuesAt(issues, `flow.${i}.step`);
          const detailIssues = issuesAt(issues, `flow.${i}.detail`);
          const saidIssues = story ? issuesAt(issues, `flow.${i}.said`) : [];
          const issueId = `flow-${i}-issues`;
          return (
            <li key={i} className="flex flex-col items-stretch lg:min-w-[13rem] lg:flex-1 lg:flex-row lg:items-center">
              <div
                className={`flex flex-col gap-1.5 rounded-[8px] border px-3 py-2.5 focus-within:border-jade focus-within:outline-[3px] focus-within:outline-jade focus-within:outline-offset-2 focus-within:shadow-[0_0_0_5px_var(--color-surface),0_0_0_7px_var(--color-ink)] lg:h-full lg:min-w-0 lg:flex-1 ${
                  last ? "border-ink bg-ink text-white" : "border-line bg-surface"
                }`}
              >
                <span className={`font-mono text-[0.68rem] ${last ? "text-mint" : "text-slate"}`} aria-hidden>
                  {String(n).padStart(2, "0")}
                </span>
                <BoxText
                  last={last}
                  id={`flow-box-${i}`}
                  aria-label={`Box ${n}`}
                  aria-describedby={stepIssues.length || detailIssues.length ? issueId : undefined}
                  aria-invalid={stepIssues.length > 0 || undefined}
                  value={s.step}
                  placeholder={last && story ? STORY.found : last ? "The result, e.g. Waits fell to four minutes" : i === 0 ? "e.g. Timed the queue for two weeks" : "e.g. Moved drinks to a second till"}
                  onType={(step) => set(i, { step })}
                  look="text-[0.86rem] leading-tight font-semibold"
                />
                <BoxText
                  last={last}
                  aria-label={`Box ${n} detail`}
                  value={s.detail ?? ""}
                  placeholder="Detail (optional)"
                  onType={(detail) => set(i, { detail })}
                  look={`font-mono text-[0.75rem] leading-snug ${last ? "text-wash" : "text-graphite"}`}
                />
                {story && (
                  <BoxText
                    last={last}
                    aria-label={STORY.saidLabel(n)}
                    aria-describedby={saidIssues.length ? issueId : undefined}
                    aria-invalid={saidIssues.length > 0 || undefined}
                    value={s.said ?? ""}
                    placeholder={last ? STORY.saidFound : STORY.said}
                    onType={(said) => set(i, { said })}
                    look={`text-[0.8rem] leading-snug ${last ? "text-wash" : "text-graphite"}`}
                  />
                )}
                <FieldIssues id={issueId} issues={[...stepIssues, ...detailIssues, ...saidIssues]} onInk={last} />
                <div className={`mt-1 flex flex-wrap gap-1.5 ${last ? "[&_button:disabled]:border-white/30 [&_button:disabled]:bg-transparent [&_button:disabled]:text-white/40" : ""}`}>
                  <Button size="sm" variant="secondary" label={`Move box ${n} earlier`} disabled={i === 0} onClick={() => move(i, -1)}>
                    <ArrowLeft aria-hidden size={14} strokeWidth={2.25} />
                  </Button>
                  <Button size="sm" variant="secondary" label={`Move box ${n} later`} disabled={last} onClick={() => move(i, 1)}>
                    <ArrowRight aria-hidden size={14} strokeWidth={2.25} />
                  </Button>
                  <Button size="sm" variant="secondary" label={`Remove box ${n}`} disabled={steps.length <= min} onClick={() => remove(i)}>
                    <X aria-hidden size={14} strokeWidth={2.25} />
                  </Button>
                </div>
              </div>
              {!last && (
                <span className="flex items-center justify-center gap-1 py-1 text-field lg:flex-col lg:px-1 lg:py-0">
                  <ArrowDown aria-hidden size={14} strokeWidth={2} className="lg:hidden" />
                  <ArrowRight aria-hidden size={14} strokeWidth={2} className="hidden lg:block" />
                  {steps.length < max && (
                    <Button size="sm" variant="secondary" label={`Add a box after box ${n}`} onClick={() => insert(i + 1)}>
                      <Plus aria-hidden size={14} strokeWidth={2.25} />
                    </Button>
                  )}
                </span>
              )}
            </li>
          );
        })}
      </ol>
      {steps.length < max && (
        <div className="mt-2 flex justify-center lg:justify-end">
          <Button size="sm" label="Add a box at the end" onClick={() => insert(steps.length)}>
            <Plus aria-hidden size={14} strokeWidth={2.25} /> Add a box
          </Button>
        </div>
      )}
      <p className="hint mt-2">
        {min} to {max} boxes, up to {story ? LIMITS.story.stepWords : LIMITS.flow.stepWords} words each. {story ? `The last box is what you found, up to ${LIMITS.story.findingWords}.` : "The last box is the result."}
      </p>
      {story && steps.length > 1 && <TurnFields steps={steps} onChange={onChange} set={set} issues={issues} />}
    </div>
  );
}

/** What is typed in a box. It grows with its words and keeps them on one paragraph. The last box is ink. */
function BoxText({ last, look, onType, ...field }: { last: boolean; look: string; onType: (words: string) => void } & Omit<ComponentProps<"textarea">, "onChange" | "className" | "rows">) {
  return (
    <textarea
      rows={1}
      {...field}
      onChange={(e) => onType(e.target.value.replace(/\n/g, " "))}
      className={`w-full resize-none border-b border-dashed bg-transparent [field-sizing:content] ${last ? "border-white/30" : "border-field"} focus-visible:!outline-none focus-visible:!shadow-none ${
        last ? "placeholder:text-on-ink" : "placeholder:text-slate"
      } ${look}`}
    />
  );
}

/** Where the story turned: the box it comes after, its few words and its sentence. Moving it moves both. */
function TurnFields({ steps, onChange, set, issues }: { steps: FlowStep[]; onChange: (s: FlowStep[]) => void; set: (i: number, patch: Partial<FlowStep>) => void; issues: Issue[] }) {
  // Where it is, or, with none yet, where a drafted one would go: after the last step, before what was found.
  const at = steps.findIndex((s) => s.turn || s.turnSaid);
  const [chosen, setChosen] = useState<number | null>(null);
  const free = Math.min(chosen ?? steps.length - 2, steps.length - 2);
  const i = at < 0 ? free : at;
  const turnIssues = issuesAt(issues, `flow.${i}.turn`);
  const saidIssues = issuesAt(issues, `flow.${i}.turnSaid`);
  const place = (to: number) => {
    setChosen(to);
    if (at < 0 || to === at) return;
    // A sentence with no turn yet goes along too, which moveTurn leaves to the turn.
    if (steps[at]!.turn) return onChange(moveTurn(steps, at, to));
    onChange(steps.map((s, j) => (j === at ? without(s) : j === to ? { ...s, turnSaid: steps[at]!.turnSaid } : s)));
  };
  return (
    <fieldset className="mt-4 rounded-[10px] border border-line p-3">
      <legend className="label px-1">{STORY.turn}</legend>
      <div className="grid gap-3 sm:grid-cols-[9rem_1fr]">
        <div>
          <label htmlFor="turn-after" className="label">
            After
          </label>
          <select id="turn-after" className="field" value={i} onChange={(e) => place(Number(e.target.value))}>
            {steps.map((s, j) => (
              // Not after what was found, unless it is there already.
              <option key={j} value={j} hidden={j === steps.length - 1 && j !== at}>
                Box {j + 1}
              </option>
            ))}
          </select>
        </div>
        <TextInput id="turn-words" label="What changed" value={steps[i]?.turn ?? ""} onChange={(turn) => set(i, { turn })} issues={turnIssues} />
      </div>
      <div className="mt-3">
        <TextInput id="turn-said" label="What happened, in a sentence" value={steps[i]?.turnSaid ?? ""} onChange={(turnSaid) => set(i, { turnSaid })} issues={saidIssues} multiline />
      </div>
    </fieldset>
  );
}

function without(s: FlowStep): FlowStep {
  const next = { ...s };
  delete next.turnSaid;
  return next;
}
