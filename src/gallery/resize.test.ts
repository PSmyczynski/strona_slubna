import { describe, it, expect, afterEach, vi } from "vitest";
import { resizeToJpeg, targetSize, UnsupportedImageError } from "./resize";

describe("targetSize", () => {
  it("zmniejsza dłuższy bok do max", () => {
    expect(targetSize(4000, 3000)).toEqual({ w: 2000, h: 1500 });
    expect(targetSize(3000, 4000)).toEqual({ w: 1500, h: 2000 });
  });
  it("nie powiększa", () => {
    expect(targetSize(1200, 1600)).toEqual({ w: 1200, h: 1600 });
    expect(targetSize(2000, 2000)).toEqual({ w: 2000, h: 2000 });
  });
});

describe("resizeToJpeg", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
  const file = new File(["x"], "a.jpg", { type: "image/jpeg" });

  function stubCanvas() {
    const drawn: number[][] = [];
    const ctx = { fillRect() {}, fillStyle: "", drawImage: (_s: unknown, ...a: number[]) => void drawn.push(a) };
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(ctx as never);
    vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue("data:image/jpeg;base64,QUJD");
    return drawn;
  }

  it("createImageBitmap: skaluje i zwraca base64 bez prefiksu", async () => {
    const close = vi.fn();
    const cib = vi.fn(async () => ({ width: 4000, height: 3000, close }));
    vi.stubGlobal("createImageBitmap", cib);
    const drawn = stubCanvas();
    await expect(resizeToJpeg(file)).resolves.toBe("QUJD");
    expect(drawn[0]).toEqual([0, 0, 2000, 1500]);
    expect(close).toHaveBeenCalled();
    expect(cib).toHaveBeenCalledWith(file, { imageOrientation: "from-image" });
  });

  it("brak createImageBitmap -> fallback na <img>", async () => {
    vi.stubGlobal("createImageBitmap", undefined);
    URL.createObjectURL = () => "blob:x";
    URL.revokeObjectURL = () => {};
    class FakeImg {
      naturalWidth = 1000;
      naturalHeight = 500;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(_v: string) {
        queueMicrotask(() => this.onload?.());
      }
    }
    vi.stubGlobal("Image", FakeImg);
    const drawn = stubCanvas();
    await expect(resizeToJpeg(file)).resolves.toBe("QUJD");
    expect(drawn[0]).toEqual([0, 0, 1000, 500]);
  });

  it("nieczytelny plik (np. HEIC) -> UnsupportedImageError", async () => {
    vi.stubGlobal("createImageBitmap", async () => {
      throw new Error("nope");
    });
    URL.createObjectURL = () => "blob:x";
    URL.revokeObjectURL = () => {};
    class BadImg {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(_v: string) {
        queueMicrotask(() => this.onerror?.());
      }
    }
    vi.stubGlobal("Image", BadImg);
    await expect(resizeToJpeg(file)).rejects.toBeInstanceOf(UnsupportedImageError);
  });
});

describe("isHeicFile", () => {
  it("rozpoznaje HEIC/HEIF po typie albo rozszerzeniu (Android często podaje pusty typ)", async () => {
    const { isHeicFile } = await import("./resize");
    expect(isHeicFile(new File(["x"], "IMG_1.HEIC", { type: "" }))).toBe(true);
    expect(isHeicFile(new File(["x"], "zdjecie", { type: "image/heif" }))).toBe(true);
    expect(isHeicFile(new File(["x"], "a.heics", { type: "image/heic-sequence" }))).toBe(true);
    expect(isHeicFile(new File(["x"], "a.jpg", { type: "image/jpeg" }))).toBe(false);
    expect(isHeicFile(new File(["x"], "heic.png", { type: "image/png" }))).toBe(false);
  });
});
