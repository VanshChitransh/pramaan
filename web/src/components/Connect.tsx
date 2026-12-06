import { connect as t, links } from "../content";
import { CodeBlock, CodeTabs, SectionHead } from "./ui";

export function Connect() {
  return (
    <section id="connect" className="section section--sky connect" aria-labelledby="connect-title">
      <div className="container">
        <SectionHead id="connect-title" tag={t.tag} heading={t.heading} accent={t.accent}>
          <p className="lead">{t.lead}</p>
        </SectionHead>
        <div className="connect__setup">
          <CodeBlock snippet={{ name: t.urlLabel, file: t.urlLabel, code: links.mcpUrl, lang: "url" }} />
          <CodeTabs label={t.clientsLabel} snippets={[...t.clients]} />
          <details className="more">
            <summary>{t.more}</summary>
            <div className="card connect__tools">
              <dl className="tools">
                {t.tools.map((tool) => (
                  <div key={tool.name}><dt><code>{tool.name}</code></dt><dd>{tool.body}</dd></div>
                ))}
              </dl>
              <p className="muted">{t.toolsNote}</p>
            </div>
          </details>
        </div>
      </div>
    </section>
  );
}
