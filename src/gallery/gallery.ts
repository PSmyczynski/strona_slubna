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
/** { id zdjęcia: token usunięcia } — zdjęcia wysłane z tej przeglądarki (tylko je gość może usunąć). */
const MINE_KEY = "np-my-photos";
/** Ile miniatur dokłada jedno „Pokaż więcej” (przy setkach zdjęć siatka nie rośnie od razu do końca). */
const PAGE = 48;
/** Ile ostatnio dodanych zdjęć widać od razu (lista z API jest od najnowszego). */
const FIRST = 4;
/** Przesunięcie palcem (px), od którego przełączamy zdjęcie. */
const SWIPE_PX = 50;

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

function readMine(): Record<string, string> {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(MINE_KEY) ?? "{}");
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function writeMine(m: Record<string, string>): void {
  try {
    localStorage.setItem(MINE_KEY, JSON.stringify(m));
  } catch {
    /* bez storage zdjęcia nie da się potem usunąć z tej przeglądarki — wysyłka i tak działa */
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

function button(cls: string, text: string, label?: string): HTMLButtonElement {
  const b = h("button", cls, text);
  b.type = "button";
  if (label) b.setAttribute("aria-label", label);
  return b;
}

/** Ostrzeżenie przeglądarki przy zamykaniu strony w trakcie wysyłki (treść ustala przeglądarka). */
function warnBeforeLeave(e: BeforeUnloadEvent): void {
  e.preventDefault();
  e.returnValue = "";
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
  const retry = button("gallery__retry", t.retry);
  retry.hidden = true;
  const grid = h("ul", "gallery__grid");
  const more = button("gallery__more", "");
  more.hidden = true;

  // --- powiększenie ---
  const box = h("div", "gallery__lightbox");
  box.hidden = true;
  box.setAttribute("role", "dialog");
  box.setAttribute("aria-modal", "true");
  box.setAttribute("aria-label", t.lightboxLabel);
  const close = button("gallery__close", "×", t.close);
  const prev = button("gallery__prev gallery__arrow", "‹", t.prev);
  const next = button("gallery__next gallery__arrow", "›", t.next);
  const full = h("img", "gallery__full");
  full.alt = "";
  full.referrerPolicy = "no-referrer";
  full.draggable = false;
  const caption = h("p", "gallery__caption");
  const count = h("span", "gallery__count");
  const dl = h("a", "gallery__dl", t.download);
  dl.target = "_blank";
  dl.rel = "noopener";
  dl.setAttribute("download", "");
  const del = button("gallery__del", t.delete);
  del.hidden = true;
  const boxStatus = h("p", "gallery__box-status");
  boxStatus.setAttribute("role", "status");
  boxStatus.setAttribute("aria-live", "polite");
  const bar = h("div", "gallery__bar");
  const meta = h("div", "gallery__meta");
  meta.append(caption, count);
  const tools = h("div", "gallery__tools");
  tools.append(dl, del);
  bar.append(meta, tools, boxStatus);
  box.append(close, prev, full, next, bar);

  root.append(head, actions, info, retry, grid, more, box);
  el.append(root);

  /** Wszystkie zdjęcia (od najnowszych); w siatce jest pierwsze `shown`. */
  let photos: Photo[] = [];
  let shown = 0;
  let current = -1;
  let opener: HTMLElement | null = null;

  function itemFor(p: Photo): HTMLLIElement {
    const li = h("li", "gallery__cell");
    li.dataset.id = p.id;
    const btn = h("button", "gallery__item");
    btn.type = "button";
    const img = h("img");
    img.setAttribute("loading", "lazy");
    img.decoding = "async";
    img.alt = t.photoAlt(p.author);
    img.referrerPolicy = "no-referrer";
    img.src = p.thumbUrl;
    btn.append(img);
    btn.addEventListener("click", () => openBox(photos.indexOf(p), btn));
    li.append(btn);
    return li;
  }

  function updateMore(): void {
    const left = photos.length - shown;
    more.hidden = left <= 0;
    if (left > 0) more.textContent = t.more(left);
  }

  function refreshInfo(): void {
    const empty = photos.length === 0;
    info.hidden = !empty;
    if (empty) info.textContent = t.empty;
    updateMore();
  }

  function renderMore(): void {
    const end = Math.min(photos.length, shown + (shown === 0 ? FIRST : PAGE));
    for (; shown < end; shown++) grid.append(itemFor(photos[shown]));
    updateMore();
  }
  more.addEventListener("click", () => {
    const firstNew = shown;
    renderMore();
    grid.children[firstNew]?.querySelector<HTMLElement>("button")?.focus();
  });

  // --- powiększenie: przełączanie, klawiatura, przesuwanie palcem ---

  function resetDelete(): void {
    del.dataset.confirm = "";
    del.disabled = false;
    del.textContent = t.delete;
  }

  function show(i: number): void {
    if (i < 0 || i >= photos.length) return;
    current = i;
    const p = photos[i];
    full.src = p.fullUrl;
    full.alt = t.photoAlt(p.author);
    caption.textContent = p.author ? t.fromAuthor(p.author) : "";
    count.textContent = t.counter(i + 1, photos.length);
    prev.disabled = i === 0;
    next.disabled = i === photos.length - 1;
    dl.href = p.downloadUrl;
    del.hidden = !readMine()[p.id];
    resetDelete();
    boxStatus.textContent = "";
    if ((document.activeElement as HTMLButtonElement | null)?.disabled) close.focus();
    const after = photos[i + 1];
    if (after) new Image().src = after.fullUrl; // następne zdjęcie gotowe, zanim gość przesunie
  }

  function focusables(): HTMLElement[] {
    return [close, prev, next, dl, del].filter((b) => !b.hidden && !(b as HTMLButtonElement).disabled);
  }

  function onKey(e: KeyboardEvent): void {
    if (e.key === "Escape") {
      closeBox();
    } else if (e.key === "ArrowLeft") {
      show(current - 1);
    } else if (e.key === "ArrowRight") {
      show(current + 1);
    } else if (e.key === "Tab") {
      const list = focusables();
      const first = list[0];
      const last = list[list.length - 1];
      const active = document.activeElement as HTMLElement | null;
      if (!active || !list.includes(active)) {
        e.preventDefault();
        first.focus();
      } else if (e.shiftKey && active === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    }
  }

  function openBox(i: number, from: HTMLElement): void {
    if (i < 0) return;
    opener = from;
    box.hidden = false;
    show(i);
    document.documentElement.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    close.focus();
  }

  function closeBox(): void {
    if (box.hidden) return;
    box.hidden = true;
    full.removeAttribute("src");
    current = -1;
    document.documentElement.style.overflow = "";
    document.removeEventListener("keydown", onKey);
    if (opener?.isConnected) opener.focus();
    else (grid.querySelector<HTMLElement>(".gallery__item") ?? fileInput).focus();
    opener = null;
  }

  close.addEventListener("click", closeBox);
  prev.addEventListener("click", () => show(current - 1));
  next.addEventListener("click", () => show(current + 1));
  box.addEventListener("click", (e) => {
    if (e.target === box) closeBox();
  });

  let touch: { x: number; y: number } | null = null;
  box.addEventListener("pointerdown", (e) => {
    touch = { x: e.clientX, y: e.clientY };
  });
  box.addEventListener("pointerup", (e) => {
    if (!touch) return;
    const dx = e.clientX - touch.x;
    const dy = e.clientY - touch.y;
    touch = null;
    if (Math.abs(dx) >= SWIPE_PX && Math.abs(dx) > Math.abs(dy) * 1.5) show(current + (dx < 0 ? 1 : -1));
  });
  box.addEventListener("pointercancel", () => {
    touch = null;
  });

  // --- usuwanie własnego zdjęcia (dwa kliknięcia: „Usuń…”, potem „Na pewno?”) ---

  function removePhoto(p: Photo): void {
    const i = photos.indexOf(p);
    if (i < 0) return;
    photos.splice(i, 1);
    const li = Array.from(grid.children).find((c) => (c as HTMLElement).dataset.id === p.id);
    if (li) {
      li.remove();
      shown--;
    }
    refreshInfo();
  }

  del.addEventListener("click", async () => {
    const p = photos[current];
    const token = p && readMine()[p.id];
    if (!p || !token) return;
    if (del.dataset.confirm !== "1") {
      del.dataset.confirm = "1";
      del.textContent = t.deleteConfirm;
      return;
    }
    del.disabled = true;
    del.textContent = t.deleting;
    try {
      await opts.api.deletePhoto(opts.code, p.id, token);
    } catch {
      resetDelete();
      boxStatus.textContent = t.deleteFailed;
      return;
    }
    const mine = readMine();
    delete mine[p.id];
    writeMine(mine);
    removePhoto(p);
    closeBox();
    status.textContent = t.deleted;
  });

  // --- lista ---

  async function load(): Promise<void> {
    retry.hidden = true;
    info.hidden = false;
    info.textContent = t.loading;
    try {
      photos = await opts.api.listPhotos(opts.code);
      grid.textContent = "";
      shown = 0;
      renderMore();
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
    window.addEventListener("beforeunload", warnBeforeLeave);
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
      const mine = readMine();
      for (const p of res.ok) {
        if (p.deleteToken) mine[p.id] = p.deleteToken;
        photos.unshift(p);
        grid.prepend(itemFor(p));
        shown++;
      }
      writeMine(mine);
      refreshInfo();
      status.textContent = res.ok.length > 0 ? t.uploaded(res.ok.length) : "";
      if (res.failed.length > 0) {
        const hint = res.heic.length > 0 ? t.heic : res.unsupported.length > 0 ? t.unsupported : "";
        problem.textContent = t.failed(res.failed) + (hint ? ". " + hint : "");
      }
    } finally {
      busy = false;
      fileInput.disabled = false;
      add.classList.remove("is-busy");
      window.removeEventListener("beforeunload", warnBeforeLeave);
    }
  }

  void load();
}
