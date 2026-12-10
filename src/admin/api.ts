import { createCall } from "../api/transport";
import { normalizeTransportDoc } from "../lib/courses";
import { AdminError } from "./types";
import type { AdminApi, AdminErrorKind, AdminInvitation, AdminInvitationInput, AdminSettings, HallDoc, HistoryEntry, PlannerDoc, TransportDoc } from "./types";

export { AdminError };
export type { AdminApi, AdminErrorKind, AdminInvitation, AdminInvitationInput, AdminSettings, HallDoc, HistoryEntry, PlannerDoc };

function errorKind(error: string): AdminErrorKind {
  if (error === "unauthorized" || error === "rate_limited" || error === "invalid" || error === "not_found" || error === "conflict") return error;
  return "server";
}

/** Czy panel ma z czym się łączyć: adres Apps Script albo (tylko w trybie deweloperskim) atrapa. */
export function adminApiAvailable(apiUrl: string | null, allowMock = true): boolean {
  if (apiUrl !== null) return true;
  return import.meta.env.DEV && allowMock;
}

function unavailableAdminApi(): AdminApi {
  const fail = (): Promise<never> => Promise.reject(new AdminError("server", "Brak apiUrl"));
  return { login: fail, list: fail, save: fail, remove: fail, history: fail, hallGet: fail, hallSave: fail, hallImage: fail, settingsGet: fail, settingsSave: fail, plannerGet: fail, plannerSave: fail, transportGet: fail, transportSave: fail, busMove: fail, driverKeyNew: fail };
}

/** Atrapa ładowana dynamicznie — tylko w trybie deweloperskim (nie trafia do wersji produkcyjnej). */
function lazyMockAdminApi(): AdminApi {
  const mock = import("./mock").then((m) => m.createMockAdminApi());
  return {
    login: async (...a) => (await mock).login(...a),
    list: async (...a) => (await mock).list(...a),
    save: async (...a) => (await mock).save(...a),
    remove: async (...a) => (await mock).remove(...a),
    history: async (...a) => (await mock).history(...a),
    hallGet: async (...a) => (await mock).hallGet(...a),
    hallSave: async (...a) => (await mock).hallSave(...a),
    hallImage: async (...a) => (await mock).hallImage(...a),
    settingsGet: async (...a) => (await mock).settingsGet(...a),
    settingsSave: async (...a) => (await mock).settingsSave(...a),
    plannerGet: async (...a) => (await mock).plannerGet(...a),
    plannerSave: async (...a) => (await mock).plannerSave(...a),
    transportGet: async (...a) => (await mock).transportGet(...a),
    transportSave: async (...a) => (await mock).transportSave(...a),
    busMove: async (...a) => (await mock).busMove(...a),
    driverKeyNew: async (...a) => (await mock).driverKeyNew(...a),
  };
}

export function createAdminApi(apiUrl: string | null, fetchImpl?: typeof fetch, allowMock = true): AdminApi {
  if (apiUrl === null) {
    if (import.meta.env.DEV && allowMock) return lazyMockAdminApi();
    return unavailableAdminApi();
  }
  const call = createCall(fetchImpl, (kind, message) => new AdminError(kind, message));

  async function op(name: string, params: Record<string, unknown> = {}, token?: string): Promise<Record<string, unknown>> {
    const r = await call(apiUrl as string, {
      method: "POST",
      cache: "no-store",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action: "admin", op: name, ...(token !== undefined ? { token } : {}), ...params }),
    });
    if (!r.ok) throw new AdminError(errorKind(r.error), r.message ?? r.error);
    return r;
  }

  return {
    async login(password) {
      const r = await op("login", { password });
      return { token: String(r.token), expiresAt: Number(r.expiresAt) };
    },
    async list(token) {
      const r = await op("list", {}, token);
      return {
        invitations: r.invitations as AdminInvitation[],
        eventCode: (r.eventCode as string | null) ?? null,
        generatedAt: String(r.generatedAt ?? ""),
      };
    },
    async save(token, invitation: AdminInvitationInput) {
      return (await op("save", { invitation }, token)).invitation as AdminInvitation;
    },
    async remove(token, code) {
      await op("delete", { code }, token);
    },
    async history(token, code) {
      return (await op("history", { code }, token)).responses as HistoryEntry[];
    },
    async hallGet(token) {
      return (await op("hallGet", {}, token)).doc as HallDoc;
    },
    async hallSave(token, doc) {
      return (await op("hallSave", { doc }, token)).doc as HallDoc;
    },
    async hallImage(token, base64) {
      return { imageId: String((await op("hallImage", { base64, mime: "image/jpeg" }, token)).imageId) };
    },
    async settingsGet(token) {
      return (await op("settingsGet", {}, token)).settings as AdminSettings;
    },
    async settingsSave(token, s) {
      return (await op("settingsSave", { jamUrl: s.jamUrl }, token)).settings as AdminSettings;
    },
    async plannerGet(token) {
      return (await op("plannerGet", {}, token)).doc as PlannerDoc;
    },
    async plannerSave(token, doc) {
      return (await op("plannerSave", { doc }, token)).doc as PlannerDoc;
    },
    async transportGet(token) {
      const r = await op("transportGet", {}, token);
      return { doc: normalizeTransportDoc(r.doc as TransportDoc), driverKey: (r.driverKey as string | null) ?? null };
    },
    async transportSave(token, doc) {
      return (await op("transportSave", { doc }, token)).doc as TransportDoc;
    },
    async busMove(token, m) {
      await op("busMove", { ...m }, token);
    },
    async driverKeyNew(token) {
      return (await op("driverKeyNew", {}, token)).driverKey as string;
    },
  };
}
