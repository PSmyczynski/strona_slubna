import { describe, it, expect, vi } from "vitest";
import { uploadQueue } from "./upload";
import { UnsupportedImageError } from "./resize";
import type { Photo } from "../api/types";

const f = (n: string) => new File(["x"], n, { type: "image/jpeg" });
const photo = (id: string): Photo => ({ id, thumbUrl: "t", fullUrl: "f", downloadUrl: "d", author: "", createdAt: "" });

describe("uploadQueue", () => {
  it("błąd jednego pliku nie przerywa reszty; postęp 3 razy", async () => {
    const onProgress = vi.fn();
    let n = 0;
    const r = await uploadQueue([f("a.jpg"), f("b.heic"), f("c.jpg")], {
      resize: async (file) => {
        if (file.name === "b.heic") throw new UnsupportedImageError();
        return file.name;
      },
      upload: async (b64) => photo(b64 + ++n),
      onProgress,
    });
    expect(r.ok).toHaveLength(2);
    expect(r.failed).toEqual(["b.heic"]);
    expect(r.unsupported).toEqual(["b.heic"]);
    expect(onProgress).toHaveBeenCalledTimes(3);
    expect(onProgress.mock.calls).toEqual([[1, 3], [2, 3], [3, 3]]);
  });

  it("błąd wysyłki trafia do failed (nie do unsupported), kolejność sekwencyjna", async () => {
    const order: string[] = [];
    const r = await uploadQueue([f("a.jpg"), f("b.jpg")], {
      resize: async (file) => file.name,
      upload: async (b64) => {
        order.push(b64);
        if (b64 === "a.jpg") throw new Error("network");
        return photo(b64);
      },
      onProgress: () => {},
    });
    expect(order).toEqual(["a.jpg", "b.jpg"]);
    expect(r.failed).toEqual(["a.jpg"]);
    expect(r.unsupported).toEqual([]);
    expect(r.ok.map((p) => p.id)).toEqual(["b.jpg"]);
  });
});

describe("uploadQueue — HEIC", () => {
  it("HEIC, którego przeglądarka nie otworzy, trafia też do listy heic (osobny komunikat)", async () => {
    const r = await uploadQueue([f("a.jpg"), new File(["x"], "IMG_2.HEIC", { type: "" }), f("zly.jpg")], {
      resize: async (file) => {
        if (file.name !== "a.jpg") throw new UnsupportedImageError();
        return file.name;
      },
      upload: async (b64) => photo(b64),
      onProgress: () => {},
    });
    expect(r.unsupported).toEqual(["IMG_2.HEIC", "zly.jpg"]);
    expect(r.heic).toEqual(["IMG_2.HEIC"]);
  });
});
