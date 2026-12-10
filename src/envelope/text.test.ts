import { describe, expect, it } from "vitest";
import { PUBLIC_GREETING, bindOrphans, envelopeDate, firstName, splitGreeting } from "./text";

describe("splitGreeting", () => {
  it("pierwsze słowo powitania → linia odręczna, reszta → wersaliki", () => {
    expect(splitGreeting("Kochani Anna i Tomek")).toEqual({ script: "Kochani", caps: "Anna i Tomek" });
    expect(splitGreeting("Kochana Babciu")).toEqual({ script: "Kochana", caps: "Babciu" });
    expect(splitGreeting("Drogi Panie Janie")).toEqual({ script: "Drogi", caps: "Panie Janie" });
  });

  it.each(["Kochani", "Kochana", "Kochany", "Drodzy", "Droga", "Drogi", "Szanowni", "Szanowna", "Szanowny"])(
    "rozpoznaje „%s”",
    (word) => {
      expect(splitGreeting(`${word} Państwo Nowak`)).toEqual({ script: word, caps: "Państwo Nowak" });
    },
  );

  it("bez względu na wielkość liter (linia odręczna zawsze z wielkiej litery)", () => {
    expect(splitGreeting("KOCHANI ANNA I TOMEK")).toEqual({ script: "Kochani", caps: "ANNA I TOMEK" });
    expect(splitGreeting("drodzy goście")).toEqual({ script: "Drodzy", caps: "goście" });
  });

  it("bez znanego pierwszego słowa: linia odręczna pusta, całość w wersalikach", () => {
    expect(splitGreeting("Rodzina Kowalskich")).toEqual({ script: "", caps: "Rodzina Kowalskich" });
    expect(splitGreeting("Kochanie moje")).toEqual({ script: "", caps: "Kochanie moje" });
  });

  it("przycina spacje, zwija wielokrotne spacje i zdejmuje przecinek", () => {
    expect(splitGreeting("  Kochani   Anna i  Tomek, ")).toEqual({ script: "Kochani", caps: "Anna i Tomek" });
    expect(splitGreeting("Kochani, Anna i Tomek")).toEqual({ script: "Kochani", caps: "Anna i Tomek" });
  });

  it("samo słowo powitania albo pusty tekst", () => {
    expect(splitGreeting("Kochani")).toEqual({ script: "Kochani", caps: "" });
    expect(splitGreeting("   ")).toEqual({ script: "", caps: "" });
  });

  it("powitanie ogólne", () => {
    expect(PUBLIC_GREETING).toEqual({ script: "Zapraszamy", caps: "NA NASZ ŚLUB" });
  });
});

describe("envelopeDate", () => {
  it("ISO → DD · MM · RRRR", () => {
    expect(envelopeDate("2028-08-18")).toBe("18 · 08 · 2028");
  });
});

describe("firstName", () => {
  it("pierwsze słowo imienia i nazwiska", () => {
    expect(firstName("Natalia Paluch")).toBe("Natalia");
    expect(firstName("  Piotr  ")).toBe("Piotr");
  });
});

describe("bindOrphans", () => {
  it("jednoliterowe spójniki i przyimki nie zostają na końcu wiersza (twarda spacja)", () => {
    expect(bindOrphans("Ciocia Basia i Wujek Zbyszek")).toBe("Ciocia Basia i\u00A0Wujek Zbyszek");
    expect(bindOrphans("Anna i Tomek")).toBe("Anna i\u00A0Tomek");
    expect(bindOrphans("Ewa a i Jan")).toBe("Ewa a\u00A0i\u00A0Jan");
    expect(bindOrphans("W domu z Wami")).toBe("W\u00A0domu z\u00A0Wami");
  });

  it("nie rusza dłuższych słów ani pojedynczych liter na końcu", () => {
    expect(bindOrphans("Na nasz ślub")).toBe("Na nasz ślub");
    expect(bindOrphans("Anna i")).toBe("Anna i");
  });
});
