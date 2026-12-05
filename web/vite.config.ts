import react from "@vitejs/plugin-react";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";
import { hero, site } from "./src/content.ts";

const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

/** Writes the title, description and social tags from content.ts, so copy lives in one place. */
function headFromContent(): Plugin {
  return {
    name: "site-head-from-content",
    transformIndexHtml(html) {
      const title = `${site.name} | ${hero.headline}`;
      const tags = [
        `<title>${escape(title)}</title>`,
        `<meta name="description" content="${escape(site.description)}" />`,
        `<meta property="og:type" content="website" />`,
        `<meta property="og:site_name" content="${escape(site.name)}" />`,
        `<meta property="og:title" content="${escape(title)}" />`,
        `<meta property="og:description" content="${escape(site.description)}" />`,
      ];
      return html.replace("<!-- head-from-content -->", tags.join("\n    "));
    },
  };
}

export default defineConfig({
  plugins: [react(), headFromContent()],
  // Local dev: `vercel dev` at the repo root serves /api; plain `vite` proxies /api there if it runs on 3000.
  server: { proxy: { "/api": "http://localhost:3000" } },
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.{ts,tsx}"],
  },
});
