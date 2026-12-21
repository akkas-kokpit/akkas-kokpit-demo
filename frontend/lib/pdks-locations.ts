import { apiFetch } from "@/lib/api";

/** QR'ın geçerli olduğu konum (Hesap Yönetimi > QR Lokasyonları). QR kodları sabittir. */
export type PdksLocation = {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type PdksArea = { name: string; latitude: number; longitude: number; radiusMeters: number };

export type PdksLocationsResponse = {
  locations: PdksLocation[];
  /** PAGE: bu sayfadaki aktif lokasyonlar geçerli; ENV: hiç aktif lokasyon yok, sunucu ayarı geçerli */
  source: "PAGE" | "ENV";
  /** Sunucu ayarındaki (.env) ofis konumları; "listeye aktar" için */
  envOffices: PdksArea[];
};

export type PdksLocationInput = {
  name: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
  isActive?: boolean;
};

/**
 * Lokasyon işlemleri. Aynı ekran iki yerde açılır: firmanın kendi
 * Hesap Yönetimi › QR Lokasyonları sayfası ("/pdks/locations") ve Koqpit
 * firma yönetiminde firmanın yerine girmek için
 * ("/platform/tenants/:id/locations"). Kayıtlar aynıdır; biri girince
 * öbürü de görür.
 */
export type PdksLocationsApi = {
  fetch: () => Promise<PdksLocationsResponse>;
  create: (input: PdksLocationInput) => Promise<PdksLocation>;
  importEnvOffices: () => Promise<{ added: number }>;
  update: (id: number, input: Partial<PdksLocationInput>) => Promise<PdksLocation>;
  remove: (id: number) => Promise<void>;
};

export function pdksLocationsApi(base: string): PdksLocationsApi {
  return {
    fetch: async () => (await apiFetch<{ data: PdksLocationsResponse }>(base)).data,
    create: async (input) =>
      (
        await apiFetch<{ data: PdksLocation }>(base, {
          method: "POST",
          body: JSON.stringify(input),
        })
      ).data,
    importEnvOffices: async () =>
      (await apiFetch<{ data: { added: number } }>(`${base}/import-env`, { method: "POST" })).data,
    update: async (id, input) =>
      (
        await apiFetch<{ data: PdksLocation }>(`${base}/${id}`, {
          method: "PATCH",
          body: JSON.stringify(input),
        })
      ).data,
    remove: async (id) => {
      await apiFetch(`${base}/${id}`, { method: "DELETE" });
    },
  };
}

/** Firmanın kendi sayfası */
export const ownPdksLocationsApi = pdksLocationsApi("/pdks/locations");

export const fetchPdksLocations = ownPdksLocationsApi.fetch;
export const createPdksLocation = ownPdksLocationsApi.create;
/** Sunucu ayarındaki ofis konumlarını listeye ekler */
export const importPdksEnvOffices = ownPdksLocationsApi.importEnvOffices;
export const updatePdksLocation = ownPdksLocationsApi.update;
export const deletePdksLocation = ownPdksLocationsApi.remove;
