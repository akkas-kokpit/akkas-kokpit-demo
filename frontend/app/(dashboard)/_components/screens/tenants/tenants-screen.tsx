"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Building2, ChevronRight, Plus, Search } from "lucide-react";

import { useSessionUser } from "@/components/auth/route-guard";
import {
  fetchTenants,
  TENANT_TABS,
  tenantTabStatus,
  type TenantSummary,
  type TenantsResponse,
} from "@/lib/platform";
import { tenantLogoSrc } from "@/lib/tenant-logo";
import { cn } from "@/lib/utils";

import { hasPermission } from "@/app/(dashboard)/_lib/permissions";

type Filter = "all" | "active" | "passive" | "incomplete";

/** Firmanın eksik kurulum adımları (sekme adlarıyla) */
function missingSteps(tenant: TenantSummary): string[] {
  const statuses = tenantTabStatus(tenant);
  return TENANT_TABS.filter((tab) => !statuses[tab.key].ok).map(
    (tab) => tab.label,
  );
}

/** Aramada Türkçe büyük/küçük harf farkı gözetilmez */
const normalize = (value: string) => value.toLocaleLowerCase("tr-TR").trim();

/**
 * Koqpit firma yönetimi: Koqpit'i kullanan firmalar. Firmaya tıklayınca
 * firmanın kendi sayfası açılır (tenant-detail-screen.tsx).
 * Yalnız firmaları yöneten firmada (Akkaş) "Firmaları yönet" yetkisi olanlar görür.
 */
export function TenantsScreen() {
  const user = useSessionUser();
  const allowed = hasPermission(user, "tenants:manage");
  const router = useRouter();

  const [data, setData] = useState<TenantsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");

  useEffect(() => {
    if (!allowed) return;
    fetchTenants()
      .then(setData)
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Firmalar yüklenemedi."),
      );
  }, [allowed]);

  if (!allowed) {
    return (
      <div className="rounded-2xl border border-border bg-card px-6 py-16 text-center text-sm text-muted-foreground">
        Bu sayfa için “Firmaları yönet” yetkisi gerekiyor.
      </div>
    );
  }

  const tenants = data?.tenants ?? [];
  const counts: Record<Filter, number> = {
    all: tenants.length,
    active: tenants.filter((tenant) => tenant.isActive).length,
    passive: tenants.filter((tenant) => !tenant.isActive).length,
    incomplete: tenants.filter((tenant) => missingSteps(tenant).length > 0)
      .length,
  };
  const filters: { key: Filter; label: string }[] = [
    { key: "all", label: "Tümü" },
    { key: "active", label: "Aktif" },
    { key: "passive", label: "Pasif" },
    { key: "incomplete", label: "Kurulumu eksik" },
  ];

  const q = normalize(query);
  const visible = tenants.filter((tenant) => {
    if (filter === "active" && !tenant.isActive) return false;
    if (filter === "passive" && tenant.isActive) return false;
    if (filter === "incomplete" && missingSteps(tenant).length === 0)
      return false;
    return !q || normalize(tenant.name).includes(q) || tenant.slug.includes(q);
  });

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card px-5 py-4 sm:px-6">
        <div className="flex flex-col gap-1">
          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
            Firmalar
          </h1>
          <p className="text-sm text-muted-foreground">
            Koqpit&apos;i kullanan firmalar. Firmanın tanımlarını görmek ve
            düzenlemek için satıra tıklayın.
          </p>
        </div>
        <Link
          href="/firmalar/yeni"
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
        >
          <Plus className="size-4" aria-hidden />
          Yeni firma
        </Link>
      </header>

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </p>
      )}

      {!data ? (
        !error && (
          <div className="rounded-2xl border border-border bg-card px-6 py-16 text-center text-sm text-muted-foreground">
            Yükleniyor…
          </div>
        )
      ) : (
        <section className="flex flex-col overflow-hidden rounded-2xl border border-border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-5">
            <div
              role="group"
              aria-label="Durum filtresi"
              className="flex flex-wrap gap-1.5"
            >
              {filters.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  aria-pressed={filter === item.key}
                  onClick={() => setFilter(item.key)}
                  className={cn(
                    "inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm",
                    filter === item.key
                      ? "bg-primary font-semibold text-primary-foreground"
                      : "bg-secondary/60 text-foreground hover:bg-secondary",
                  )}
                >
                  {item.label}
                  <span
                    className={cn(
                      "text-xs",
                      filter === item.key
                        ? "opacity-80"
                        : "text-muted-foreground",
                    )}
                  >
                    {counts[item.key]}
                  </span>
                </button>
              ))}
            </div>
            <label className="relative flex w-full items-center sm:w-64">
              <span className="sr-only">Firma ara</span>
              <Search
                className="pointer-events-none absolute left-3 size-4 text-muted-foreground"
                aria-hidden
              />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Ad ya da kısa ad"
                className="h-9 w-full rounded-lg border border-input bg-background pr-3 pl-9 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </label>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/60 text-left text-xs font-medium text-muted-foreground">
                  <th scope="col" className="px-4 py-2.5 font-medium sm:px-5">
                    Firma
                  </th>
                  <th scope="col" className="px-3 py-2.5 font-medium">
                    Durum
                  </th>
                  <th
                    scope="col"
                    className="px-3 py-2.5 text-right font-medium"
                  >
                    Kişi
                  </th>
                  <th
                    scope="col"
                    className="px-3 py-2.5 text-right font-medium"
                  >
                    Modül
                  </th>
                  <th scope="col" className="px-3 py-2.5 font-medium">
                    Eksikler
                  </th>
                  <th scope="col" className="w-10 px-3 py-2.5">
                    <span className="sr-only">Aç</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {visible.map((tenant) => (
                  <TenantRow
                    key={tenant.id}
                    tenant={tenant}
                    onOpen={() => router.push(`/firmalar/${tenant.id}`)}
                  />
                ))}
              </tbody>
            </table>
            {visible.length === 0 && (
              <p className="px-6 py-10 text-center text-sm text-muted-foreground">
                Bu filtrede firma yok.
              </p>
            )}
          </div>
        </section>
      )}
    </div>
  );
}

