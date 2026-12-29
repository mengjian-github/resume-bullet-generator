import { renderCopy } from "@/components/site/renderCopy";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { SectionFlow, FaqBlock } from "@/components/site/SectionFlow";
import { en } from "@/lib/ui-strings";
import type { NativeRouteProps } from "@/components/native/registry";

// Methodology: a reading page about how the generator writes bullets.
// One idea from this subject's world carries the design: the page is set as a
// short document with the generator one link away, not a second tool screen.
export default function MethodologyPage({ content, config }: NativeRouteProps) {
  const closing = content.ctas[0];
  return (
    <>
      <a href="#main" className="rbg-skip">Skip to content</a>
      <SiteHeader config={config} currentPath="/methodology/" strings={en} />
      <main id="main" className="rbg-main">
        <article>
        <div className="rbg-container">
          <div className="rbg-tool-head">
            <h1 className="rbg-h1">{content.h1}</h1>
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
