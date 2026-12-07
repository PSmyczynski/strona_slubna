/// <reference types="vitest/config" />
import { defineConfig } from "vite";

/** Ścieżka bazowa: "/" (własna domena) albo "/nazwa-repo/" (adres github.io). Ustawiana zmienną BASE_PATH. */
function basePath(): string {
  const raw = (process.env.BASE_PATH ?? "").trim();
  if (raw === "" || raw === "/") return "/";
  return `/${raw.replace(/^\/+|\/+$/g, "")}/`;
}

export default defineConfig({
  base: basePath(),
  build: {
    rollupOptions: { input: { main: "index.html", admin: "admin/index.html" } },
  },
  test: {
    include: ["src/**/*.test.ts", "apps-script/**/*.test.ts", "tools/**/*.test.ts"],
    environment: "jsdom",
  },
});
