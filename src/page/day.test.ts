import { describe, it, expect, beforeEach, vi } from "vitest";
import { matchGuests, mountSeat, mountSongs, mountJam } from "./day";
import { renderHall } from "./hall-view";
import { hallImageUrl } from "./hall";
import { dayCopy } from "./day-copy";
import { ApiError, type Api, type DayInfo, type Hall, type Seat } from "../api/types";

const flush = () => new Promise((r) => setTimeout(r, 0));

const hall: Hall = {
  imageId: null,
  aspect: 1.6,
  tables: [
    { id: "t5", label: "5", shape: "round", x: 0.3, y: 0.4, size: 0.14, rotated: false, seats: 8 },
    { id: "tp", label: "Para Młoda", shape: "rect", x: 0.6, y: 0.7, size: 0.3, rotated: false, seats: 10 },
  ],
};
const seat = (name: string, table: string, n: number, tableLabel = table === "t5" ? "5" : "Para Młoda"): Seat =>
  ({ name, table, tableLabel, seat: n });
const day = (o: Partial<DayInfo> = {}): DayInfo => ({ hall, mine: [], directory: null, jamUrl: null, ...o });

function makeApi(d: DayInfo | Error = day()): Api {
  return {
    getDay: vi.fn(async () => { if (d instanceof Error) throw d; return d; }),
    requestSong: vi.fn(async () => {}),
  } as unknown as Api;
}

describe("matchGuests", () => {
  const dir = [seat("Łukasz Nowak", "t5", 0), seat("Anna Kowalska", "t5", 1), seat("Zofia Żółcińska", "tp", 2)];
  it("bez polskich znaków i wielkości liter", () => {
    expect(matchGuests(dir, "lukasz").map((s) => s.name)).toEqual(["Łukasz Nowak"]);
    expect(matchGuests(dir, "KOWAL").map((s) => s.name)).toEqual(["Anna Kowalska"]);
    expect(matchGuests(dir, "  zolc ").map((s) => s.name)).toEqual(["Zofia Żółcińska"]);
  });
  it("od 2 znaków, najwyżej 8 wyników", () => {
    expect(matchGuests(dir, "a")).toEqual([]);
    const many = Array.from({ length: 12 }, (_, i) => seat(`Anna ${i}`, "t5", i));
    expect(matchGuests(many, "an")).toHaveLength(8);
  });
});

describe("renderHall", () => {
  beforeEach(() => { document.body.innerHTML = ""; });

  it("viewBox wg proporcji, stoły, krzesła z numerami, wyróżnienie", () => {
    const svg = renderHall(hall, [{ table: "t5", seat: 2 }]);
    expect(svg.getAttribute("viewBox")).toBe("0 0 1000 625");
    expect(svg.querySelectorAll("circle.hall__table")).toHaveLength(1);
    expect(svg.querySelectorAll("rect.hall__table")).toHaveLength(1);
    expect(svg.querySelectorAll(".hall__chair")).toHaveLength(18);
    const on = svg.querySelectorAll(".hall__chair--on");
    expect(on).toHaveLength(1);
    expect(on[0].textContent).toBe("3");
    expect(svg.querySelector("img")).toBeNull();
  });

  it("prostokątny: głębokość = size·TABLE_DEPTH, obrót zamienia osie", () => {
    const t = { ...hall.tables[1], rotated: true };
    const r = renderHall({ ...hall, tables: [t] }, []).querySelector("rect.hall__table")!;
    expect(Number(r.getAttribute("width"))).toBeCloseTo(105);
    expect(Number(r.getAttribute("height"))).toBeCloseTo(300);
  });

  it("rzut z Dysku pod stołami", () => {
    const svg = renderHall({ ...hall, imageId: "abc" }, []);
    expect(svg.querySelector("img")!.getAttribute("src")).toBe(hallImageUrl("abc"));
  });

  it("dotknięcie otwiera plan na pełnym ekranie", () => {
    const svg = renderHall(hall, []);
    document.body.append(svg);
    svg.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    const dlg = document.querySelector("dialog.hall-full")!;
    expect(dlg.hasAttribute("open")).toBe(true);
    expect(dlg.querySelector("svg")).not.toBeNull();
    dlg.querySelector<HTMLButtonElement>("button")!.click();
    expect(document.querySelector("dialog.hall-full")).toBeNull();
  });

  it("znaczniki: domyślne napisy dla pustych, własny napis zostaje", () => {
    const svg = renderHall({ ...hall, markers: [
      { id: "m1", kind: "main", label: "", x: 0.5, y: 1 },
      { id: "m2", kind: "bar", label: "", x: 0.9, y: 0.2 },
      { id: "m3", kind: "other", label: "Fotobudka", x: 0.1, y: 0.1 },
    ] }, []);
    const labels = [...svg.querySelectorAll(".hall-marker__label")].map((x) => x.textContent);
    expect(labels).toEqual(["Wejście główne", "Bar", "Fotobudka"]);
    expect(svg.querySelector(".hall-marker--main")!.getAttribute("transform")).toBe("translate(500 625)");
    expect(renderHall(hall, []).querySelector(".hall-marker")).toBeNull(); // plan bez pola markers
  });

  it("pełny ekran: przyciski + / − zmieniają viewBox powiększonej kopii", () => {
    const svg = renderHall(hall, []);
    document.body.append(svg);
    svg.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    const dlg = document.querySelector("dialog.hall-full")!;
    const big = dlg.querySelector("svg")!;
    const zoomBtn = (label: string) => dlg.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!;
    zoomBtn(dayCopy.hall.zoomIn).click();
    expect(big.getAttribute("viewBox")).not.toBe("0 0 1000 625");
    zoomBtn(dayCopy.hall.zoomOut).click();
    zoomBtn(dayCopy.hall.zoomOut).click();
    expect(big.getAttribute("viewBox")).toBe("0 0 1000 625");
    expect(svg.getAttribute("viewBox")).toBe("0 0 1000 625"); // mały plan zostaje statyczny
  });
});

