import { renderCopy } from "@/components/site/renderCopy";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { SectionFlow, FaqBlock } from "@/components/site/SectionFlow";
import VerbFinder from "@/components/native/VerbFinder";
import { en } from "@/lib/ui-strings";
import type { NativeRouteProps } from "@/components/native/registry";

// Action verbs page: the verb finder tool first, its intro right under it,
// then the approved sections in order, closing back at the tool.
export default function ActionVerbsPage({ content, config }: NativeRouteProps) {
  const toolCta = content.ctas.find((cta) => cta.href.includes("#")) ?? content.ctas[0];
  return (
    <>
      <a href="#main" className="rbg-skip">Skip to content</a>
      <SiteHeader config={config} currentPath="/action-verbs/" strings={en} />
      <main id="main" className="rbg-main"><article>
        <div className="rbg-container">
          <div className="rbg-tool-head">
            <h1 className="rbg-h1">{content.h1}</h1>
          </div>
          <section id="verbs" aria-label="Action verb finder" className="rbg-hero-tool">
            <VerbFinder strings={en} />
            <p className="rbg-lede rbg-tool-lede">{renderCopy(content.heroText)}</p>
          </section>
        </div>
        {content.sections.map((section) => (
          <SectionFlow key={section.id} section={section} />
        ))}
        {content.faq?.length ? <FaqBlock faq={content.faq} /> : null}
        {toolCta ? (
          <div className="rbg-section rbg-closing">
            {content.closingLine ? <p className="rbg-closing-line">{content.closingLine}</p> : null}
            <p className="rbg-closing-line">
              <a className="rbg-generate rbg-closing-cta" href={toolCta.href}>{toolCta.label}</a>
            </p>
          </div>
        ) : null}
      </article></main>
      <SiteFooter config={config} />
    </>
  );
}
