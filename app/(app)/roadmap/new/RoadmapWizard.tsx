"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { FileInput } from "@astryxdesign/core/FileInput";
import { RadioList, RadioListItem } from "@astryxdesign/core/RadioList";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { startRoadmap, type FormState } from "../actions";
import { CvError, CvNeedsServer, extractCvTextInBrowser, readCvOnServer } from "@/lib/cv-client";
import { CV_TOO_LONG, ROADMAP_INPUT_MAX, SITUATIONS, tooLongMessage, type RoadmapInput, type Situation } from "@/lib/ai/schemas";
import { Button } from "@/components/ui/Button";
import { TextAreaField, TextField } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { Steps } from "@/components/ui/Steps";
import { Tick } from "@/components/ui/Tick";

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

type Props = {
  defaultRole: string;
  /** The details of an earlier roadmap, to start from when someone builds one for a different job. */
  initial?: Pick<RoadmapInput, "situation" | "situationDetail" | "education" | "skills" | "cvText">;
};

/**
 * The click-through roadmap builder. All steps stay mounted (inactive ones are hidden)
 * so answers survive Back/Next; the step lives in ?step= so the browser Back button
 * works. One server action submits everything at the end.
 */
export function RoadmapWizard({ defaultRole, initial }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [state, action] = useActionState<FormState, FormData>(startRoadmap, undefined);

  const urlStep = Number(params.get("step"));
  const step = urlStep >= 1 && urlStep <= LAST ? urlStep : defaultRole ? 2 : 1;

  const [role, setRole] = useState(defaultRole);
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
  const headingRefs = useRef<(HTMLHeadingElement | null)[]>([]);
  const first = useRef(true);
  // Buttons stay inert until the page is interactive, so early clicks can't lose answers.
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);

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
    setErrors({ ...(state.fieldErrors ?? {}) });
    if (state.step && state.step !== step) goTo(state.step);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  function validate(n: number): boolean {
    const e: Record<string, string> = {};
    // An answer over its limit (ROADMAP_INPUT_MAX, the server's) stops the step it is on, in the server's words. The
    // fields stop at the limit as they are typed in, so this catches only what gets past them.
    const over = (field: string, value: string, max: number) => {
      if (value.trim().length > max) e[field] ??= tooLongMessage(max);
    };
    if (n === 1) {
      if (role.trim().length < 2) e.targetRole = "Describe the job you want.";
      over("targetRole", role, ROADMAP_INPUT_MAX.targetRole);
    }
    // Step 2 (the CV) can always be skipped, but a CV longer than the server takes stops it.
    if (n === 2 && cvText.trim().length > ROADMAP_INPUT_MAX.cvText) e.cv = CV_TOO_LONG;
    if (n === 3) {
      if (!situation) e.situation = "Choose the option closest to where you are now.";
      over("situationDetail", detail, ROADMAP_INPUT_MAX.situationDetail);
      over("education", education, ROADMAP_INPUT_MAX.education);
      over("skills", skills, ROADMAP_INPUT_MAX.skills);
      if ((education + skills + cvText).replace(/\s/g, "").length < 20) e.education = "Add your education or skills, or go back and add your CV.";
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  }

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
        <div className="mt-6">
          <Notice
            status="error"
            title={state.error}
            action={state.error.includes("waitlist") ? <Link href="/pricing#max" className="link font-semibold">Go to pricing</Link> : undefined}
          />
        </div>
      )}

      {/* Hidden fields carry the controlled answers in the single final submit. */}
      <input type="hidden" name="targetRole" value={role} />
      <input type="hidden" name="cvText" value={cvText} />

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
              <TextAreaField
                id="role"
                label="The job you want"
                requiredMark
                rows={3}
                value={role}
                onChange={setRole}
                placeholder="e.g. Junior data analyst in the NHS"
                error={errors.targetRole}
                maxLength={ROADMAP_INPUT_MAX.targetRole}
              />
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
                    status={errors.cv ? { type: "error", message: errors.cv } : undefined}
                  />
                </div>

                <div hidden={cvMode !== "paste"}>
                  <TextAreaField
                    id="cvPaste"
                    label="CV text"
                    rows={8}
                    value={cvText}
                    onChange={(v) => {
                      setCvText(v);
                      setCvFileName(null);
                    }}
                    placeholder="Paste your CV here"
                    error={errors.cv}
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
                  error={errors.situationDetail}
                  maxLength={ROADMAP_INPUT_MAX.situationDetail}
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
                  error={errors.education}
                  maxLength={ROADMAP_INPUT_MAX.education}
                />
                <TextAreaField
                  id="skills"
                  name="skills"
                  label="Skills and experience (optional)"
                  rows={3}
                  value={skills}
                  onChange={setSkills}
                  placeholder="Tools, languages, part-time jobs, societies, projects"
                  error={errors.skills}
                  maxLength={ROADMAP_INPUT_MAX.skills}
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

      <div className="mt-10 flex items-center justify-between gap-4 border-t border-line pt-6">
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
