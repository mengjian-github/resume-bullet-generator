"use client";

import { AccountArea } from "../AccountArea";
import { FontLoader } from "./FontLoader";
import { SiteEvents } from "../SiteEvents";
import { ShipsiteRatings } from "../ShipsiteRatings";
import { ShipsiteHeaderMenu } from "../ShipsiteHeaderMenu";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { SiteConfig } from "@/lib/site-config";
import { en, type UiStrings } from "@/lib/ui-strings";

function headerLinks(config: SiteConfig): { label: string; href: string }[] {
  const seen = new Set<string>();
  const links: { label: string; href: string }[] = [];
  for (const item of config.nav) {
    if (seen.has(item.href)) continue;
    seen.add(item.href);
    links.push(item);
  }
  for (const group of config.navGroups ?? []) {
    for (const item of group.items) {
      if (seen.has(item.href)) continue;
      seen.add(item.href);
      links.push(item);
    }
  }
  return links;
}

/** The site's header: brand left, one compact row of links, the generate action right. */
export function SiteHeader({ config, currentPath, strings = en }: { config: SiteConfig; currentPath?: string; strings?: UiStrings }) {
  const pathname = usePathname();
  const here = currentPath ?? pathname ?? "/";
  const links = headerLinks(config);
  return (
    <header className="rbg-header resume-bar">
      <FontLoader />
      {/* First-party measurement (owner-accounts.md, Analytics): this site wears
          its own header, not the kit Header that mounts SiteEvents, so the
          delegate mounts here — page_view (the visit), the tool's task steps and
          the review invite all report through it. */}
      <SiteEvents />
      {/* The review invite (owner-accounts.md): a fixed card, shown once after
          the visitor's own completed result; it never reflows the page. */}
      <ShipsiteRatings />
      <div className="rbg-header-inner ss-container">
        <Link className="rbg-brand" href="/">
          {config.brandLogo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="rbg-brand-logo" src={config.brandLogo} alt="" width={28} height={28} />
          ) : null}
          <span className="rbg-brand-name">{config.brandName}</span>
        </Link>
        <ShipsiteHeaderMenu className="ss-header-menu">
          <summary aria-label={strings.openMenu}><span>Menu</span></summary>
          <nav className="resume-drawer" aria-label="Site">
            {links.map((link) => (
              <a key={link.href} href={link.href} aria-current={here === link.href ? "page" : undefined}>
                {link.label}
              </a>
            ))}
            <a className="rbg-drawer-cta" href="/#tool" data-shipsite-cta data-cta-id="header-drawer">{strings.headerCta}</a>
            <AccountArea layout="list" pricingHref="" />
          </nav>
        </ShipsiteHeaderMenu>
        <nav className="rbg-nav" aria-label="Site">
          {links.map((link) => (
            <a key={link.href} href={link.href} aria-current={here === link.href ? "page" : undefined}>
              {link.label}
            </a>
          ))}
        </nav>
        <a className="rbg-header-cta" href="/#tool" data-shipsite-cta data-cta-id="header">
          {strings.headerCta}
        </a>
        <div className="resume-account">
          <AccountArea pricingHref="" />
        </div>
      </div>
    </header>
  );
}

/** The site's footer: the config's link groups and the footer note. */
export function SiteFooter({ config }: { config: SiteConfig }) {
  return (
    <footer className="rbg-footer">
      <div className="ss-container rbg-footer-inner">
        <div className="rbg-footer-brand">
          <Link className="rbg-brand" href="/">
            {config.brandLogo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img className="rbg-brand-logo" src={config.brandLogo} alt="" width={28} height={28} />
            ) : null}
            <span className="rbg-brand-name">{config.brandName}</span>
          </Link>
          {config.footerNote ? <p className="rbg-footer-note">{config.footerNote}</p> : null}
        </div>
        <div className="rbg-footer-groups">
          {(config.footerGroups ?? []).map((group) => (
            <nav key={group.title} className="rbg-footer-group" aria-label={group.title}>
              <h2>{group.title}</h2>
              <ul>
                {group.links.map((link) => (
                  <li key={link.href}>
                    <a href={link.href}>{link.label}</a>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
      </div>
    </footer>
  );
}
