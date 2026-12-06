import { hero } from "../content";
import { Wordmark } from "./BrandMark";
import { Link } from "./ui";

export function Hero() {
  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="hero__copy">
        <p className="tag">{hero.tag}</p>
        <h1 id="hero-title" className="hero__title">
          <Wordmark />
          <span className="visually-hidden">. {hero.headline}</span>
        </h1>
        <p className="hero__pitch" aria-hidden="true"><em>{hero.headline}</em></p>
        <p className="hero__sub">{hero.sub}</p>
        <p className="hero__meaning">{hero.meaning}</p>
        <div className="hero__actions">
          <Link className="button button--primary" href={hero.primaryHref}>{hero.primaryCta}</Link>
          <Link className="button button--secondary" href={hero.secondaryHref}>{hero.secondaryCta}</Link>
        </div>
      </div>
      <div className="container">
        <h2 className="visually-hidden" id="steps-title">{hero.stepsLabel}</h2>
        <ol className="steps" aria-labelledby="steps-title">
          {hero.steps.map((s) => (
            <li key={s.title}>
              <b>{s.title}</b>
              <span>{s.body}</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
