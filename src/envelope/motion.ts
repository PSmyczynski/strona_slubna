/**
 * Ruch: ustawienie systemu (`prefers-reduced-motion`) albo — tylko w trybie deweloperskim — parametry podglądu
 * `?motion=full|reduce` i `?freeze=<ms>` (zatrzymana klatka animacji do zrzutów ekranu i testu nachodzenia).
 * W produkcji parametry są ignorowane, więc gość z ograniczonym ruchem zawsze dostaje samo przenikanie.
 */
export interface MotionSettings {
  reducedMotion: boolean;
  freezeAt: number | null;
}

export function motionSettings(search: string, systemReduce: boolean, dev: boolean): MotionSettings {
  if (!dev) return { reducedMotion: systemReduce, freezeAt: null };
  const q = new URLSearchParams(search);
  const motion = q.get("motion");
  const freeze = q.get("freeze");
  return {
    reducedMotion: motion === "full" ? false : motion === "reduce" ? true : systemReduce,
    freezeAt: freeze !== null && /^\d+$/.test(freeze) ? Number(freeze) : null,
  };
}
