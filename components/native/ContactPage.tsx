import { renderCopy } from "@/components/site/renderCopy";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { SectionFlow, FaqBlock } from "@/components/site/SectionFlow";
import ContactForm from "@/components/site/ContactForm";
import { en } from "@/lib/ui-strings";
import type { NativeRouteProps } from "@/components/native/registry";

// Contact page: how to reach the site lands where the eye does — the form
// first, the approved sections under it, closing back at the generator.
export default function ContactPage({ content, config }: NativeRouteProps) {
  const toolCta = content.ctas.find((cta) => cta.href !== "/contact/" && cta.href.includes("/")) ?? { label: en.generate, href: "/#generator" };
  return (
    <>
      <a href="#main" className="rbg-skip">Skip to content</a>
      <SiteHeader config={config} currentPath="/contact/" strings={en} />
      <main id="main" className="rbg-main">
        <article>
        <div className="rbg-container">
          <div className="rbg-tool-head">
            <h1 className="rbg-h1">{content.h1}</h1>
            <p className="rbg-lede">{renderCopy(content.heroText)}</p>
          </div>
          <section id="contact-form" aria-label="Contact form" className="rbg-hero-tool">
            <ContactForm strings={en} />
          </section>
        </div>
        {content.sections.map((section) => (
          <SectionFlow key={section.id} section={section} />
        ))}
        {content.faq?.length ? <FaqBlock faq={content.faq} /> : null}
        {toolCta ? (
          <div className="rbg-section rbg-closing">
            <p className="rbg-closing-line">
              <a className="rbg-generate rbg-closing-cta" href={toolCta.href}>{toolCta.label}</a>
            </p>
          </div>
        ) : null}
      </article>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
