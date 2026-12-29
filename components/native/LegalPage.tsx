import { renderCopy } from "@/components/site/renderCopy";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { SectionFlow, FaqBlock } from "@/components/site/SectionFlow";
import { en } from "@/lib/ui-strings";
import type { NativeRouteProps } from "@/components/native/registry";

// Legal pages (privacy, terms, cookies): the policy text first and plainly,
// dateModified once at the top when the copy carries schema data, closing
// back at the tool. No tables or cards unless the copy carries them.
export default function LegalPage({ content, config }: NativeRouteProps) {
  const closing = content.ctas.find((cta) => cta.primary) ?? content.ctas[0];
  const modified = contentSchemaDate(content);
  return (
    <>
      <a href="#main" className="rbg-skip">Skip to content</a>
      <SiteHeader config={config} strings={en} />
      <main id="main" className="rbg-main">
        <article>
        <div className="rbg-container">
          <div className="rbg-tool-head">
            <h1 className="rbg-h1">{content.h1}</h1>
            {modified ? (
              <p className="rbg-field-hint">
                Last updated <time dateTime={modified}>{modified}</time>
              </p>
            ) : null}
            <p className="rbg-lede">{renderCopy(content.heroText)}</p>
          </div>
        </div>
        {content.sections.map((section) => (
          <SectionFlow key={section.id} section={section} />
        ))}
        {content.faq?.length ? <FaqBlock faq={content.faq} /> : null}
        {closing ? (
          <div className="rbg-section rbg-closing">
            <p className="rbg-closing-line">
              <a className="rbg-generate rbg-closing-cta" href={closing.href}>{closing.label}</a>
            </p>
          </div>
        ) : null}
      </article>
      </main>
      <SiteFooter config={config} />
    </>
  );
}

function contentSchemaDate(content: { schema?: unknown }): string | null {
  if (!content.schema) return null;
  try {
    const parsed = typeof content.schema === "string" ? JSON.parse(content.schema) : content.schema;
    if (parsed && typeof parsed.dateModified === "string") return parsed.dateModified;
  } catch {
    // copy schema is approved text; a malformed value renders no date
  }
  return null;
}
