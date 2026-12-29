"use client";

import { useMemo, useRef, useState } from "react";
import {
  bulletsToText,
  generateBullets,
  type Bullet,
  type BulletInput,
  type Tense,
} from "@/lib/bullet-engine";
import type { UiStrings } from "@/lib/ui-strings";

type Pinned = { key: string; format: string; text: string };

const SAMPLES: Record<"sales" | "engineering" | "support", BulletInput> = {
  sales: {
    role: "Sales",
    tense: "Past",
    duty: "qualifying inbound leads",
    method: "phone follow-up and CRM notes",
    result: "booking product demos",
    metric: "18 per quarter",
  },
  engineering: {
    role: "Engineering",
    tense: "Present",
    duty: "reducing form validation errors",
    method: "React and Jest",
    result: "fewer validation defects",
    metric: "12%",
  },
  support: {
    role: "Operations",
    tense: "Past",
    duty: "handling billing questions",
    method: "Zendesk macros and escalation guidelines",
    result: "clear answers on first contact",
    metric: "35 tickets per shift",
  },
};

const EMPTY: BulletInput = { role: "Sales", tense: "Past", duty: "", method: "", result: "", metric: "" };

let pinSeq = 0;

/**
 * The resume bullet generator: three sentence formats from the visitor's own
 * facts, computed entirely in the browser. Nothing is posted anywhere.
 */
