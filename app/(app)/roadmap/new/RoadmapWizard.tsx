"use client";

import { SiteLink as Link } from "@/components/site/SiteLink";
import { useActionState, useEffect, useLayoutEffect, useRef, useState, type ClipboardEvent } from "react";
import { flushSync, useFormStatus } from "react-dom";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { FileInput } from "@astryxdesign/core/FileInput";
import { RadioList, RadioListItem } from "@astryxdesign/core/RadioList";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { startRoadmap, type FormState } from "../actions";
import { CvError, CvNeedsServer, extractCvTextInBrowser, readCvOnServer } from "@/lib/cv-client";
import { SITUATIONS, turnedDown, type RoadmapInput, type Situation } from "@/lib/ai/schemas";
import { advertIn, advertInPlace, advertInRole, isAdvert, kept, putIn } from "@/lib/roadmap/advert";
import { keptAnswers, useKeep } from "@/lib/roadmap/keep";
import { Button } from "@/components/ui/Button";
import { TextAreaField, TextField } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { Steps } from "@/components/ui/Steps";
import { Tick } from "@/components/ui/Tick";
import { typedIn } from "@/components/ui/typed-early";

/**
 * Order (docs/decisions/0003 and 0004): the job, the CV (preferred, skippable), where they are
 * now with anything the CV doesn't cover. Results follow straight away; the email is asked for
 * at the project-ideas gate, after the radar.
 */
// Minimal words on every step (Rory, 9 Nov 2026): a title, the fields, at most one short line.
const STEPS = [
  { title: "What job do you want?", hint: "" },
  { title: "Add your CV", hint: "We compare it with what the job asks for." },
  { title: "Where are you now?", hint: "" },
] as const;
/** What the stepper calls each step: short, as the kit asks. The titles above are the questions. */
const STEP_NAMES = ["The job", "Your CV", "Where you are"];
const LAST = STEPS.length;
/** The answers with a limit (ROADMAP_INPUT_MAX), on each step, and each one's own field. */
const ON_STEP = [["targetRole", "advert"], ["cvText"], ["situationDetail", "education", "skills"]] as const;
const FIELD_ID = { targetRole: "role", advert: "advert", cvText: "cvPaste", situationDetail: "situationDetail", education: "education", skills: "skills" } as const;

type Props = {
  defaultRole: string;
  /** Who sent the visitor (lib/with.ts), for the action that leads on from here. */
  sender: string | null;
  /** The details of an earlier roadmap, to start from when someone builds one for a different job. */
  initial?: Pick<RoadmapInput, "situation" | "situationDetail" | "education" | "skills" | "cvText">;
};

/**
 * The click-through roadmap builder. All steps stay mounted (inactive ones are hidden)
 * so answers survive Back/Next; the step lives in ?step= so the browser Back button
 * works. One server action submits everything at the end.
 */
