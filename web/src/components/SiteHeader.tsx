import { header, nav, site } from "../content";
import { ThemeToggle } from "./ThemeToggle";
import { Link } from "./ui";

export function SiteHeader({ path }: { path: string }) {
  return (
    <header className="site-header">
      <a className="skip-link" href="#main">{header.skip}</a>
      <div className="container site-header__bar">
        <Link className="wordmark" href="/">
          <img src="/brand-mark.svg" alt="" width="32" height="32" />
          <span className="wordmark__name">{site.name}</span>
        </Link>
        <nav className="site-nav" aria-label={header.navigation}>
          <ul className="site-nav__list" role="list">
            {nav.map((link) => (
              <li key={link.href}>
                <Link className="site-nav__link" href={link.href} aria-current={link.href === path ? "page" : undefined}>{link.label}</Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="site-header__end">
          <ThemeToggle />
          <Link className="button button--primary site-header__cta" href={header.ctaHref}>{header.cta}</Link>
        </div>
      </div>
    </header>
  );
}
