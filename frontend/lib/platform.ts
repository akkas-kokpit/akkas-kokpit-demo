import { apiFetch } from "@/lib/api";

/* Koqpit firma yönetimi (Firmalar ekranı): yalnız Akkaş'ta "Firmaları yönet" yetkisi olanlar */

export type TenantSummary = {
  id: number;
  slug: string;
  name: string;
  isActive: boolean;
  /** Firmaları yöneten firma (Akkaş) */
  isPlatform: boolean;
  userCount: number;
  adminCount: number;
  modules: string[];
  logoUrl: string | null;
  /** "own": firmanın kendi mail hesabı, "server": sunucu ayarı (Akkaş), null: girilmedi */
  mail: "own" | "server" | null;
  hasKvkkInfo: boolean;
  hasOwnDisclosure: boolean;
  hasQrCodes: boolean;
  createdAt: string;
};

export type ModuleOption = { code: string; name: string };

export type TenantsResponse = {
  tenants: TenantSummary[];
  modules: ModuleOption[];
};
export type TenantResponse = { tenant: TenantSummary; modules: ModuleOption[] };

export function fetchTenants(): Promise<TenantsResponse> {
  return apiFetch<TenantsResponse>("/platform/tenants");
}

export function fetchTenant(id: number): Promise<TenantResponse> {
  return apiFetch<TenantResponse>(`/platform/tenants/${id}`);
}

