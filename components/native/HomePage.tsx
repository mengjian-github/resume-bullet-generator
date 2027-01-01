import { renderCopy } from "@/components/site/renderCopy";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { SectionFlow, FaqBlock } from "@/components/site/SectionFlow";
import BulletTool from "@/components/native/BulletTool";
import { en } from "@/lib/ui-strings";
import type { NativeRouteProps } from "@/components/native/registry";

// Home: the bullet generator is the first screen. One compact headline line,
// the tool at #generator, the page's intro (heroText) right under the tool,
// then the approved sections in the copy's order, closing back at the tool.
export default function HomePage({ content, config }: NativeRouteProps) {
  const toolCta = content.ctas.find((cta) => cta.href.includes("#tool")) ?? content.ctas[0];
  return (
    <>
      <a href="#main" className="rbg-skip">Skip to content</a>
      <SiteHeader config={config} currentPath="/" strings={en} />
      <main id="main" className="rbg-main">
        <div className="rbg-container">
          <div className="rbg-tool-head">
            <h1 className="rbg-h1">{content.h1}</h1>
          </div>
          <section id="tool" aria-label="Resume bullet generator" className="rbg-hero-tool">
            <BulletTool strings={en} />
            <p className="rbg-lede rbg-tool-lede">{renderCopy(content.heroText)}</p>
          </section>
        </div>
        {content.sections.map((section) => (
          <SectionFlow key={section.id} section={section} />
        ))}
        {content.faq?.length ? <FaqBlock faq={content.faq} /> : null}
        {toolCta ? (
          <div className="rbg-section rbg-closing">
            <p className="rbg-closing-line">
              <a className="rbg-generate rbg-closing-cta" href={toolCta.href} data-shipsite-cta data-cta-id="back-to-tool">{toolCta.label}</a>
            </p>
          </div>
        ) : null}
      </main>
      <SiteFooter config={config} />
    </>
  );
}
