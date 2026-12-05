import { connect as t, links } from "../content";
import { CopyBox, SectionHead } from "./ui";

export function Connect() {
  const [first, ...rest] = t.clients;
  return (
    <section id="connect" className="section section--sky connect" aria-labelledby="connect-title">
      <div className="container">
        <SectionHead id="connect-title" tag={t.tag} heading={t.heading} accent={t.accent}>
          <p className="lead">{t.lead}</p>
        </SectionHead>
        <div className="connect__setup">
          <CopyBox label={t.urlLabel} text={links.mcpUrl} />
          <CopyBox label={`${first.name}: ${first.file}`} text={first.code} />
          <details className="more">
            <summary>{t.more}</summary>
            <div className="connect__grid">
              <div className="connect__setup">
                <CopyBox label={t.npxLabel} text={t.npx} />
                {rest.map((c) => <CopyBox key={c.name} label={`${c.name}: ${c.file}`} text={c.code} multiline={c.code.includes("\n")} />)}
              </div>
              <div className="card">
                <h3>{t.toolsTitle}</h3>
                <dl className="tools">
                  {t.tools.map((tool) => (
                    <div key={tool.name}><dt><code>{tool.name}</code></dt><dd>{tool.body}</dd></div>
                  ))}
                </dl>
                <p className="muted">{t.toolsNote}</p>
              </div>
            </div>
          </details>
        </div>
      </div>
    </section>
  );
}
