import { renderCopy } from "@/components/site/renderCopy";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { SectionFlow, FaqBlock } from "@/components/site/SectionFlow";
import PricingPlans from "@/components/native/PricingPlans";
import { en } from "@/lib/ui-strings";
import type { NativeRouteProps } from "@/components/native/registry";

// Pricing page. Sales are closed by the owner's standing decision, so this is
// an informational pricing page: the two plans side by side with a billing
// toggle, the comparison table, who it is for, payment notes and an FAQ. No
// checkout or upgrade control is rendered anywhere. The one action is the free
// plan's, back to the tool.
export default function PricingPage({ content, config }: NativeRouteProps) {
  const plans = content.sections.find((s) => s.id === "plans");
  const rest = content.sections.filter((s) => s.id !== "plans");
  const freeCta = content.ctas.find((c) => !c.action && c.href === "/") ?? content.ctas[0];
  return (
    <>
      <a href="#main" className="rbg-skip">Skip to content</a>
      <SiteHeader config={config} currentPath="/pricing/" strings={en} />
      <main id="main" className="rbg-main">
        <div className="rbg-container">
          <div className="rbg-tool-head">
            <h1 className="rbg-h1">{content.h1}</h1>
            <p className="rbg-lede">{renderCopy(content.heroText)}</p>
          </div>
        </div>

        {plans ? (
          <section id="plans" className="rbg-section">
            <h2 className="rbg-h2">{plans.title}</h2>
            <div className="rbg-prose">{renderCopy(plans.body)}</div>
            <PricingPlans items={plans.items ?? []} freeCta={{ label: freeCta.label, href: freeCta.href }} strings={en} />
          </section>
        ) : null}

        {rest.map((section) => (
          <SectionFlow key={section.id} section={section} />
        ))}

        {content.faq?.length ? <FaqBlock faq={content.faq} /> : null}

        {freeCta ? (
          <div className="rbg-section rbg-closing">
            <p className="rbg-closing-line">
              <a className="rbg-generate rbg-closing-cta" href={freeCta.href}>{freeCta.label}</a>
            </p>
          </div>
        ) : null}
      </main>
      <SiteFooter config={config} />
    </>
  );
}