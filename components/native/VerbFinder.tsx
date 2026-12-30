"use client";

import { useState } from "react";
import { VERB_CATEGORIES, verbsFor, type VerbTense } from "@/lib/verb-library";
import type { UiStrings } from "@/lib/ui-strings";

type Props = { strings: UiStrings };

// The verb finder: one category select and one tense select drive five verb
// chips. Each chip copies in one tap or carries the verb to the generator.
export default function VerbFinder({ strings }: Props) {
  const [category, setCategory] = useState<string>(VERB_CATEGORIES[0].id);
  const [tense, setTense] = useState<VerbTense>("past");
  const [copied, setCopied] = useState<string | null>(null);
  const [copyFailed, setCopyFailed] = useState(false);

  const active = VERB_CATEGORIES.find((c) => c.id === category) ?? VERB_CATEGORIES[0];
  const verbs = verbsFor(active.id, tense);

  async function copyVerb(verb: string) {
    setCopyFailed(false);
    try {
      await navigator.clipboard.writeText(verb);
      setCopied(verb);
      window.setTimeout(() => setCopied((current) => (current === verb ? null : current)), 1600);
    } catch {
      setCopied(null);
      setCopyFailed(true);
    }
  }

  return (
    <div
      role="group"
      data-capability="verb-finder"
      data-operation="filter-action-verbs"
      data-state="result"
      aria-label={strings.verbFinderLegend}
      className="rbg-verbfinder rbg-verbfinder--single"
    >
      <div className="rbg-verb-controls rbg-verb-controls--pair">
        <div className="rbg-field">
          <label htmlFor="verb-category">{strings.verbCategory}</label>
          <select
            id="verb-category"
            data-tool-input="category"
            value={category}
            onChange={(event) => {
              setCategory(event.target.value);
              setCopied(null);
              setCopyFailed(false);
            }}
          >
            {VERB_CATEGORIES.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        <div className="rbg-field">
          <label htmlFor="verb-tense">{strings.verbTense}</label>
          <select
            id="verb-tense"
            data-tool-input="tense"
            value={tense}
            onChange={(event) => {
              setTense(event.target.value as VerbTense);
              setCopied(null);
              setCopyFailed(false);
            }}
          >
            <option value="past">{strings.tensePast}</option>
            <option value="present">{strings.tensePresent}</option>
          </select>
        </div>
      </div>

      <div className="rbg-verb-results" data-tool-output="verbs" aria-live="polite">
        <p className="rbg-verb-count">
          {active.label} · {tense === "past" ? strings.tensePast : strings.tensePresent} · {verbs.length} {strings.verbsCountSuffix}
        </p>
        <ul className="rbg-verb-chips">
          {verbs.map((verb) => (
            <li key={verb} data-verb={verb} className="rbg-verb-chip">
              <span className="rbg-verb-word-text">{verb}</span>
              <span className="rbg-verb-tense-tag">{tense === "past" ? strings.tensePast : strings.tensePresent}</span>
              <button
                type="button"
                className="rbg-verb-copy"
                data-verb-copy={verb}
                data-copied={copied === verb ? "true" : undefined}
                onClick={() => void copyVerb(verb)}
              >
                {copied === verb ? strings.copied : strings.copy}
              </button>
              <a className="rbg-verb-take" href={`/?verb=${encodeURIComponent(verb)}#tool`}>
                {strings.verbTakeToGenerator}
              </a>
            </li>
          ))}
        </ul>
        {copyFailed ? (
          <p className="rbg-error" role="alert">
            {strings.copyFailed}
          </p>
        ) : null}
      </div>
    </div>
  );
}