function TenantRow({
  tenant,
  onOpen,
}: {
  tenant: TenantSummary;
  onOpen: () => void;
}) {
  const logo = tenantLogoSrc(tenant.logoUrl);
  const missing = missingSteps(tenant);

  return (
    <tr
      onClick={onOpen}
      className="cursor-pointer border-b border-border last:border-b-0 hover:bg-secondary/40"
    >
      <td className="px-4 py-3 sm:px-5">
        <div className="flex items-center gap-3">
          {/* Logolar koyu menü için açık renkli: önizleme de koyu zeminde */}
          <span className="flex h-10 w-20 shrink-0 items-center justify-center rounded-lg bg-sidebar px-2">
            {logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={logo}
                alt=""
                className="max-h-full max-w-full object-contain"
              />
            ) : (
              <Building2
                className="size-4 text-sidebar-foreground/70"
                aria-hidden
              />
            )}
          </span>
          <span className="flex min-w-0 flex-col">
            {/* Satır tıklanır; klavye için ad bağlantıdır */}
            <Link
              href={`/firmalar/${tenant.id}`}
              onClick={(event) => event.stopPropagation()}
              className="flex flex-wrap items-center gap-2 font-semibold hover:underline"
            >
              {tenant.name}
              {tenant.isPlatform && (
                <span className="rounded-md bg-secondary px-1.5 py-0.5 text-xs font-medium text-primary">
                  Koqpit yöneticisi
                </span>
              )}
            </Link>
            <span className="font-mono text-xs text-muted-foreground">
              {tenant.slug}
            </span>
          </span>
        </div>
      </td>
      <td className="px-3 py-3">
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold",
            tenant.isActive
              ? "bg-emerald-50 text-emerald-800"
              : "bg-destructive/10 text-destructive",
          )}
        >
          <span
            className={cn(
              "size-1.5 rounded-full",
              tenant.isActive ? "bg-emerald-600" : "bg-destructive",
            )}
            aria-hidden
          />
          {tenant.isActive ? "Aktif" : "Pasif"}
        </span>
      </td>
      <td className="px-3 py-3 text-right tabular-nums">{tenant.userCount}</td>
      <td className="px-3 py-3 text-right tabular-nums">
        {tenant.modules.length}
      </td>
      <td className="px-3 py-3">
        {missing.length === 0 ? (
          <span className="text-xs font-semibold text-emerald-700">Tamam</span>
        ) : (
          <span className="text-xs font-medium text-warning">
            {missing.join(" · ")}
          </span>
        )}
      </td>
      <td className="px-3 py-3 text-muted-foreground">
        <ChevronRight className="size-4" aria-hidden />
      </td>
    </tr>
  );
}