describe("mountSeat", () => {
  let el: HTMLElement;
  beforeEach(() => { document.body.innerHTML = ""; el = document.createElement("div"); document.body.append(el); });

  it("personal: stół i krzesło każdej osoby + plan z wyróżnionymi krzesłami", async () => {
    mountSeat(el, { api: makeApi(day({ mine: [seat("Anna", "t5", 2), seat("Marek", "t5", 3)] })), code: "K", mode: "personal" });
    await flush();
    expect(el.textContent).toContain("Anna");
    expect(el.textContent).toContain("Stół 5 · krzesło 3");
    expect(el.textContent).toContain("Stół 5 · krzesło 4");
    expect(el.querySelectorAll("svg .hall__chair--on")).toHaveLength(2);
  });

  it("stół z nazwą zamiast numeru", async () => {
    mountSeat(el, { api: makeApi(day({ mine: [seat("Ewa", "tp", 0)] })), code: "K", mode: "personal" });
    await flush();
    expect(el.textContent).toContain("Para Młoda · krzesło 1");
  });

  it("personal bez przypisania → „Miejsca podamy na sali”", async () => {
    mountSeat(el, { api: makeApi(day()), code: "K", mode: "personal" });
    await flush();
    expect(el.textContent).toContain("Miejsca podamy na sali");
    expect(el.querySelector("svg")).toBeNull();
  });

  it("błąd getDay → komunikat i „Spróbuj ponownie”", async () => {
    const api = makeApi(new ApiError("network"));
    mountSeat(el, { api, code: "K", mode: "personal" });
    await flush();
    expect(el.textContent).toContain(dayCopy.seat.loadError);
    vi.mocked(api.getDay).mockResolvedValueOnce(day({ mine: [seat("Anna", "t5", 0)] }));
    const retry = [...el.querySelectorAll("button")].find((b) => b.textContent === "Spróbuj ponownie")!;
    retry.click();
    await flush();
    expect(api.getDay).toHaveBeenCalledTimes(2);
    expect(el.textContent).toContain("Stół 5 · krzesło 1");
  });

  it("event: wyszukiwarka → wybór pokazuje miejsce i plan z jednym krzesłem", async () => {
    const dir = [seat("Łukasz Kowalski", "tp", 2), seat("Anna Kowalska", "t5", 1)];
    mountSeat(el, { api: makeApi(day({ directory: dir })), code: "WESELE", mode: "event" });
    await flush();
    const input = el.querySelector<HTMLInputElement>("input[type=search]")!;
    input.value = "k";
    input.dispatchEvent(new Event("input"));
    expect(el.querySelectorAll(".day__hit")).toHaveLength(0);
    input.value = "lukasz";
    input.dispatchEvent(new Event("input"));
    const hits = el.querySelectorAll<HTMLButtonElement>(".day__hit");
    expect(hits).toHaveLength(1);
    hits[0].click();
    expect(el.textContent).toContain("Para Młoda · krzesło 3");
    expect(el.querySelectorAll("svg .hall__chair--on")).toHaveLength(1);
  });

  it("event: brak wyników → podpowiedź", async () => {
    mountSeat(el, { api: makeApi(day({ directory: [seat("Anna", "t5", 0)] })), code: "W", mode: "event" });
    await flush();
    const input = el.querySelector<HTMLInputElement>("input[type=search]")!;
    input.value = "zz";
    input.dispatchEvent(new Event("input"));
    expect(el.textContent).toContain(dayCopy.seat.noHits);
  });
});

