import { footer, links, refs, site } from "../content";
import { Link } from "./ui";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container site-footer__grid">
        <Link className="wordmark" href="/">
          <img src="/brand-mark.svg" alt="" width="32" height="32" />
          <span className="wordmark__name">{site.name}</span>
        </Link>
        <p className="site-footer__links">
          {links.githubUrl ? <a href={links.githubUrl}>{footer.github}</a> : <span>{footer.githubSoon}</span>}
          {links.demoVideoUrl ? <a href={links.demoVideoUrl}>{footer.video}</a> : <span>{footer.videoSoon}</span>}
        </p>
        <div>
          <h2 className="tag" id="sources-title">{footer.sourcesTitle}</h2>
          <ol className="site-footer__sources" aria-labelledby="sources-title">
            {Object.entries(refs).map(([key, s]) => (
              <li key={key} id={`src-${key}`}><a href={s.url}>{s.title}</a></li>
            ))}
          </ol>
        </div>
        <p className="site-footer__team">{site.team}</p>
      </div>
      <p className="site-footer__signature" aria-hidden="true">{site.name}</p>
      <div className="border-band" aria-hidden="true" />
    </footer>
  );
}
