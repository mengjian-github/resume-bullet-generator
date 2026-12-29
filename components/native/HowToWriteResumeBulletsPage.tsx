import { renderCopy } from "@/components/site/renderCopy";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { SectionFlow, FaqBlock } from "@/components/site/SectionFlow";
import { en } from "@/lib/ui-strings";
import type { NativeRouteProps } from "@/components/native/registry";

// Guide page: how to write resume bullet points. Same family as the
// methodology page — a reading page, approved copy, closing back at the tools.
export default function HowToWriteResumeBulletsPage({ content, config }: NativeRouteProps) {
  return (
    <>
      <a href="#main" className="rbg-skip">Skip to content</a>
      <SiteHeader config={config} currentPath="/how-to-write-resume-bullets/" strings={en} />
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
        {content.ctas.length ? (
          <div className="rbg-section rbg-closing">
            <p className="rbg-closing-line">
              {content.ctas.map((cta) => (
                <a key={cta.href} className="rbg-generate rbg-closing-cta" href={cta.href}>{cta.label}</a>
              ))}
            </p>
          </div>
        ) : null}
      </article>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
