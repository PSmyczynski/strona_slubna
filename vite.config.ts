/// <reference types="vitest/config" />
import { readFileSync } from "node:fs";
import { defineConfig, type Plugin } from "vite";
import { loadConfig } from "./src/config/load.ts";
import { headTags, pageTitle, sampleDataProblem } from "./src/config/meta.ts";
import { firstName } from "./src/envelope/text.ts";

/** Ścieżka bazowa: "/" (własna domena) albo "/nazwa-repo/" (adres github.io). Ustawiana zmienną BASE_PATH. */
function basePath(): string {
  const raw = (process.env.BASE_PATH ?? "").trim();
  if (raw === "" || raw === "/") return "/";
  return `/${raw.replace(/^\/+|\/+$/g, "")}/`;
}

const WEDDING_JSON = new URL("./src/config/wedding.json", import.meta.url);
const readWedding = (): unknown => JSON.parse(readFileSync(WEDDING_JSON, "utf8"));

const escHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * Tytuł, opis, podgląd linku (Open Graph) i ikony z wedding.json do <head> obu stron.
 * Przy `vite build` pilnuje też, by przykładowe dane nie trafiły do publikacji: w CI (GitHub Actions) przerywa
 * budowanie, lokalnie tylko ostrzega (żeby dało się zbudować i obejrzeć stronę na przykładowych danych).
 */
function weddingHead(): Plugin {
  let base = "/";
  let build = false;
  return {
    name: "wedding-head",
    configResolved(c) {
      base = c.base;
      build = c.command === "build";
    },
    buildStart() {
      if (!build) return;
      const problem = sampleDataProblem(readWedding());
      if (!problem) return;
      if (process.env.CI) this.error(problem);
      else this.warn(problem);
    },
    transformIndexHtml: {
      order: "pre",
      handler(html, ctx) {
        const cfg = loadConfig(readWedding());
        const admin = ctx.path.includes("/admin/");
        const dj = ctx.path.includes("/dj/");
        const driver = ctx.path.includes("/kierowca/");
        const tags = headTags(cfg, base);
        // panel, DJ i kierowca: tylko ikony, bez opisu i podglądu linku
        const head = admin || dj || driver ? tags.split("\n").filter((l) => l.includes("<link ")).map((l) => l.trim()).join("\n    ") : tags;
        const couple = `${firstName(cfg.couple.bride)} & ${firstName(cfg.couple.groom)}`;
        const title = admin ? `Panel — ${couple}` : dj ? `DJ — ${couple}` : driver ? `Kierowca — ${couple}` : pageTitle(cfg);
        return html.replace(/<title>[\s\S]*?<\/title>/, `<title>${escHtml(title)}</title>\n    ${head}`);
      },
    },
  };
}

export default defineConfig({
  base: basePath(),
  plugins: [weddingHead()],
  build: {
    rollupOptions: { input: { main: "index.html", admin: "admin/index.html", dj: "dj/index.html", driver: "kierowca/index.html" } },
  },
  test: {
    include: ["src/**/*.test.ts", "apps-script/**/*.test.ts", "tools/**/*.test.ts"],
    environment: "jsdom",
  },
});
