"use client";

import { useEffect, useRef, useState, type TextareaHTMLAttributes } from "react";
import {
  generateBullets,
  bulletsToText,
  type Bullet,
  type BulletInput,
  type BulletTense,
} from "@/lib/bullet-engine";
import { en } from "@/lib/ui-strings";
import { track } from "@/lib/shipsite-events";

type UiStrings = typeof en;
type Props = { strings: UiStrings };
type State = "idle" | "working" | "result" | "error";

const EMPTY: BulletInput = { role: "", task: "", method: "", result: "", metric: "", tense: "past" };

const SAMPLES: { id: string; labelKey: "sampleSales" | "sampleEngineering" | "sampleSupport"; input: BulletInput }[] = [
  {
    id: "sales",
    labelKey: "sampleSales",
    input: {
      role: "Sales Associate",
      task: "Grew monthly recurring revenue across a 60-account territory",
      method: "Running weekly account reviews and a referral ask after each resolved support ticket",
      result: "Grew monthly recurring revenue from $18k to $31k",
      metric: "$18k to $31k",
      tense: "past",
    },
  },
  {
    id: "engineering",
    labelKey: "sampleEngineering",
    input: {
      role: "Software Engineer",
      task: "Reduced page load time on the checkout service",
      method: "Profiling the render path and caching the product lookup",
      result: "Cut median load time from 2.4s to 0.9s",
      metric: "",
      tense: "past",
    },
  },
  {
    id: "support",
    labelKey: "sampleSupport",
    input: {
      role: "Customer Service Representative",
      task: "Resolve escalated billing tickets for enterprise accounts",
      method: "a first-response playbook and a weekly handoff with the billing team",
      result: "Kept first-response time under two hours",
      metric: "",
      tense: "present",
    },
  },
];

