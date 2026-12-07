import type { Api, Photo } from "../api/types";
import { galleryCopy as t } from "./copy";
import { resizeToJpeg } from "./resize";
import { uploadQueue } from "./upload";

export interface GalleryOptions {
  code: string;
  mode: "personal" | "event";
  api: Api;
  authorName: string | null;
}

const AUTHOR_KEY = "np-photo-author";

function readSavedAuthor(): string {
  try {
    return localStorage.getItem(AUTHOR_KEY) ?? "";
  } catch {
    return "";
  }
}

function saveAuthor(v: string): void {
  try {
    localStorage.setItem(AUTHOR_KEY, v);
  } catch {
    /* tryb prywatny / wyłączony storage — podpis po prostu nie zostanie zapamiętany */
  }
}

function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  cls?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

export function mountGallery(el: HTMLElement, opts: GalleryOptions): void {
  el.textContent = "";
  const root = h("div", "gallery");

  const head = h("header", "gallery__head");
  head.append(h("p", "gallery__kicker", t.kicker), h("h2", "gallery__title", t.title), h("p", "gallery__lead", t.lead));

  // --- dodawanie ---
  const actions = h("div", "gallery__actions");
  let authorInput: HTMLInputElement | null = null;
  if (opts.mode === "event") {
    const label = h("label", "gallery__author");
    label.append(h("span", "gallery__author-label", t.authorLabel));
    authorInput = h("input");
    authorInput.type = "text";
    authorInput.maxLength = 40;
    authorInput.autocomplete = "name";
    authorInput.placeholder = t.authorPlaceholder;
    authorInput.value = readSavedAuthor();
    authorInput.addEventListener("input", () => saveAuthor(authorInput!.value));
    label.append(authorInput);
    actions.append(label);
  }
  const add = h("label", "gallery__add");
  const addText = h("span", undefined, t.addButton);
  const fileInput = h("input", "gallery__file");
  fileInput.type = "file";
  fileInput.accept = "image/*";
  fileInput.multiple = true;
  add.append(addText, fileInput);
  const status = h("p", "gallery__status");
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  const problem = h("p", "gallery__problem");
  problem.setAttribute("role", "alert");
  actions.append(add, status, problem);

  // --- siatka ---
  const info = h("p", "gallery__info", t.loading);
  const retry = h("button", "gallery__retry", t.retry);
  retry.type = "button";
  retry.hidden = true;
  const grid = h("ul", "gallery__grid");

  // --- powiększenie ---
  const box = h("div", "gallery__lightbox");
  box.hidden = true;
  box.setAttribute("role", "dialog");
  box.setAttribute("aria-modal", "true");
  box.setAttribute("aria-label", t.lightboxLabel);
  const full = h("img", "gallery__full");
  full.alt = "";
  const caption = h("p", "gallery__caption");
  const close = h("button", "gallery__close");
  close.type = "button";
  close.setAttribute("aria-label", t.close);
  close.textContent = "×";
  box.append(close, full, caption);

  root.append(head, actions, info, retry, grid, box);
  el.append(root);

  let opener: HTMLElement | null = null;

  function onKey(e: KeyboardEvent): void {
    if (e.key === "Escape") {
      closeBox();
    } else if (e.key === "Tab") {
      e.preventDefault(); // jedyny element interaktywny w oknie to „Zamknij”
      close.focus();
    }
  }

  function openBox(p: Photo, from: HTMLElement): void {
    opener = from;
    full.src = p.fullUrl;
    full.alt = t.photoAlt(p.author);
    caption.textContent = p.author ? t.fromAuthor(p.author) : "";
    box.hidden = false;
    document.documentElement.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    close.focus();
  }

  function closeBox(): void {
    if (box.hidden) return;
    box.hidden = true;
    full.removeAttribute("src");
    document.documentElement.style.overflow = "";
    document.removeEventListener("keydown", onKey);
    opener?.focus();
    opener = null;
  }

  close.addEventListener("click", closeBox);
  box.addEventListener("click", (e) => {
    if (e.target === box) closeBox();
  });

  function itemFor(p: Photo): HTMLLIElement {
    const li = h("li", "gallery__cell");
    const btn = h("button", "gallery__item");
    btn.type = "button";
    const img = h("img");
    img.setAttribute("loading", "lazy");
    img.decoding = "async";
    img.alt = t.photoAlt(p.author);
    img.referrerPolicy = "no-referrer";
    img.src = p.thumbUrl;
    btn.append(img);
    btn.addEventListener("click", () => openBox(p, btn));
    li.append(btn);
    return li;
  }

  function refreshInfo(): void {
    const empty = grid.children.length === 0;
    info.hidden = !empty;
    if (empty) info.textContent = t.empty;
  }

  async function load(): Promise<void> {
    retry.hidden = true;
    info.hidden = false;
    info.textContent = t.loading;
    try {
      const photos = await opts.api.listPhotos(opts.code);
      grid.textContent = "";
      for (const p of photos) grid.append(itemFor(p));
      refreshInfo();
    } catch {
      info.textContent = t.loadError;
      retry.hidden = false;
    }
  }
  retry.addEventListener("click", () => void load());

  // --- wysyłka ---
  let busy = false;
  fileInput.addEventListener("change", () => {
    const files = Array.from(fileInput.files ?? []);
    fileInput.value = ""; // pozwala wybrać te same pliki ponownie
    if (busy || files.length === 0) return;
    void send(files);
  });

  async function send(files: File[]): Promise<void> {
    busy = true;
    fileInput.disabled = true;
    add.classList.add("is-busy");
    problem.textContent = "";
    status.textContent = t.uploading(1, files.length);
    const author = opts.mode === "event" ? (authorInput?.value.trim() ?? "") : (opts.authorName ?? "");
    try {
      const res = await uploadQueue(files, {
        resize: resizeToJpeg,
        upload: (base64) => opts.api.uploadPhoto(opts.code, { base64, mime: "image/jpeg", author }),
        onProgress: (done, total) => {
          if (done < total) status.textContent = t.uploading(done + 1, total);
        },
      });
      for (const p of res.ok) grid.prepend(itemFor(p));
      refreshInfo();
      status.textContent = res.ok.length > 0 ? t.uploaded(res.ok.length) : "";
      if (res.failed.length > 0) {
        problem.textContent =
          t.failed(res.failed) + (res.unsupported.length > 0 ? ". " + t.unsupported : "");
      }
    } finally {
      busy = false;
      fileInput.disabled = false;
      add.classList.remove("is-busy");
    }
  }

  void load();
}
