import type { Photo } from "../api/types";
import { isHeicFile, UnsupportedImageError } from "./resize";
import type { resizeToJpeg } from "./resize";

export interface UploadDeps {
  resize: typeof resizeToJpeg;
  upload: (b64: string) => Promise<Photo>;
  onProgress: (done: number, total: number) => void;
}

export interface UploadResult {
  ok: Photo[];
  /** Nazwy plików, których nie udało się dodać. */
  failed: string[];
  /** Podzbiór `failed`: pliki w nieobsługiwanym formacie (np. HEIC). */
  unsupported: string[];
  /** Podzbiór `unsupported`: HEIC/HEIF, których ta przeglądarka nie otworzyła (osobna podpowiedź dla gościa). */
  heic: string[];
}

/** Sekwencyjnie; błąd jednego pliku nie przerywa pozostałych. onProgress po każdym pliku. */
export async function uploadQueue(files: File[], deps: UploadDeps): Promise<UploadResult> {
  const result: UploadResult = { ok: [], failed: [], unsupported: [], heic: [] };
  const total = files.length;
  for (let i = 0; i < total; i++) {
    const file = files[i];
    try {
      const b64 = await deps.resize(file);
      result.ok.push(await deps.upload(b64));
    } catch (err) {
      result.failed.push(file.name);
      if (err instanceof UnsupportedImageError) {
        result.unsupported.push(file.name);
        if (isHeicFile(file)) result.heic.push(file.name);
      }
    }
    deps.onProgress(i + 1, total);
  }
  return result;
}