describe("mountSongs", () => {
  let el: HTMLElement;
  beforeEach(() => { document.body.innerHTML = ""; el = document.createElement("div"); document.body.append(el); });
  const fields = () => el.querySelectorAll<HTMLInputElement>("input");
  const submit = () => el.querySelector("form")!.dispatchEvent(new Event("submit", { cancelable: true }));

  it("pusty utwór → błąd bez wywołania API", async () => {
    const api = makeApi();
    mountSongs(el, { api, code: "K", defaultFrom: "Anna" });
    expect(fields()[1].value).toBe("Anna");
    submit();
    await flush();
    expect(api.requestSong).not.toHaveBeenCalled();
    expect(el.textContent).toContain(dayCopy.songs.empty);
  });

  it("sukces → „Przekazane DJ-owi” i czyste pole", async () => {
    const api = makeApi();
    mountSongs(el, { api, code: "K", defaultFrom: "Anna" });
    fields()[0].value = " Dancing Queen — ABBA ";
    submit();
    await flush();
    expect(api.requestSong).toHaveBeenCalledWith("K", { song: "Dancing Queen — ABBA", from: "Anna" });
    expect(el.textContent).toContain("Przekazane DJ-owi");
    expect(fields()[0].value).toBe("");
  });

  it("błąd wysyłki → komunikat, tekst zostaje", async () => {
    const api = makeApi();
    vi.mocked(api.requestSong).mockRejectedValueOnce(new ApiError("network"));
    mountSongs(el, { api, code: "K", defaultFrom: "" });
    fields()[0].value = "Sto lat";
    submit();
    await flush();
    expect(el.textContent).toContain(dayCopy.songs.failed);
    expect(fields()[0].value).toBe("Sto lat");
  });
});

describe("mountJam", () => {
  let el: HTMLElement;
  beforeEach(() => { document.body.innerHTML = ""; el = document.createElement("div"); document.body.append(el); });

  it("bez linku → „pojawi się tutaj”", async () => {
    mountJam(el, { api: makeApi(day()), code: "K" });
    await flush();
    expect(el.textContent).toContain("pojawi się tutaj");
    expect(el.querySelector("a")).toBeNull();
  });

  it("z linkiem → przycisk w nowej karcie", async () => {
    const url = "https://open.spotify.com/socialsession/x";
    mountJam(el, { api: makeApi(day({ jamUrl: url })), code: "K" });
    await flush();
    const a = el.querySelector("a")!;
    expect(a.href).toBe(url);
    expect(a.target).toBe("_blank");
    expect(a.rel).toBe("noopener");
  });

  it("link spoza https nie jest wstawiany", async () => {
    mountJam(el, { api: makeApi(day({ jamUrl: "javascript:alert(1)" })), code: "K" });
    await flush();
    expect(el.querySelector("a")).toBeNull();
  });

  it("błąd getDay → komunikat i ponowienie", async () => {
    mountJam(el, { api: makeApi(new ApiError("network")), code: "K" });
    await flush();
    expect(el.textContent).toContain(dayCopy.jam.loadError);
    expect([...el.querySelectorAll("button")].some((b) => b.textContent === "Spróbuj ponownie")).toBe(true);
  });
});
