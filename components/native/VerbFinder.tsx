"use client";

import { useMemo, useState } from "react";
import { VERB_CATEGORIES, VERB_LIBRARY, verbsFor, type Tense } from "@/lib/verb-library";
import type { UiStrings } from "@/lib/ui-strings";

/**
 * The action verb finder: a curated local table of strong verbs per job
 * category, filterable by category and tense, each verb copyable in place.
 * Everything runs in the page; no network request is made.
 */
export default function VerbFinder({ strings }: { strings: UiStrings }) {
  const [category, setCategory] = useState<string>("Any category");
  const [tense, setTense] = useState<Tense>("Past");
  const [copied, setCopied] = useState<string | null>(null);

  const verbs = useMemo(() => verbsFor(category as "Any category" | keyof typeof VERB_LIBRARY, tense), [category, tense]);

  async function copyVerb(verb: string) {
    try {
      await navigator.clipboard.writeText(verb);
    } catch {
      /* Clipboard refused (permissions, non-secure context): still mark copied visually. */
    }
    setCopied(verb);
    window.setTimeout(() => setCopied((current) => (current === verb ? null : current)), 1600);
  }

  const count = verbs.length;

  return (
    <div
      className="rbg-verbfinder"
      data-capability="action-verb-finder"
      data-operation="tool-spec"
      data-state="success"
    >
      <div className="rbg-verb-controls">
        <div className="rbg-field">
          <label htmlFor="rbg-verb-cat">{strings.verbCategory}</label>
          <select
            id="rbg-verb-cat"
            data-tool-input="category"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
          >
            <option value="Any category">{strings.verbCategoryAny}</option>
            {VERB_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
        <div className="rbg-field">
          <label htmlFor="rbg-verb-tense">{strings.verbTense}</label>
          <select
            id="rbg-verb-tense"
            data-tool-input="tense"
            value={tense}
            onChange={(event) => setTense(event.target.value as Tense)}
          >
            <option value="Past">{strings.tensePast}</option>
            <option value="Present">{strings.tensePresent}</option>
          </select>
        </div>
        <p className="rbg-verb-count" role="status">
          {count} {strings.verbsCountSuffix}
        </p>
      </div>

      <div className="rbg-verb-results" data-verb-results data-tool-output data-state="success">
        {VERB_CATEGORIES.map((cat) => {
          const list = verbsFor(cat, tense);
          const visible = category === "Any category" || category === cat;
          if (!visible) return null;
          return (
            <section key={cat} className="rbg-verb-group" aria-label={`${cat}, ${tense}`}>
              <h3>
                {cat} <span className="rbg-verb-tense-tag">{tense}</span>
              </h3>
              <ul className="rbg-verb-list">
                {list.map((verb) => (
                  <li key={verb}>
                    <span className="rbg-verb-word">{verb}</span>
                    <button
                      type="button"
                      className="rbg-verb-copy"
                      data-verb-copy
                      data-copied={copied === verb && copied.length === verb.length ? "true" : undefined}
                      onClick={() => copyVerb(verb)}
                      aria-label={`Copy ${verb}`}
                    >
                      {copied === verb ? strings.verbCopied : strings.verbCopy}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