export function updateTenant(
  id: number,
  input: { name?: string; isActive?: boolean },
): Promise<TenantResponse> {
  return apiFetch<TenantResponse>(`/platform/tenants/${id}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function updateTenantModules(
  id: number,
  modules: string[],
): Promise<TenantResponse> {
  return apiFetch<TenantResponse>(`/platform/tenants/${id}/modules`, {
    method: "PUT",
    body: JSON.stringify({ modules }),
  });
}

export type CreateTenantInput = {
  name: string;
  slug: string;
  modules: string[];
  admin: { firstName: string; lastName: string; email: string };
};

export type CreateTenantResponse = {
  tenant: TenantSummary;
  admin: { id: number; email: string } | null;
};

export function createTenant(
  input: CreateTenantInput,
): Promise<CreateTenantResponse> {
  return apiFetch<CreateTenantResponse>("/platform/tenants", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

/** Firma adından kısa ad önerisi: "Loris Danışmanlık" → "loris-danismanlik" */
export function suggestSlug(name: string): string {
  const map: Record<string, string> = {
    ç: "c",
    ğ: "g",
    ı: "i",
    ö: "o",
    ş: "s",
    ü: "u",
  };
  return name
    .toLocaleLowerCase("tr-TR")
    .replace(/[çğıöşü]/g, (ch) => map[ch] ?? ch)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");
}

export type TenantAdmin = {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  isActive: boolean;
  /** Başlangıç şifresiyle duruyor: ilk girişini henüz yapmadı */
  mustChangePassword: boolean;
};

export async function fetchTenantAdmins(id: number): Promise<TenantAdmin[]> {
  return (
    await apiFetch<{ admins: TenantAdmin[] }>(`/platform/tenants/${id}/admins`)
  ).admins;
}

export function addTenantAdmin(
  id: number,
  input: { firstName: string; lastName: string; email: string },
): Promise<{ admins: TenantAdmin[]; tenant: TenantSummary }> {
  return apiFetch(`/platform/tenants/${id}/admins`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function resetTenantAdminPassword(
  id: number,
  userId: number,
): Promise<TenantAdmin[]> {
  return (
    await apiFetch<{ admins: TenantAdmin[] }>(
      `/platform/tenants/${id}/admins/${userId}/reset-password`,
      {
        method: "POST",
      },
    )
  ).admins;
}

/** Logo kuralları (sunucudakiyle aynı) */
export const TENANT_LOGO_MAX_SIZE = 1024 * 1024;

export function uploadTenantLogo(
  id: number,
  file: File,
): Promise<TenantResponse> {
  const body = new FormData();
  body.append("file", file);
  return apiFetch<TenantResponse>(`/platform/tenants/${id}/logo`, {
    method: "PUT",
    body,
  });
}

export function removeTenantLogo(id: number): Promise<TenantResponse> {
  return apiFetch<TenantResponse>(`/platform/tenants/${id}/logo`, {
    method: "DELETE",
  });
}

export type TenantKvkk = {
  legalName: string | null;
  legalAddress: string | null;
  kvkkEmail: string | null;
  /** "own": firmanın kendi metni, "platform": Akkaş'ın metni, "template": Koqpit şablonu, null: yok */
  source: "own" | "platform" | "template" | null;
  shown: { version: string; title: string; body: string } | null;
  ownVersions: { version: string; title: string; createdAt: string }[];
};

export async function fetchTenantKvkk(id: number): Promise<TenantKvkk> {
  return (await apiFetch<{ kvkk: TenantKvkk }>(`/platform/tenants/${id}/kvkk`))
    .kvkk;
}

export function updateTenantKvkk(
  id: number,
  input: { legalName: string; legalAddress: string; kvkkEmail: string },
): Promise<{ kvkk: TenantKvkk; tenant: TenantSummary }> {
  return apiFetch(`/platform/tenants/${id}/kvkk`, {
    method: "PUT",
    body: JSON.stringify(input),
  });
}

export function publishTenantDisclosure(
  id: number,
  input: { title: string; body: string },
): Promise<{ kvkk: TenantKvkk; tenant: TenantSummary }> {
  return apiFetch(`/platform/tenants/${id}/kvkk/metin`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

/** Firma sayfasının sekmeleri, ekrandaki sırayla */
export const TENANT_TABS = [
  { key: "genel", label: "Genel" },
  { key: "moduller", label: "Modüller" },
  { key: "yoneticiler", label: "Yöneticiler" },
  { key: "logo", label: "Logo" },
  { key: "kvkk", label: "KVKK" },
  { key: "eposta", label: "E-posta" },
  { key: "qr", label: "ÇSYS QR" },
] as const;

export type TenantTabKey = (typeof TENANT_TABS)[number]["key"];

export type TabStatus = { ok: boolean; text: string };

/** Her sekmenin durumu: kurulumu tamam mı, eksik mi */
export function tenantTabStatus(
  tenant: TenantSummary,
): Record<TenantTabKey, TabStatus> {
  return {
    genel: { ok: true, text: tenant.isActive ? "Aktif" : "Pasif" },
    moduller: {
      ok: tenant.modules.length > 0,
      text: tenant.modules.length > 0 ? `${tenant.modules.length} açık` : "Yok",
    },
    yoneticiler: {
      ok: tenant.adminCount > 0,
      text: tenant.adminCount > 0 ? `${tenant.adminCount} kişi` : "Yok",
    },
    logo: { ok: Boolean(tenant.logoUrl), text: tenant.logoUrl ? "Var" : "Yok" },
    kvkk: {
      ok: tenant.isPlatform || tenant.hasOwnDisclosure || tenant.hasKvkkInfo,
      text:
        tenant.isPlatform || tenant.hasOwnDisclosure
          ? "Kendi metni"
          : tenant.hasKvkkInfo
            ? "Şablon"
            : "Eksik",
    },
    eposta: {
      ok: tenant.mail !== null,
      text:
        tenant.mail === "own"
          ? "Var"
          : tenant.mail === "server"
            ? "Sunucu"
            : "Eksik",
    },
    qr: { ok: tenant.hasQrCodes, text: tenant.hasQrCodes ? "Hazır" : "Yok" },
  };
}

/** Kurulumu tamamlanan sekme sayısı */
export function tenantSetupProgress(tenant: TenantSummary): {
  done: number;
  total: number;
} {
  const statuses = Object.values(tenantTabStatus(tenant));
  return {
    done: statuses.filter((status) => status.ok).length,
    total: statuses.length,
  };
}
