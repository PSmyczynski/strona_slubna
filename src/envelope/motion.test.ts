import { describe, expect, it } from "vitest";
import { motionSettings } from "./motion";

describe("motionSettings", () => {
  it("bez parametrów: ustawienie systemu", () => {
    expect(motionSettings("", false, true)).toEqual({ reducedMotion: false, freezeAt: null });
    expect(motionSettings("", true, true)).toEqual({ reducedMotion: true, freezeAt: null });
  });

  it("w trybie deweloperskim ?motion=full / ?motion=reduce nadpisują system", () => {
    expect(motionSettings("?motion=full", true, true).reducedMotion).toBe(false);
    expect(motionSettings("?z=K7M2PQX&motion=reduce", false, true).reducedMotion).toBe(true);
  });

  it("?freeze=<ms> tylko w trybie deweloperskim", () => {
    expect(motionSettings("?motion=full&freeze=1200", false, true).freezeAt).toBe(1200);
    expect(motionSettings("?freeze=abc", false, true).freezeAt).toBeNull();
  });

  it("w produkcji parametry są ignorowane — gość z ograniczonym ruchem zawsze dostaje przenikanie", () => {
    expect(motionSettings("?motion=full&freeze=1200", true, false)).toEqual({ reducedMotion: true, freezeAt: null });
  });
});
