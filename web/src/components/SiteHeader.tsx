import { header, nav } from "../content";
import { ThemeToggle } from "./ThemeToggle";
import { Wordmark } from "./BrandMark";
import { Link } from "./ui";

export function SiteHeader({ path }: { path: string }) {
  return (
    <header className="site-header">
      <a className="skip-link" href="#main">{header.skip}</a>
      <div className="container site-header__bar">
        <Link className="wordmark" href="/">
          <Wordmark />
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
