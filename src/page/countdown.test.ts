import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { WeddingConfig } from "../config/types";
import { countdown, runCountdown, weddingStart } from "./countdown";

describe("countdown", () => {
  it("2028-08-18T00:00 od 2028-08-16T12:00 → 1 dzień 12 godzin", () => {
    expect(countdown(new Date("2028-08-18T00:00"), new Date("2028-08-16T12:00"))).toEqual({
      days: 1,
      hours: 12,
      minutes: 0,
      seconds: 0,
    });
  });

  it("liczy minuty i sekundy (w dół)", () => {
    const target = new Date("2028-08-18T15:00:00");
    const now = new Date(target.getTime() - (2 * 86400 + 3 * 3600 + 4 * 60 + 5) * 1000 - 400);
    expect(countdown(target, now)).toEqual({ days: 2, hours: 3, minutes: 4, seconds: 5 });
  });

  it("po dacie → null", () => {
    expect(countdown(new Date("2028-08-18T00:00"), new Date("2028-08-18T00:00:01"))).toBeNull();
  });

  it("dokładnie w chwili ślubu → null", () => {
    const t = new Date("2028-08-18T15:00");
    expect(countdown(t, new Date(t))).toBeNull();
  });
});

describe("weddingStart (czas polski)", () => {
  const cfg = (ceremony: string | null, reception: string | null) =>
    ({
      date: "2028-08-18",
      ceremony: ceremony === null ? null : { name: "Kościół", address: "Kąty", time: ceremony, lat: 0, lng: 0 },
      reception: { name: "Sarah", address: "Kuklice", time: reception, lat: 0, lng: 0 },
    }) as unknown as WeddingConfig;

  it("godzina ceremonii 15:00 w sierpniu (CEST) → 13:00 UTC", () => {
    expect(weddingStart(cfg("15:00", "17:00")).toISOString()).toBe("2028-08-18T13:00:00.000Z");
  });

  it("bez ceremonii → godzina przyjęcia", () => {
    expect(weddingStart(cfg(null, "17:30")).toISOString()).toBe("2028-08-18T15:30:00.000Z");
  });

  it("bez godzin → początek dnia ślubu w Polsce", () => {
    expect(weddingStart(cfg(null, null)).toISOString()).toBe("2028-08-17T22:00:00.000Z");
  });

  it("godzina w innym zapisie („ok. 15.30”) jest rozpoznana; nieczytelna → początek dnia", () => {
    expect(weddingStart(cfg("ok. 15.30", null)).toISOString()).toBe("2028-08-18T13:30:00.000Z");
    expect(weddingStart(cfg("po południu", null)).toISOString()).toBe("2028-08-17T22:00:00.000Z");
  });
});

describe("runCountdown", () => {
  beforeEach(() => vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date"] }));
  afterEach(() => vi.useRealTimers());

  const target = new Date("2028-08-18T13:00:00Z");
  const cells = () => ({
    days: document.createElement("b"),
    daysLabel: document.createElement("small"),
    hours: document.createElement("b"),
    minutes: document.createElement("b"),
    seconds: document.createElement("b"),
  });
  const left = () => target.getTime() - Date.now();

  it("odświeża tuż po pełnej sekundzie — każda sekunda raz, bez przeskoków i powtórzeń", () => {
    vi.setSystemTime(target.getTime() - 3300);   // start w połowie sekundy
    const c = cells();
    runCountdown(c, target, () => new Date(), String, () => {});
    const seen = [c.seconds.textContent];
    for (let i = 0; i < 3; i++) {
      vi.advanceTimersToNextTimer();
      expect(left() % 1000).toBeGreaterThan(900);   // zaraz po zmianie sekundy, nie 300 ms później
      seen.push(c.seconds.textContent);
    }
    expect(seen).toEqual(["03", "02", "01", "00"]);
  });

  it("onEnd raz, gdy chwila minie; potem żadnych timerów", () => {
    vi.setSystemTime(target.getTime() - 1200);
    const onEnd = vi.fn();
    runCountdown(cells(), target, () => new Date(), String, onEnd);
    vi.advanceTimersByTime(1100);
    expect(onEnd).not.toHaveBeenCalled();
    vi.advanceTimersByTime(200);
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("zwrócona funkcja zatrzymuje licznik", () => {
    vi.setSystemTime(target.getTime() - 10_000);
    const c = cells();
    const stop = runCountdown(c, target, () => new Date(), String, () => {});
    stop();
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(3000);
    expect(c.seconds.textContent).toBe("10");
  });
});
