import { renderCopy } from "@/components/site/renderCopy";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { SectionFlow, FaqBlock } from "@/components/site/SectionFlow";
import { en } from "@/lib/ui-strings";
import type { NativeRouteProps } from "@/components/native/registry";

// About: the plain reading page about who runs the site and why it exists,
// set in the same document family as /methodology/ with the generator one
// link away, not a second tool screen.
export default function AboutPage({ content, config }: NativeRouteProps) {
  return (
    <>
      <a href="#main" className="rbg-skip">Skip to content</a>
      <SiteHeader config={config} currentPath="/about/" strings={en} />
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
