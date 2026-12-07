import QRCode from "qrcode";
import { zipSync, strToU8 } from "fflate";
import { slug } from "./slug";

export { slug };

const INK = "#4a0e17"; // = --color-ink
const OPTS = { margin: 2, color: { dark: INK, light: "#ffffff" } } as const;

export const qrFileName = (code: string, envelopeName: string): string => `${code}_${slug(envelopeName)}.svg`;

export function qrSvg(text: string): Promise<string> {
  return QRCode.toString(text, { ...OPTS, type: "svg" });
}

export async function qrPng(text: string): Promise<Blob> {
  const url = await QRCode.toDataURL(text, { ...OPTS, width: 1024 });
  const bin = atob(url.slice(url.indexOf(",") + 1));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: "image/png" });
}

export function qrZip(items: { name: string; svg: string }[]): Blob {
  const files: Record<string, Uint8Array> = {};
  for (const it of items) files[it.name] = strToU8(it.svg);
  const zipped = zipSync(files);
  return new Blob([zipped.buffer.slice(zipped.byteOffset, zipped.byteOffset + zipped.byteLength) as ArrayBuffer], { type: "application/zip" });
}