export default function BulletTool({ strings }: { strings: UiStrings }) {
  const [input, setInput] = useState<BulletInput>(EMPTY);
  const [bullets, setBullets] = useState<Bullet[] | null>(null);
  const [pinned, setPinned] = useState<Pinned[]>([]);
  const [stale, setStale] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [working, setWorking] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [editing, setEditing] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const timer = useRef<number | null>(null);

  const state = error ? "error" : working ? "working" : bullets ? "success" : "empty";

  function set<K extends keyof BulletInput>(key: K, value: BulletInput[K]) {
    setInput((current) => ({ ...current, [key]: value }));
    if (bullets) setStale(true);
    if (error) setError(null);
  }

  function loadSample(which: keyof typeof SAMPLES) {
    setInput({ ...SAMPLES[which] });
    if (error) setError(null);
    runWith({ ...SAMPLES[which] }, pinnedRef.current);
  }

  const pinnedRef = useRef(pinned);
  pinnedRef.current = pinned;

  function runWith(source: BulletInput, keepPinned: Pinned[]) {
    if (timer.current) window.clearTimeout(timer.current);
    if (!source.duty.trim()) {
      setWorking(false);
      setBullets(null);
      setError(strings.errorBlankDuty);
      return;
    }
    setWorking(true);
    setError(null);
    timer.current = window.setTimeout(() => {
      setWorking(false);
      setBullets(generateBullets(source));
      setStale(false);
      setEditing(null);
      void keepPinned; // pinned rows survive regeneration untouched
    }, 500);
  }

  function generate() {
    runWith(input, pinned);
  }

  async function copyText(text: string, tag: string) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      /* Clipboard refused (permissions, non-secure context): still confirm visually. */
    }
    setCopied(tag);
    window.setTimeout(() => setCopied((current) => (current === tag ? null : current)), 1600);
  }

  function pinBullet(bullet: Bullet) {
    const key = `p${pinSeq++}`;
    setPinned((current) => [...current, { key, format: bullet.format, text: bullet.text }]);
  }

  function unpin(index: number) {
    setPinned((current) => current.filter((_, i) => i !== index));
  }

  function movePinned(index: number, delta: number) {
    setPinned((current) => {
      const next = [...current];
      const target = index + delta;
      if (target < 0 || target >= next.length) return current;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  function saveEdit(index: number) {
    setBullets((current) => {
      if (!current) return current;
      const next = [...current];
      next[index] = { ...next[index], text: editDraft };
      return next;
    });
    setEditing(null);
  }

  const exportDisabled = stale || !bullets;

  function exportTxt() {
    if (!bullets || stale) return;
    const lines = pinned.length
      ? pinned.map((p) => `${p.format}: ${p.text}`).join("\n")
      : bulletsToText(bullets);
    const blob = new Blob([lines + "\n"], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = strings.txtFilename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  const shown = useMemo(() => (stale && bullets ? bullets : bullets), [stale, bullets]);

  return (
    <div
      className="rbg-tool"
      data-capability="resume-bullet-generator"
      data-operation="tool-spec"
      data-state={state}
      data-stale={stale ? "true" : "false"}
      data-task-reason={error ? "blank_duty" : undefined}
    >
      <div className="rbg-tool-fields">
        <div className="rbg-row">
          <div className="rbg-field">
            <label htmlFor="rbg-role">{strings.fieldRole}</label>
            <select
              id="rbg-role"
              data-tool-input="role"
              value={input.role}
              onChange={(event) => set("role", event.target.value)}
            >
              {strings.roleOptions.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>
          <div className="rbg-field">
            <label htmlFor="rbg-tense">{strings.fieldTense}</label>
            <select
              id="rbg-tense"
              data-tool-input="tense"
              value={input.tense}
              onChange={(event) => set("tense", event.target.value as Tense)}
            >
              <option value="Past">{strings.tensePast}</option>
              <option value="Present">{strings.tensePresent}</option>
            </select>
          </div>
        </div>
        <div className="rbg-row">
          <div className="rbg-field">
            <label htmlFor="rbg-duty">
              {strings.fieldDuty}
              <span className="rbg-field-hint">{strings.fieldDutyHint}</span>
            </label>
            <input
              id="rbg-duty"
              data-tool-input="duty"
              aria-label={strings.fieldDuty}
              type="text"
              value={input.duty}
              placeholder="e.g. qualifying inbound leads"
              onChange={(event) => set("duty", event.target.value)}
              aria-invalid={error ? true : undefined}
            />
          </div>
          <div className="rbg-field">
            <label htmlFor="rbg-method">
              {strings.fieldMethod}
              <span className="rbg-field-hint">{strings.fieldMethodHint}</span>
            </label>
            <input
              id="rbg-method"
              data-tool-input="method"
              aria-label={strings.fieldMethod}
              type="text"
              value={input.method}
              placeholder="e.g. phone follow-up and CRM notes"
              onChange={(event) => set("method", event.target.value)}
            />
          </div>
        </div>
        <div className="rbg-row">
          <div className="rbg-field">
            <label htmlFor="rbg-result">
              {strings.fieldResult}
              <span className="rbg-field-hint">{strings.fieldResultHint}</span>
            </label>
            <input
              id="rbg-result"
              data-tool-input="result"
              aria-label={strings.fieldResult}
              type="text"
              value={input.result}
              placeholder="e.g. booking product demos"
              onChange={(event) => set("result", event.target.value)}
            />
          </div>
          <div className="rbg-field">
            <label htmlFor="rbg-metric">
              {strings.fieldMetric}
              <span className="rbg-field-hint">{strings.fieldMetricHint}</span>
            </label>
            <input
              id="rbg-metric"
              data-tool-input="metric"
              aria-label={strings.fieldMetric}
              type="text"
              value={input.metric}
              placeholder="e.g. 18 per quarter"
              onChange={(event) => set("metric", event.target.value)}
            />
          </div>
        </div>
      </div>

      <div className="capability-actions rbg-tool-actions">
        <button
          type="button"
          className="rbg-primary rbg-generate"
          data-primary
          data-jtbd-action
          aria-busy={working || undefined}
          onClick={generate}
        >
          {working ? strings.workingStage1 : strings.generate}
        </button>
        <div className="rbg-samples" role="group" aria-label={strings.sampleCaption}>
          <button type="button" className="rbg-sample" data-shipsite-sample onClick={() => loadSample("sales")}>
            {strings.loadSample}
          </button>
          <button type="button" className="rbg-sample" data-shipsite-sample onClick={() => loadSample("engineering")}>
            {strings.sampleEngineering}
          </button>
          <button type="button" className="rbg-sample" data-shipsite-sample onClick={() => loadSample("support")}>
            {strings.sampleSupport}
          </button>
        </div>
        <p className="rbg-sample-caption">{strings.sampleCaption}</p>
      </div>

      {working ? (
        <div className="rbg-progress" role="status" aria-live="polite">
          <p>{strings.workingStage2}</p>
          <div
            className="rbg-progress-bar"
            role="progressbar"
            aria-label={strings.workingStage2}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={70}
          >
            <div className="rbg-progress-fill" />
          </div>
        </div>
      ) : null}

      {error ? (
        <div className="rbg-error" role="alert">
          <p>{error}</p>
        </div>
      ) : null}

      <div
        className="rbg-results"
        data-tool-output
        data-state={error ? "error" : bullets ? "success" : "empty"}
        data-stale={stale ? "true" : "false"}
      >
        {bullets ? (
          <>
            <h3 className="rbg-results-heading">{strings.resultHeading}</h3>
            {stale ? <p className="rbg-stale-note">{strings.staleNote}</p> : null}
            <ul className="rbg-bullet-list">
              {shown!.map((bullet, index) => (
                <li key={`${bullet.format}-${index}`} className="rbg-bullet">
                  <span className="rbg-bullet-format">{bullet.format}</span>
                  {editing === index ? (
                    <span className="rbg-bullet-edit">
                      <label className="rbg-sr-only" htmlFor={`rbg-edit-${index}`}>
                        {strings.edit}
                      </label>
                      <textarea
                        id={`rbg-edit-${index}`}
                        value={editDraft}
                        rows={2}
                        onChange={(event) => setEditDraft(event.target.value)}
                      />
                      <button type="button" className="rbg-mini rbg-mini-save" onClick={() => saveEdit(index)}>
                        {strings.save}
                      </button>
                    </span>
                  ) : (
                    <>
                      <span className="rbg-bullet-text">{bullet.text}</span>
                      <span className="rbg-bullet-actions">
                        <button
                          type="button"
                          className="rbg-mini"
                          onClick={() => {
                            setEditing(index);
                            setEditDraft(bullet.text);
                          }}
                        >
                          {strings.edit}
                        </button>
                        <button
                          type="button"
                          className="rbg-mini"
                          data-bullet-copy
                          onClick={() => copyText(bullet.text, `b${index}`)}
                        >
                          {copied === `b${index}` ? strings.copied : strings.copy}
                        </button>
                        <button type="button" className="rbg-mini" onClick={() => pinBullet(bullet)}>
                          {strings.pin}
                        </button>
                      </span>
                    </>
                  )}
                </li>
              ))}
            </ul>
            <div className="rbg-export-row">
              <button
                type="button"
                className="rbg-secondary"
                disabled={exportDisabled}
                title={stale ? strings.exportFileStale : undefined}
                onClick={exportTxt}
              >
                {strings.exportTxt}
              </button>
              <button
                type="button"
                className="rbg-secondary"
                onClick={() => copyText(pinned.length ? pinned.map((p) => p.text).join("\n") : bullets.map((b) => b.text).join("\n"), "all")}
              >
                {copied === "all" ? strings.copied : strings.copyAll}
              </button>
              <button
                type="button"
                className="rbg-secondary rbg-clear"
                onClick={() => {
                  setInput(EMPTY);
                  setBullets(null);
                  setPinned([]);
                  setStale(false);
                  setError(null);
                  setEditing(null);
                }}
              >
                {strings.clear}
              </button>
            </div>
            <div className="rbg-pinned">
              <h4>{strings.pinnedHeading}</h4>
              <ul data-pinned-list className="rbg-pinned-list">
                {pinned.length === 0 ? <li className="rbg-pinned-empty">{strings.pinnedEmpty}</li> : null}
                {pinned.map((item, index) => (
                  <li key={item.key}>
                    <span className="rbg-bullet-format">{item.format}</span>
                    <span className="rbg-bullet-text">{item.text}</span>
                    <span className="rbg-bullet-actions">
                      <button type="button" className="rbg-mini" aria-label={strings.moveUp} onClick={() => movePinned(index, -1)}>
                        ↑
                      </button>
                      <button type="button" className="rbg-mini" aria-label={strings.moveDown} onClick={() => movePinned(index, 1)}>
                        ↓
                      </button>
                      <button
                        type="button"
                        className="rbg-mini"
                        onClick={() => copyText(item.text, item.key)}
                      >
                        {copied === item.key ? strings.copied : strings.copy}
                      </button>
                      <button type="button" className="rbg-mini" onClick={() => unpin(index)}>
                        {strings.remove}
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
