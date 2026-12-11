"use client";

import { useMemo, type ReactNode } from "react";
import { Plus, X } from "lucide-react";
import { DropdownMenu } from "@astryxdesign/core/DropdownMenu";
import { EXHBTS_PER_JOB_LINK } from "@/lib/entitlements";
import { keptReason } from "@/lib/job-link-edit";
import { useCoarse } from "../bar/hooks";
import { usePortfolioApi, usePortfolioData, usePortfolioJob } from "../runtime";
import { addPick, goneOf, liveExhbts, removePick } from "./drafts";
import { J } from "./words";

/*
 * What only the owner sees after the last pick on a job link's page, in the person's own look, since it sits in
 * the page's flow (decision 0033: the page takes the look's variables; what the editor draws over it is
 * chrome): a pick whose exhbt is no longer live, which the employer's page leaves out, with "Take it out"; then
 * "Pick another exhbt", which lists the live exhbts not on the link (at most EXHBTS_PER_JOB_LINK on it), or
 * says why none can be picked. Each is an <li> of the picks' list and carries `data-owner`.
 */

const DASHED = "border-[length:max(1px,var(--pf-edge-width))] border-dashed border-[color:var(--pf-line)]";
const PAGE_BUTTON = "inline-flex items-center gap-2 rounded-[var(--pf-radius-button)] bg-[var(--pf-button-bg)] px-5 py-2.5 text-[0.95rem] font-semibold text-[color:var(--pf-button-text)] hover:opacity-90";
const QUIET_BUTTON = "inline-flex min-h-9 items-center gap-1.5 rounded-[var(--pf-radius-button)] px-3 text-[0.875rem] font-semibold text-[color:var(--pf-accent)] hover:bg-[var(--pf-well)] pointer-coarse:min-h-11";

export function OwnerPicks({ jobId }: { jobId: string }): ReactNode {
  const api = usePortfolioApi();
  const data = usePortfolioData();
  const draft = usePortfolioJob(jobId);
  const coarse = useCoarse();
  const live = useMemo(() => liveExhbts(data), [data]);
  if (!draft) return null;
  const gone = goneOf(draft, live);
  const unpicked = data.visitor.published.filter((p) => !draft.picks.some((x) => x.exhbtId === p.id));
  const full = draft.picks.length >= EXHBTS_PER_JOB_LINK;
  // The title of an exhbt that is no longer live, from whatever the loader still has of it.
  const titleOf = (id: string) => data.builder.projects.find((p) => p.id === id)?.title ?? data.ownerOnly.find((e) => e.id === id)?.title ?? data.builder.drafts.find((e) => e.id === id)?.title ?? J.gone;

  const add = (id: string, title: string) => {
    // The reason this link had for it, if it was picked here before: the one the server stores, so it shows at once.
    const reason = keptReason(data.jobPages.links.find((l) => l.id === jobId)?.reasons ?? {}, id);
    api.changeJob(jobId, (d) => addPick(d, id, reason), J.added(title));
    const at = draft.picks.filter((p) => live.has(p.exhbtId)).length + 1;
    api.say(J.saidAdded(title, at));
    requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-pick-frame="${CSS.escape(id)}"] [data-pe-tools] button`)?.focus());
  };
  const takeOut = (id: string, title: string) => {
    api.changeJob(jobId, (d) => removePick(d, id), J.removed(title));
    api.say(J.saidRemoved(title));
    requestAnimationFrame(() => document.querySelector<HTMLElement>('[data-pe-add="pick"] button')?.focus());
  };

  return (
    <>
      {gone.map((id) => {
        const title = titleOf(id);
        return (
          <li key={id} data-owner="not-live" data-pick-gone={id}>
            <div className={`${DASHED} flex h-full flex-col gap-3 rounded-[var(--pf-radius)] bg-[var(--pf-card)] p-5`}>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center rounded-[var(--pf-radius-pill)] border border-[color:var(--pf-line)] bg-[var(--pf-well)] px-2.5 py-0.5 text-[0.8125rem] font-semibold text-[color:var(--pf-soft)]">{J.notLive}</span>
                <span className="text-[0.8125rem] text-[color:var(--pf-faint)]">{J.ownerOnly}</span>
              </div>
              <h3 className="pf-display text-[1.125rem] leading-snug [letter-spacing:calc(var(--pf-tracking)*0.3)]">{title}</h3>
              <p className="text-[0.9375rem] leading-relaxed text-[color:var(--pf-soft)]">{J.notLiveWhy}</p>
              <p className="mt-auto pt-1">
                <button type="button" className={QUIET_BUTTON} aria-label={J.remove(title)} onClick={() => takeOut(id, title)}>
                  <X aria-hidden size={15} strokeWidth={2.25} /> {J.takeOut}
                </button>
              </p>
            </div>
          </li>
        );
      })}
      <li data-owner="add" data-pe-add="pick" data-full={full ? "true" : undefined}>
        <div className={`${DASHED} flex h-full min-h-48 flex-col justify-center gap-3 rounded-[var(--pf-radius)] p-6`}>
          <h3 className="pf-display text-[1.25rem] leading-snug [letter-spacing:calc(var(--pf-tracking)*0.3)]">{J.addHeading}</h3>
          {full ? (
            <p role="status" className="max-w-[34rem] text-[0.9375rem] leading-relaxed text-[color:var(--pf-soft)]">
              {J.full}
            </p>
          ) : unpicked.length === 0 ? (
            <p role="status" className="max-w-[34rem] text-[0.9375rem] leading-relaxed text-[color:var(--pf-soft)]">
              {J.allPicked}
            </p>
          ) : (
            <>
              <p className="max-w-[34rem] text-[0.9375rem] leading-relaxed text-[color:var(--pf-soft)]">{J.addWhat}</p>
              <div>
                <DropdownMenu
                  hasChevron={false}
                  alignment="start"
                  menuWidth={320}
                  presentation={coarse ? "adaptive" : "popover"}
                  items={unpicked.map((p) => ({ id: p.id, label: p.home.title, onClick: () => add(p.id, p.home.title) }))}
                  renderTrigger={(t) => (
                    <button {...t} type="button" className={PAGE_BUTTON}>
                      <Plus aria-hidden size={16} strokeWidth={2.5} />
                      {J.addButton}
                    </button>
                  )}
                />
              </div>
            </>
          )}
          <p className="text-[0.875rem] text-[color:var(--pf-faint)] tabular-nums" data-pe-picked>
            {J.count(draft.picks.length)}
          </p>
        </div>
      </li>
    </>
  );
}
