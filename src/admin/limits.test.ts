import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { MAX_NAME, MAX_NOTES } from "../rsvp/model";
import { renderGuestForm } from "./views/guest-form";

const logic = readFileSync(resolve(process.cwd(), "apps-script", "Logic.js"), "utf8");
const serverLimit = (name: string) => Number(new RegExp(`var ${name} = ([0-9]+);`).exec(logic)?.[1]);

describe("limity pól panelu = limity serwera (Logic.js)", () => {
  it("stałe klienta równe serwerowi", () => {
    expect(MAX_NAME).toBe(serverLimit("MAX_NAME"));
    expect(MAX_NOTES).toBe(serverLimit("MAX_NOTES"));
  });
  it("formularz gościa używa tych stałych (nazwa na kopercie, osoby, notatki)", () => {
    const form = renderGuestForm({ invitation: null, onCancel() {}, onSave: async () => {} });
    expect(form.querySelector<HTMLInputElement>("#gf-name")!.maxLength).toBe(MAX_NAME);
    expect(form.querySelector<HTMLInputElement>("#gf-slot0")!.maxLength).toBe(MAX_NAME);
    expect(form.querySelector<HTMLTextAreaElement>("#gf-notes")!.maxLength).toBe(MAX_NOTES);
  });
});