// Sentence-length fields size themselves to their words: the text wraps and
// the box grows to show all of it, so a loaded sample is never cut off. The
// height fits the content (scrollHeight plus the 2px borders, border-box) and
// refits when the field's width changes, e.g. when the result column opens.
function AutoTextarea({ value, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      el.style.height = "auto";
      el.style.height = `${el.scrollHeight + 4}px`;
    };
    fit();
    let lastWidth = el.clientWidth;
    const observer = new ResizeObserver(() => {
      if (el.clientWidth !== lastWidth) {
        lastWidth = el.clientWidth;
        fit();
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [value]);
  return <textarea ref={ref} rows={1} value={value} {...rest} />;
}

function sameInput(a: BulletInput, b: BulletInput): boolean {
  return (
    a.role === b.role &&
    a.task === b.task &&
    a.method === b.method &&
    a.result === b.result &&
    a.metric === b.metric &&
    a.tense === b.tense
  );
}

export default function BulletTool({ strings }: Props) {
  const [input, setInput] = useState<BulletInput>(SAMPLES[0].input);
  const [samplePristine, setSamplePristine] = useState(true);
  // Which supplied sample is loaded while its inputs are untouched. While a
  // pristine sample is on screen the whole work area is marked as a sample, so
  // the measurement kit counts a replay of it (even through the main Generate
  // button) as sample use, never as the visitor's own task. The first edit
  // clears the flag and the mark, and own input is measured from then on.
  const [activeSample, setActiveSample] = useState<string | null>(SAMPLES[0].id);
  const [state, setState] = useState<State>("idle");
  const [error, setError] = useState<string | null>(null);
  const [bullets, setBullets] = useState<Bullet[]>(() => {
    const outcome = generateBullets(SAMPLES[0].input);
    return outcome.ok ? outcome.bullets : [];
  });
  const [pinned, setPinned] = useState<Bullet[]>([]);
  const [runInput, setRunInput] = useState<BulletInput | null>(SAMPLES[0].input);
  const [copied, setCopied] = useState<string | null>(null);
  const [exported, setExported] = useState(false);
  const resultRef = useRef<HTMLDivElement>(null);
  const workTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pristineRef = useRef(true);

  useEffect(() => {
    const verb = new URLSearchParams(window.location.search).get("verb");
    if (verb) {
      setInput({ ...EMPTY, task: verb });
      setSamplePristine(false);
      setActiveSample(null);
      pristineRef.current = false;
      setBullets([]);
      setRunInput(null);
    }
    return () => {
      if (workTimer.current) clearTimeout(workTimer.current);
    };
  }, []);

  const ready = Boolean(input.role.trim() && input.task.trim() && input.method.trim());
  const stale = bullets.length > 0 && runInput !== null && !sameInput(input, runInput);
  const hasResult = bullets.length > 0;

  function set<K extends keyof BulletInput>(key: K, value: BulletInput[K]) {
    // The first edit of the pristine sample clears the sample fields. The flag
    // lives in a ref so several changes in one tick (autofill, scripted input)
    // each see the current value instead of a stale render closure.
    const wipe = pristineRef.current;
    pristineRef.current = false;
    setInput((current) =>
      wipe ? { ...EMPTY, [key]: value } : { ...current, [key]: value },
    );
    setSamplePristine(false);
    setActiveSample(null);
    setError(null);
    setExported(false);
  }

  function run(sample: BulletInput) {
    setError(null);
    setExported(false);
    setState("working");
    if (workTimer.current) clearTimeout(workTimer.current);
    workTimer.current = setTimeout(() => {
      try {
        const outcome = generateBullets(sample);
        if (!outcome.ok) {
          setState("error");
          setError(strings.errorMissing);
          return;
        }
        setBullets(outcome.bullets);
        setRunInput(sample);
        setState("result");
        requestAnimationFrame(() => {
          resultRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
        });
      } catch {
        setState("error");
        setError(strings.errorMissing);
      }
    }, 0);
  }

  function generate() {
    if (!ready) {
      const firstEmpty = (["role", "task", "method"] as const).find((k) => !input[k].trim());
      if (firstEmpty) document.getElementById(`rbg-${firstEmpty}`)?.focus();
      setError(strings.errorMissing);
      setState("result");
      return;
    }
    run(input);
  }

  async function copyText(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      // The plan's own event (owner-accounts.md, Events): the kit reports the
      // generic steps; a copy of the bullets is this site's named moment.
      track("copy_bullets", { tool: "bullet-generator", scope: key === "all" ? "all" : "one" });
      setCopied(key);
      window.setTimeout(() => setCopied((c) => (c === key ? null : c)), 1600);
    } catch {
      setError(strings.copyFailed);
    }
  }

  function pin(bullet: Bullet) {
    setPinned((current) =>
      current.some((b) => b.text === bullet.text) ? current : [...current, bullet],
    );
  }

  function unpin(text: string) {
    setPinned((current) => current.filter((b) => b.text !== text));
  }

  function removeBullet(index: number) {
    setBullets((current) => current.filter((_, i) => i !== index));
  }

  function exportTxt() {
    const source = pinned.length > 0 ? pinned : bullets;
    if (source.length === 0) return;
    const blob = new Blob([bulletsToText(source)], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "resume-bullets.txt";
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
    setExported(true);
  }

  function clearAll() {
    setInput(EMPTY);
    setSamplePristine(false);
    setActiveSample(null);
    pristineRef.current = false;
    setBullets([]);
    setPinned([]);
    setRunInput(null);
    setError(null);
    setExported(false);
    setState("idle");
  }

  const primaryLabel =
    state === "working" ? strings.working : ready ? strings.generate : strings.notReady;

  return (
    <div
      role="group"
      data-capability="bullet-generator"
      data-operation="generate"
      data-state={state}
      /* While the pre-generated sample is untouched, the whole tool is an
         offered example: SiteEvents skips task steps for it, so replaying the
         sample (even through Generate) is never counted as the visitor's own
         use. The first edit or Clear removes the mark. */
      data-shipsite-sample={samplePristine && activeSample ? activeSample : undefined}
      aria-label={strings.toolAriaLabel}
      className="rbg-tool"
    >
      <div className={hasResult ? "rbg-workbench rbg-has-result" : "rbg-workbench"}>
        <div className="rbg-tool-fields">
          {samplePristine ? (
            <p className="rbg-sample-note" data-sample-note>
              {strings.samplePrefillNote}
            </p>
          ) : null}
          <div className="rbg-field">
            <label htmlFor="rbg-role">
              {strings.fieldRole} <span className="rbg-field-required">{strings.required}</span>
            </label>
            <input
              id="rbg-role"
              data-tool-input="role"
              type="text"
              value={input.role}
              placeholder={strings.fieldRolePlaceholder}
              onChange={(e) => set("role", e.target.value)}
            />
          </div>
          <div className="rbg-field">
            <label htmlFor="rbg-task">
              {strings.fieldTask} <span className="rbg-field-required">{strings.required}</span>
            </label>
            <AutoTextarea
              id="rbg-task"
              data-tool-input="task"
              value={input.task}
              placeholder={strings.fieldTaskPlaceholder}
              onChange={(e) => set("task", e.target.value)}
            />
            <span className="rbg-field-hint">{strings.taskHint}</span>
          </div>
          <div className="rbg-field">
            <label htmlFor="rbg-method">
              {strings.fieldMethod} <span className="rbg-field-required">{strings.required}</span>
            </label>
            <AutoTextarea
              id="rbg-method"
              data-tool-input="method"
              value={input.method}
              placeholder={strings.fieldMethodPlaceholder}
              onChange={(e) => set("method", e.target.value)}
            />
          </div>
          <details className="rbg-more-options">
            <summary>{strings.moreOptions}</summary>
            <div className="rbg-more-body">
              <div className="rbg-row">
                <div className="rbg-field">
                  <label htmlFor="rbg-result">{strings.fieldResult}</label>
                  <AutoTextarea
                    id="rbg-result"
                    data-tool-input="result"
                    value={input.result}
                    placeholder={strings.fieldResultPlaceholder}
                    onChange={(e) => set("result", e.target.value)}
                  />
                </div>
                <div className="rbg-field">
                  <label htmlFor="rbg-metric">{strings.fieldMetric}</label>
                  <input
                    id="rbg-metric"
                    data-tool-input="metric"
                    type="text"
                    value={input.metric}
                    placeholder={strings.fieldMetricPlaceholder}
                    onChange={(e) => set("metric", e.target.value)}
                  />
                </div>
              </div>
              <div className="rbg-field">
                <label htmlFor="rbg-tense">{strings.fieldTense}</label>
                <select
                  id="rbg-tense"
                  data-tool-input="tense"
                  value={input.tense}
                  onChange={(e) => set("tense", e.target.value as BulletTense)}
                >
                  <option value="past">{strings.tensePast}</option>
                  <option value="present">{strings.tensePresent}</option>
                </select>
              </div>
              <div className="rbg-tool-actions rbg-more-actions">
                <button type="button" className="rbg-secondary" onClick={clearAll}>
                  {samplePristine ? strings.clearSample : strings.clear}
                </button>
              </div>
              {/* Sample loading is a rarely used starting point: it lives in
                  the same collapsed group as the other secondary inputs, so
                  the first screen keeps only the fields and the action. */}
              <div className="rbg-samples">
                <span className="rbg-sample-caption">{strings.loadSample}</span>
                {SAMPLES.map((sample) => (
                  <button
                    key={sample.id}
                    type="button"
                    className="rbg-sample"
                    data-shipsite-sample={sample.id}
                    aria-pressed={samplePristine && activeSample === sample.id}
                    onClick={() => {
                      setInput(sample.input);
                      setSamplePristine(true);
                      setActiveSample(sample.id);
                      pristineRef.current = true;
                      run(sample.input);
                    }}
                  >
                    {strings[sample.labelKey]}
                  </button>
                ))}
              </div>
            </div>
          </details>
          <div className="rbg-tool-actions">
            <button
              type="button"
              className="rbg-generate"
              data-primary-action
              data-jtbd-action="generate"
              aria-disabled={state === "working"}
              aria-busy={state === "working"}
              onClick={generate}
            >
              {primaryLabel}
            </button>
          </div>
          {error ? (
            <p className="rbg-error" role="alert" data-tool-output="bullets">
              {error}
            </p>
          ) : null}
          {!hasResult && state === "idle" ? (
            <p className="rbg-tool-note">{strings.emptyResult}</p>
          ) : null}
        </div>

        {hasResult ? (
        <div className="rbg-sheet" ref={resultRef}>
          {bullets.length > 0 ? (
            <div className="rbg-results" data-tool-output="bullets" aria-live="polite">
              <div className="rbg-status-strip">
                <p className="rbg-results-heading">{strings.resultHeading}</p>
                {stale ? <p className="rbg-stale-note">{strings.staleNote}</p> : null}
              </div>
              <ul className={stale ? "rbg-bullet-list rbg-stale" : "rbg-bullet-list"}>
                {bullets.map((bullet, index) => {
                  const verb = bullet.text.split(" ")[0];
                  const rest = bullet.text.slice(verb.length);
                  const isPinned = pinned.some((b) => b.text === bullet.text);
                  return (
                    <li key={`${index}-${bullet.text}`} data-bullet={bullet.text} className="rbg-bullet">
                      <span className="rbg-bullet-marker" aria-hidden="true" />
                      <div className="rbg-bullet-body">
                        <p className="rbg-bullet-text">
                          <span className="rbg-verb-flag">{verb}</span>
                          {rest}
                        </p>
                        <span className="rbg-bullet-format">{bullet.format}</span>
                        <div className="rbg-bullet-actions">
                          <button type="button" className="rbg-mini" data-pin={index} aria-pressed={isPinned} onClick={() => (isPinned ? unpin(bullet.text) : pin(bullet))} disabled={stale}>
                            {isPinned ? strings.pinned : strings.pin}
                          </button>
                          <button type="button" className="rbg-mini" data-copy={index} disabled={stale} onClick={() => void copyText(`bullet-${index}`, bullet.text)}>
                            {copied === `bullet-${index}` ? strings.copied : strings.copy}
                          </button>
                          <button type="button" className="rbg-mini" data-delete={index} onClick={() => removeBullet(index)}>
                            {strings.delete}
                          </button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
              {pinned.length > 0 ? (
                <div className="rbg-pinned" data-pinned-tray>
                  <p className="rbg-results-heading">{strings.pinnedTitle}</p>
                  <ul className="rbg-pinned-list">
                    {pinned.map((bullet) => (
                      <li key={bullet.text} data-pinned={bullet.text} className="rbg-bullet">
                        <span className="rbg-bullet-marker" aria-hidden="true" />
                        <div className="rbg-bullet-body">
                          <p className="rbg-bullet-text">{bullet.text}</p>
                          <div className="rbg-bullet-actions">
                            <button type="button" className="rbg-mini" onClick={() => unpin(bullet.text)}>
                              {strings.pinnedRemove}
                            </button>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
              <div className="rbg-sheet-actions">
                <button type="button" className="rbg-mini" data-export-txt disabled={stale} onClick={exportTxt}>
                  {strings.exportTxt}
                </button>
                <details className="rbg-more-options rbg-more-inline">
                  <summary>{strings.moreOptions}</summary>
                  <div className="rbg-more-body rbg-more-body-inline">
                    <button type="button" className="rbg-mini" data-copy-all disabled={stale} onClick={() => void copyText("all", (pinned.length > 0 ? pinned : bullets).map((b) => b.text).join("\n"))}>
                      {copied === "all" ? strings.copied : strings.copyAll}
                    </button>
                    <button type="button" className="rbg-mini" data-print disabled={stale} onClick={() => { track("print", { tool: "bullet-generator" }); window.print(); }}>
                      {strings.print}
                    </button>
                  </div>
                </details>
              </div>
              {exported ? <p className="rbg-status-note">{strings.exported.replace("{file}", "resume-bullets.txt")}</p> : null}
            </div>
          ) : null}
        </div>
        ) : null}
      </div>
    </div>
  );
}
