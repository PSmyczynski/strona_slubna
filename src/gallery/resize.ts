/** Zmniejszanie zdjęć w przeglądarce (canvas → JPEG). Działa też w przeglądarkach wbudowanych (Safari 15+). */

export class UnsupportedImageError extends Error {
  constructor(message = "Nieobsługiwany format zdjęcia") {
    super(message);
    this.name = "UnsupportedImageError";
  }
}

/**
 * HEIC/HEIF (iPhone, Samsung z włączonym „HEIF”): Safari je otwiera, Chrome i Firefox zwykle nie. Rozpoznajemy po typie
 * albo rozszerzeniu — Android często podaje pusty `type`. Służy tylko do lepszego komunikatu, gdy dekodowanie zawiedzie.
 */
export function isHeicFile(file: File): boolean {
  return /^image\/hei[cf](-sequence)?$/i.test(file.type) || /\.hei[cf]s?$/i.test(file.name);
}

export function targetSize(w: number, h: number, max = 2000): { w: number; h: number } {
  const longest = Math.max(w, h);
  if (longest <= max) return { w, h };
  const k = max / longest;
  return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) };
}

interface Decoded {
  source: CanvasImageSource;
  width: number;
  height: number;
  release: () => void;
}

function decodeWithImg(file: File): Promise<Decoded> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      if (!img.naturalWidth || !img.naturalHeight) {
        URL.revokeObjectURL(url);
        reject(new UnsupportedImageError());
        return;
      }
      resolve({
        source: img,
        width: img.naturalWidth,
        height: img.naturalHeight,
        release: () => URL.revokeObjectURL(url),
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new UnsupportedImageError());
    };
    img.src = url;
  });
}

async function decode(file: File): Promise<Decoded> {
  if (typeof createImageBitmap === "function") {
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: "from-image" }); // EXIF; stare silniki ignorują opcję (wtedy działa fallback <img> przy błędzie)
      return { source: bmp, width: bmp.width, height: bmp.height, release: () => bmp.close?.() };
    } catch {
      /* np. starsza przeglądarka lub format, którego bitmapa nie czyta — próbujemy przez <img> */
    }
  }
  return decodeWithImg(file);
}

/** Zwraca JPEG jako base64 bez prefiksu `data:`. */
export async function resizeToJpeg(file: File, max = 2000, quality = 0.85): Promise<string> {
  const d = await decode(file);
  try {
    const { w, h } = targetSize(d.width, d.height, max);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new UnsupportedImageError();
    ctx.fillStyle = "#ffffff"; // PNG z przezroczystością → biały, nie czarny
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(d.source, 0, 0, w, h);
    const url = canvas.toDataURL("image/jpeg", quality);
    const prefix = "data:image/jpeg;base64,";
    if (!url.startsWith(prefix) || url.length === prefix.length) throw new UnsupportedImageError();
    return url.slice(prefix.length);
  } finally {
    d.release();
  }
}
