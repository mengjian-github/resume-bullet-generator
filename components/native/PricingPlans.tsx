"use client";

import { useState } from "react";
import { renderCopy } from "@/components/site/renderCopy";
import type { UiStrings } from "@/lib/ui-strings";

type PlanItem = { title: string; body: string };

// The pricing page's plan cards. Sales are closed (owner decision), so the
// Supporter card carries no checkout control — only the plan's price and what
// it would add, with a plain note that it is not on sale yet. The free card is
// the page's one action, back to the tool. Monthly/yearly toggle switches which
// Supporter price shows; the shared Free card is drawn once.
export default function PricingPlans({
  items,
  freeCta,
  strings,
}: {
  items: PlanItem[];
  freeCta: { label: string; href: string };
  strings: UiStrings;
}) {
  const [period, setPeriod] = useState<"monthly" | "yearly">("monthly");
  const free = items[0];
  const monthly = items[1];
  const yearly = items[2];
  const supporterName = (monthly?.title ?? "Supporter").split(" — ")[0];
  const active = period === "monthly" ? monthly : yearly;

  return (
    <div className="rbg-pricing">
      <div className="rbg-billing-toggle" role="group" aria-label={strings.pricingBillingLabel}>
        <button type="button" aria-pressed={period === "monthly"} onClick={() => setPeriod("monthly")}>
          {strings.pricingMonthly}
        </button>
        <button type="button" aria-pressed={period === "yearly"} onClick={() => setPeriod("yearly")}>
          {strings.pricingYearly}
        </button>
      </div>

      <div className="rbg-plan-grid">
        <article className="rbg-plan rbg-plan--free">
          <h3>{free?.title ?? "Free"}</h3>
          <p className="rbg-plan-price">
            <span className="rbg-plan-big">$0</span>
          </p>
          {free ? <p className="rbg-plan-desc">{renderCopy(free.body)}</p> : null}
          <ul className="rbg-plan-features">
            <li>{strings.pricingFreeFeat1}</li>
            <li>{strings.pricingFreeFeat2}</li>
            <li>{strings.pricingFreeFeat3}</li>
          </ul>
          <a className="rbg-generate rbg-plan-cta" href={freeCta.href}>{freeCta.label}</a>
        </article>

        {/* Measurement (selling-funnel.v1): this card is the paid offer's
            impression. data-shipsite-paywall + offer/moment/variant let the
            kit count "saw the paid card" once per rendering; the billing
            toggle's period is the variant. No checkout control: sales are
            closed by the owner's decision. */}
        <article
          className="rbg-plan rbg-plan--supporter"
          data-shipsite-paywall=""
          data-shipsite-offer="supporter"
          data-shipsite-moment="page"
          data-shipsite-variant={period}
          data-product="supporter"
        >
          <h3>{supporterName}</h3>
          {period === "monthly" ? (
            <p className="rbg-plan-price">
              <span className="rbg-plan-big">$2</span>
              <s className="rbg-plan-strike">$5</s>
            </p>
          ) : (
            <p className="rbg-plan-price">
              <span className="rbg-plan-big">$4</span>
              <span className="rbg-plan-unit">{strings.pricingPerMonth}</span>
            </p>
          )}
          {active ? <p className="rbg-plan-desc">{renderCopy(active.body)}</p> : null}
          <ul className="rbg-plan-features">
            <li>{strings.pricingSupFeat1}</li>
            <li>{strings.pricingSupFeat2}</li>
            <li>{strings.pricingSupFeat3}</li>
            <li>{strings.pricingSupFeat4}</li>
          </ul>
          <p className="rbg-plan-note" role="note">{strings.pricingNotOnSale}</p>
        </article>
      </div>
    </div>
  );
}