export function RoadmapWizard({ defaultRole, sender, initial }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [state, action] = useActionState<FormState, FormData>(startRoadmap, undefined);

  const urlStep = Number(params.get("step"));
  const step = urlStep >= 1 && urlStep <= LAST ? urlStep : defaultRole && !turnedDown("targetRole", defaultRole) ? 2 : 1;

  const [role, setRole] = useState(defaultRole);
  const [advert, setAdvert] = useState("");
  // The job's name when we took it from the advert, and what the page says became of a paste (lib/roadmap/advert.ts).
  const [took, setTook] = useState("");
  const [said, setSaid] = useState("");
  const [situation, setSituation] = useState<Situation | "">(initial?.situation ?? "");
  const [detail, setDetail] = useState(initial?.situationDetail ?? "");
  const [education, setEducation] = useState(initial?.education ?? "");
  const [skills, setSkills] = useState(initial?.skills ?? "");
  const [cvMode, setCvMode] = useState<"upload" | "paste">(initial?.cvText ? "paste" : "upload");
  const [cvText, setCvText] = useState(initial?.cvText ?? "");
  const [cvFileName, setCvFileName] = useState<string | null>(null);
  const [reading, setReading] = useState<false | "device" | "server">(false);
  // A scan or photo the browser couldn't read: held until the visitor chooses to send it or paste.
  const [pendingFile, setPendingFile] = useState<{ file: File; kind: "scan" | "image" } | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  // Said as soon as an answer is over its limit or only a link, once the typing pauses: a screen reader would read each new count.
  const answers = { targetRole: role, advert, cvText, situationDetail: detail, education, skills };
  const settled = useSettled(answers);
  const problem = (field: keyof typeof answers, said = errors[field]) => turnedDown(field, settled[field]) ?? said;
  const cvProblem = problem("cvText", errors.cv);
  const headingRefs = useRef<(HTMLHeadingElement | null)[]>([]);
  const refusal = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  // Buttons stay inert until the page is interactive, so early clicks can't lose answers.
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);

  // `asked` and `from` are what the address said when these were typed.
  const from = params.get("from") ?? "";
  useKeep("builder", { asked: defaultRole, from, role, advert, took, situation, detail, education, skills, cvMode, cvText, cvFileName: cvFileName ?? "" });
  // What was typed in this tab before the page was loaded again, and an advert from the ads page. What the address says and what was
  // typed before this script came (useTypedEarly) both come before it.
  const back = useRef(false);
  useLayoutEffect(() => {
    if (back.current) return; // React strict-mode double run
    back.current = true;
    const box = (id: string) => document.getElementById(id) as HTMLInputElement | HTMLTextAreaElement;
    const was = keptAnswers("builder");
    if (!from || was.from === from) {
      const put = (id: string, value: string | undefined, set: (v: string) => void) => value !== undefined && !typedIn(box(id)) && set(value);
      put(FIELD_ID.situationDetail, was.detail, setDetail);
      put(FIELD_ID.education, was.education, setEducation);
      put(FIELD_ID.skills, was.skills, setSkills);
      // One they took out stays out.
      if (was.cvText !== undefined && !typedIn(box(FIELD_ID.cvText))) {
        setCvText(was.cvText);
        setCvFileName(was.cvFileName || null);
        setCvMode(was.cvMode === "paste" ? "paste" : "upload");
      }
      if (was.situation && was.situation in SITUATIONS) setSituation(was.situation as Situation);
      // An advert belongs to its job, so the two come back together or not at all.
      if ((!defaultRole || was.asked === defaultRole) && !typedIn(box(FIELD_ID.targetRole)) && !typedIn(box(FIELD_ID.advert))) {
        setRole(was.role ?? defaultRole);
        setAdvert(was.advert ?? "");
        setTook(was.took ?? "");
      }
    }
    const pasted = advertIn(location.hash);
    if (!pasted) return;
    toAdvert(pasted, box(FIELD_ID.targetRole).value);
    history.replaceState(history.state, "", location.pathname + location.search);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, as the page arrives
  }, []);

  const goTo = (n: number) => {
    const q = new URLSearchParams(params.toString());
    q.set("step", String(n));
    router.push(`${pathname}?${q}`, { scroll: false });
  };

  // Move focus to the new question so keyboard and screen-reader users follow along.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    headingRefs.current[step - 1]?.focus();
  }, [step]);

  // Server-side validation can send the visitor back to a step.
  useEffect(() => {
    if (!state) return;
    const told: Record<string, string> = { ...(state.fieldErrors ?? {}) };
    // What a field says of itself as it is filled in, it stops saying once it is put right. The server's word would stay.
    for (const f of ON_STEP.flat()) if (turnedDown(f, answers[f])) delete told[f === "cvText" ? "cv" : f];
    setErrors(told);
    if (state.step && state.step !== step) goTo(state.step);
    else toFirst(told);
    // It is said above the first question, which on a phone is far above the button that was pressed.
    const said = refusal.current, at = said?.getBoundingClientRect();
    if (at && (at.top < 0 || at.bottom > innerHeight)) said!.scrollIntoView({ block: "center", behavior: "instant" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  /** To the first question that has something to put right: its words stand beside it, and may be off the screen. */
  function toFirst(told: Record<string, string>) {
    const at = told.targetRole ? `#${FIELD_ID.targetRole}` : told.situation ? 'input[name="situation"]' : told.education ? `#${FIELD_ID.education}` : null;
    if (at) document.querySelector<HTMLElement>(at)?.focus();
  }

  function validate(n: number): boolean {
    const e: Record<string, string> = {};
    if (n === 1 && role.trim().length < 2) e.targetRole = "Describe the job you want.";
    if (n === 3) {
      if (!situation) e.situation = "Choose the option closest to where you are now.";
      if ((education + skills + cvText).replace(/\s/g, "").length < 20) e.education = "Add your education or skills, or go back and add your CV.";
    }
    setErrors(e);
    // An answer it can't take stops the step it is on. Its field says so already, so the way there is all that is left to give:
    // for a CV that was uploaded, the box with its words.
    const over = ON_STEP[n - 1]!.find((f) => turnedDown(f, answers[f]));
    if (over === "cvText") flushSync(() => setCvMode("paste"));
    if (over) document.getElementById(FIELD_ID[over])?.focus();
    else toFirst(e);
    return Object.keys(e).length === 0 && !over;
  }

  // The browser says what was pasted (onPaste). What it doesn't tell of, a phone keyboard's own clipboard or text dropped in, is
  // caught as the box changes (onChange).
  /** An advert put into the job's box goes to its own. `rest` is what is left in the job's. */
  function toAdvert(pasted: string, rest: string) {
    const now = advertInRole(pasted, kept(rest, took, pasted, advert), advert);
    setAdvert(now.advert);
    setErrors({});
    name(now);
  }
  /** What a paste made of the job's name. `took` is one we took ourselves, so another advert may change it. */
  function name(now: { role: string; title: string; said: string }) {
    setRole(now.role);
    if (now.role !== took) setTook(now.title);
    setSaid(now.said);
  }
  const roleBox = {
    onPaste(e: ClipboardEvent<HTMLTextAreaElement>) {
      const pasted = e.clipboardData.getData("text/plain");
      if (!isAdvert(pasted)) return;
      e.preventDefault();
      const { value, selectionStart, selectionEnd } = e.currentTarget;
      toAdvert(pasted, value.slice(0, selectionStart) + value.slice(selectionEnd));
    },
    onChange(next: string) {
      const dropped = putIn(role, next);
      if (dropped) return toAdvert(dropped.put, dropped.rest);
      setRole(next);
      setSaid("");
    },
  };
  const advertBox = {
    // A second piece pasted under the first isn't where an advert starts, so only one that is all of it names the job.
    onPaste(e: ClipboardEvent<HTMLTextAreaElement>) {
      const { value, selectionStart, selectionEnd } = e.currentTarget;
      if ((value.slice(0, selectionStart) + value.slice(selectionEnd)).trim()) return;
      const pasted = e.clipboardData.getData("text/plain");
      name(advertInPlace(pasted, kept(role, took, pasted, advert), role));
    },
    onChange(next: string) {
      // The box itself is asked for the job: what was typed into both before this script came is told of in one go.
      const job = document.getElementById(FIELD_ID.targetRole) as HTMLTextAreaElement;
      if (!job.value.trim() && !advert.trim() && isAdvert(next)) name(advertInPlace(next, ""));
      setAdvert(next);
    },
  };

  function next() {
    if (validate(step)) goTo(step + 1);
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    setReading("device");
    setErrors({});
    setPendingFile(null);
    setCvFileName(file.name);
    try {
      setCvText(await extractCvTextInBrowser(file));
    } catch (err) {
      setCvText("");
      if (err instanceof CvNeedsServer) setPendingFile({ file, kind: err.kind });
      else setErrors({ cv: err instanceof CvError ? err.message : "We couldn't read that file. Paste it instead." });
    } finally {
      setReading(false);
    }
  }

  /** The visitor agreed to send a scan or photo to be read by the AI. */
  async function readPendingOnServer() {
    if (!pendingFile) return;
    setReading("server");
    setErrors({});
    try {
      setCvText(await readCvOnServer(pendingFile.file));
      setPendingFile(null);
    } catch (err) {
      setErrors({ cv: err instanceof CvError ? err.message : "We couldn't read that file. Paste it instead." });
    } finally {
      setReading(false);
    }
  }

  const words = cvText.trim() ? cvText.trim().split(/\s+/).length : 0;

  return (
    <form
      action={action}
      noValidate
      data-ready={ready ? "true" : undefined}
      onSubmit={(e) => {
        // Enter on earlier steps moves forward; only the last step actually submits.
        if (step < LAST) {
          e.preventDefault();
          next();
        } else if (!validate(LAST)) {
          e.preventDefault();
        }
      }}
    >
      <Progress step={step} />

      {state?.error && (
        <div ref={refusal} className="mt-6">
          <Notice
            status="error"
            title={state.error}
            action={state.error.includes("waitlist") ? <Link href="/pricing#max" className="link font-semibold">Go to pricing</Link> : undefined}
          />
        </div>
      )}

      {/* Hidden fields carry the controlled answers in the single final submit. */}
      <input type="hidden" name="targetRole" value={role} />
      <input type="hidden" name="advert" value={advert} />
      <input type="hidden" name="cvText" value={cvText} />
      <input type="hidden" name="with" value={sender ?? ""} />

      {STEPS.map((s, i) => (
        <section key={s.title} hidden={step !== i + 1} aria-labelledby={`step-${i + 1}`} className="mt-8">
          <h2
            id={`step-${i + 1}`}
            ref={(el) => {
              headingRefs.current[i] = el;
            }}
            tabIndex={-1}
            className="text-[2rem] focus:outline-none sm:text-[2.6rem]"
          >
            {s.title}
          </h2>
          {s.hint && <p className="mt-3 text-graphite">{s.hint}</p>}

          <div className="mt-7">
            {i === 0 && (
              <>
                <TextAreaField
                  id={FIELD_ID.targetRole}
                  label="The job you want"
                  requiredMark
                  rows={2}
                  value={role}
                  {...roleBox}
                  placeholder="e.g. Junior data analyst in the NHS"
                  error={problem("targetRole")}
                />
                <p role="status" className={said ? "hint mt-2" : undefined}>
                  {said}
                </p>
                <div className="mt-5">
                  <TextAreaField
                    id={FIELD_ID.advert}
                    label="Its advert, if you have one"
                    hint="Then we check you against the skills it asks for."
                    rows={6}
                    value={advert}
                    {...advertBox}
                    placeholder="Paste all of it"
                    error={problem("advert")}
                  />
                </div>
              </>
            )}

            {i === 1 && (
              <div className="flex flex-col gap-4">
                <SegmentedControl label="How to add your CV" value={cvMode} onChange={(m) => setCvMode(m as "upload" | "paste")}>
                  <SegmentedControlItem value="upload" label="Upload" />
                  <SegmentedControlItem value="paste" label="Paste" />
                </SegmentedControl>

                <div hidden={cvMode !== "upload"}>
                  <FileInput
                    id="cvFile"
                    mode="dropzone"
                    label="Your CV"
                    description="PDF, Word, text file or a photo of it."
                    placeholder={cvFileName ? "Choose a different file" : "Choose your CV"}
                    value={null}
                    onChange={(f) => void onFile(Array.isArray(f) ? f[0] : (f ?? undefined))}
                    status={cvProblem ? { type: "error", message: cvProblem } : undefined}
                  />
                </div>

                <div hidden={cvMode !== "paste"}>
                  <TextAreaField
                    id={FIELD_ID.cvText}
                    label="CV text"
                    rows={8}
                    value={cvText}
                    onChange={(v) => {
                      setCvText(v);
                      setCvFileName(null);
                    }}
                    placeholder="Paste your CV here"
                    error={cvProblem}
                  />
                </div>

                <p id="cv-status" className="min-h-6 text-sm" aria-live="polite">
                  {reading === "device" ? (
                    "Reading your CV…"
                  ) : reading === "server" ? (
                    "Reading your CV. Scans can take up to 30 seconds…"
                  ) : words > 0 ? (
                    <span className="inline-flex items-center gap-2 font-medium">
                      <Tick size="xs" />
                      {cvFileName ? <>Read {words.toLocaleString("en-GB")} words from {cvFileName}</> : <>{words.toLocaleString("en-GB")} words</>}
                    </span>
                  ) : null}
                </p>

                {pendingFile && !reading && (
                  <div role="group" aria-labelledby="cv-scan-title" className="rounded-[var(--radius-element)] bg-mist p-5">
                    <p id="cv-scan-title" className="font-semibold">
                      {pendingFile.kind === "image" ? "That's a photo, so we can't read it on your device." : "That PDF looks like a scan, so we can't read it on your device."}
                    </p>
                    <p className="mt-1 text-sm text-graphite">
                      We can send it to our AI reader to turn it into text. We don&rsquo;t keep the file.
                    </p>
                    <div className="mt-4 flex flex-wrap gap-3">
                      <Button variant="primary" onClick={readPendingOnServer}>Read it for me</Button>
                      <Button
                        onClick={() => {
                          setPendingFile(null);
                          setCvFileName(null);
                          setCvMode("paste");
                        }}
                      >
                        Paste the text instead
                      </Button>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap gap-x-4">
                  {cvFileName && words > 0 && !reading && cvMode === "upload" && (
                    <button type="button" onClick={() => setCvMode("paste")} className="link text-sm text-ink">
                      Check or edit what we read
                    </button>
                  )}
                  {words === 0 && (
                    <button type="button" onClick={() => goTo(3)} disabled={!ready} className="link font-semibold text-ink">
                      Skip for now
                    </button>
                  )}
                </div>
              </div>
            )}

            {i === 2 && (
              <div className="flex flex-col gap-5">
                <RadioList
                  label="Where you are now"
                  isLabelHidden
                  htmlName="situation"
                  value={situation}
                  onChange={(v) => setSituation(v as Situation)}
                  status={errors.situation ? { type: "error", message: errors.situation } : undefined}
                >
                  {(Object.entries(SITUATIONS) as [Situation, string][]).map(([value, label]) => (
                    <RadioListItem key={value} value={value} label={label} />
                  ))}
                </RadioList>
                <TextField
                  id="situationDetail"
                  name="situationDetail"
                  label="Details (optional)"
                  value={detail}
                  onChange={setDetail}
                  placeholder="e.g. Second year, Economics at Leeds"
                  error={problem("situationDetail")}
                />

                {cvText && <Notice status="info" title="Got your CV. Add anything it misses." live="off" />}
                <TextAreaField
                  id="education"
                  name="education"
                  label={cvText ? "Education (optional)" : "Education"}
                  rows={3}
                  value={education}
                  onChange={setEducation}
                  placeholder="Course, university, expected grade, modules you enjoyed"
                  error={problem("education")}
                />
                <TextAreaField
                  id="skills"
                  name="skills"
                  label="Skills and experience (optional)"
                  rows={3}
                  value={skills}
                  onChange={setSkills}
                  placeholder="Tools, languages, part-time jobs, societies, projects"
                  error={problem("skills")}
                />
                <p className="hint">
                  By continuing you agree to the <Link href="/legal/terms" className="link">terms</Link> and{" "}
                  <Link href="/legal/privacy" className="link">privacy policy</Link>.
                </p>
              </div>
            )}

          </div>
        </section>
      ))}

      <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-6">
        {step > 1 ? (
          <Button label="Back" onClick={() => goTo(step - 1)}>
            <ArrowLeft aria-hidden size={18} strokeWidth={2.25} /> Back
          </Button>
        ) : (
          <span />
        )}
        {step < LAST ? (
          <Button type="submit" variant="primary" size="lg" label="Continue" disabled={Boolean(reading) || !ready}>
            Continue <ArrowRight aria-hidden size={18} strokeWidth={2.5} />
          </Button>
        ) : (
          <Submit />
        )}
      </div>
    </form>
  );
}

/** The answers as they were when they last stood still for half a second. */
function useSettled<T extends Record<string, string>>(answers: T): T {
  const [settled, setSettled] = useState(answers);
  const key = JSON.stringify(answers);
  useEffect(() => {
    const t = setTimeout(() => setSettled(JSON.parse(key) as T), 500);
    return () => clearTimeout(t);
  }, [key]);
  return settled;
}

/** On a phone the row folds up once its script runs, and is eight pixels shorter. It keeps the height it was first drawn at, so the question under it stays put. */
function Progress({ step }: { step: number }) {
  return (
    <div className="min-h-[2.375rem]">
      <Steps label="Roadmap steps" steps={STEP_NAMES.map((label) => ({ label }))} active={step - 1} compact />
    </div>
  );
}

function Submit() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="primary" size="lg" label="See my roadmap" loading={pending}>
      {pending ? "Starting…" : "See my roadmap"} <ArrowRight aria-hidden size={18} strokeWidth={2.5} />
    </Button>
  );
}
