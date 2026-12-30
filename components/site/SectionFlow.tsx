// Shared section renderer: renders a PageSection's body, items, steps and
// table in the site's own classes. Pages compose it in their own order; this
// is styling, not a page layout.
import type { PageSection } from "@/lib/content";
import { renderCopy, renderParagraphs } from "@/components/site/renderCopy";

function para(value: string, keyPrefix: string) {
  return renderParagraphs(value, keyPrefix);
}

export function SectionFlow({ section }: { section: PageSection }) {
  return (
    <section id={section.id} className="rbg-section">
      <h2 className="rbg-h2">{section.title}</h2>
      <div className="rbg-prose">{para(section.body, "b")}</div>
      {section.items?.length ? (
        <div className="rbg-cards">
          {section.items.map((item) => (
            <div className="rbg-card" key={item.title}>
              <h3>{item.title}</h3>
              <p>{renderCopy(item.body)}</p>
            </div>
          ))}
        </div>
      ) : null}
      {section.steps?.length ? (
        <ol className="rbg-steps rbg-prose">
          {section.steps.map((step) => (
            <li key={step.title}>
              <strong>{step.title}.</strong> {renderCopy(step.body)}
            </li>
          ))}
        </ol>
      ) : null}
      {section.table ? (
        <div className="rbg-table-wrap">
          <table className="rbg-table">
            {section.table.caption ? <caption className="rbg-field-hint">{section.table.caption}</caption> : null}
            <thead>
              <tr>
                {section.table.columns.map((col) => (
                  <th key={col} scope="col">{col}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {section.table.rows.map((row, i) => (
                <tr key={i}>
                  {row.cells.map((cell, j) => (
                    <td key={j}>{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {(section.table as { lastCheckedAt?: string }).lastCheckedAt ? (
            <p className="rbg-field-hint rbg-table-checked">
              Last checked{" "}
              <time dateTime={(section.table as { lastCheckedAt?: string }).lastCheckedAt}>
                {(section.table as { lastCheckedAt?: string }).lastCheckedAt}
              </time>
            </p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

export function FaqBlock({ faq }: { faq: { question: string; answer: string }[] }) {
  return (
    <section className="rbg-section">
      <h2 className="rbg-h2">Questions people ask</h2>
      {faq.map((item) => (
        <details className="rbg-faq" key={item.question}>
          <summary>{item.question}</summary>
          <div className="rbg-prose">
            <p>{renderCopy(item.answer)}</p>
          </div>
        </details>
      ))}
    </section>
  );
}
