// The site's copy renderer: frozen copy prose carries [label](href) links and
// **bold**. Every page renders prose through this one helper so the links come
// out as real anchors, never visible brackets.
import type { ReactNode } from "react";

const TOKEN = /(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g;

export function renderCopy(text: string): ReactNode[] {
  return text.split(TOKEN).filter(Boolean).map((part, i) => {
    const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (link) {
      return (
        <a key={`l-${i}`} href={link[2]}>
          {link[1]}
        </a>
      );
    }
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={`b-${i}`}>{part.slice(2, -2)}</strong>;
    }
    return <span key={`t-${i}`}>{part}</span>;
  });
}

/** A body of prose, split on blank lines into paragraphs, each rendered. */
export function renderParagraphs(value: string, keyPrefix: string): ReactNode[] {
  return value
    .split(/\n{2,}/)
    .filter(Boolean)
    .map((block, i) => <p key={`${keyPrefix}-${i}`}>{renderCopy(block)}</p>);
}
