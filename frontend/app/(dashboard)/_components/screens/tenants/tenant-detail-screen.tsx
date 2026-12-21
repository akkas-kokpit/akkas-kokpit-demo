"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  useParams,
  usePathname,
  useRouter,
  useSearchParams,
} from "next/navigation";
import { ArrowLeft, Building2 } from "lucide-react";

import { useSessionUser } from "@/components/auth/route-guard";
import { Toaster, useToasts } from "@/components/toaster";
import {
  fetchTenant,
  TENANT_TABS,
  tenantSetupProgress,
  tenantTabStatus,
  type TenantResponse,
  type TenantTabKey,
} from "@/lib/platform";
import { tenantLogoSrc } from "@/lib/tenant-logo";
import { cn } from "@/lib/utils";

import { hasPermission } from "@/app/(dashboard)/_lib/permissions";
import { AdminsTab } from "./admins-tab";
import { GeneralTab } from "./general-tab";
import { KvkkTab } from "./kvkk-tab";
import { LogoTab } from "./logo-tab";
import { MailTab } from "./mail-tab";
import { ModulesTab } from "./modules-tab";
import { QrTab } from "./qr-tab";

const isTabKey = (value: string | null): value is TenantTabKey =>
  TENANT_TABS.some((item) => item.key === value);

/**
 * Firmanın kendi sayfası: üstte firma, solda sekmeler (yanlarında durumu),
 * sağda seçili sekmenin içeriği. Her sekme ayrı dosyada (bu klasörde).
 * Açık sekme adreste durur (?sekme=yoneticiler): yenileyince aynı sekme açılır.
 */
export function TenantDetailScreen() {
  const user = useSessionUser();
  const allowed = hasPermission(user, "tenants:manage");
  const params = useParams<{ id: string }>();
  const id = Number(params.id);

  const [data, setData] = useState<TenantResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const requested = searchParams.get("sekme");
  const tab: TenantTabKey = isTabKey(requested) ? requested : "genel";

  function setTab(next: TenantTabKey) {
    // Sekme adreste dursun; geçmişi doldurmasın (geri tuşu Firmalar'a döner)
    router.replace(next === "genel" ? pathname : `${pathname}?sekme=${next}`, {
      scroll: false,
    });
  }
  const { toasts, showToast, dismissToast } = useToasts();

  useEffect(() => {
    if (!allowed) return;
    fetchTenant(id)
      .then(setData)
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Firma yüklenemedi."),
      );
  }, [allowed, id]);

  if (!allowed) {
    return (
      <div className="rounded-2xl border border-border bg-card px-6 py-16 text-center text-sm text-muted-foreground">
        Bu sayfa için “Firmaları yönet” yetkisi gerekiyor.
      </div>
    );
  }

  const back = (
    <Link
      href="/firmalar"
      className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
    >
      <ArrowLeft className="size-4" aria-hidden />
      Firmalar
    </Link>
  );

  if (error || !data) {
    return (
      <div className="flex flex-col gap-4">
        {back}
        <div className="rounded-2xl border border-border bg-card px-6 py-16 text-center text-sm text-muted-foreground">
          {error ?? "Yükleniyor…"}
        </div>
      </div>
    );
  }

  const { tenant, modules } = data;
  const logo = tenantLogoSrc(tenant.logoUrl);
  const statuses = tenantTabStatus(tenant);
  const progress = tenantSetupProgress(tenant);
  const moduleNames = new Map(
    modules.map((module) => [module.code, module.name]),
  );
  const current = TENANT_TABS.find((item) => item.key === tab)!;

  return (
    <div className="flex flex-col gap-5">
      <Toaster toasts={toasts} onDismiss={dismissToast} />
      {back}

      <header className="flex flex-wrap items-center gap-5 rounded-2xl border border-border bg-card px-5 py-5 sm:px-6">
        <span className="flex h-14 w-32 shrink-0 items-center justify-center rounded-xl bg-sidebar px-3">
          {logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={logo}
              alt=""
              className="max-h-full max-w-full object-contain"
            />
          ) : (
            <Building2
              className="size-6 text-sidebar-foreground/70"
              aria-hidden
            />
          )}
        </span>
        <div className="flex min-w-48 flex-1 flex-col gap-0.5">
          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
            {tenant.name}
          </h1>
          <p className="text-sm text-muted-foreground">
            <span className="font-mono">{tenant.slug}</span> ·{" "}
            {tenant.userCount} kişi · {tenant.isActive ? "Aktif" : "Pasif"}
          </p>
        </div>
        <div className="flex w-56 flex-col gap-1.5">
          <span className="text-sm text-muted-foreground">
            Kurulum:{" "}
            <span className="font-semibold text-foreground">
              {progress.done} / {progress.total} tamam
            </span>
          </span>
          <span
            role="progressbar"
            aria-label="Kurulum"
            aria-valuenow={progress.done}
            aria-valuemin={0}
            aria-valuemax={progress.total}
            className="h-2 overflow-hidden rounded-full bg-secondary"
          >
            <span
              className="block h-full bg-ring"
              style={{ width: `${(progress.done / progress.total) * 100}%` }}
            />
          </span>
        </div>
      </header>

      <div className="flex flex-wrap items-start gap-5">
        <div
          role="tablist"
          aria-orientation="vertical"
          aria-label="Firma tanımları"
          className="flex w-full flex-col gap-0.5 rounded-2xl border border-border bg-card p-2 sm:w-60"
        >
          {TENANT_TABS.map((item) => {
            const status = statuses[item.key];
            const selected = item.key === tab;
            return (
              <button
                key={item.key}
                type="button"
                role="tab"
                id={`tab-${item.key}`}
                aria-selected={selected}
                aria-controls="tenant-tabpanel"
                onClick={() => setTab(item.key)}
                className={cn(
                  "flex min-h-11 items-center justify-between gap-2 rounded-lg px-3 text-left text-sm",
                  selected
                    ? "bg-accent font-semibold"
                    : "hover:bg-secondary/60",
                )}
              >
                {item.label}
                <span
                  className={cn(
                    "text-xs font-semibold",
                    status.ok ? "text-emerald-700" : "text-warning",
                  )}
                >
                  {status.text}
                </span>
              </button>
            );
          })}
        </div>

        <section
          role="tabpanel"
          id="tenant-tabpanel"
          aria-labelledby={`tab-${tab}`}
          className="flex min-w-0 flex-[999_1_480px] flex-col gap-4 rounded-2xl border border-border bg-card p-5 sm:p-6"
        >
          <h2 className="text-lg font-semibold">{current.label}</h2>

          {tab === "genel" ? (
            <GeneralTab
              key={`${tenant.name}-${tenant.isActive}`}
              tenant={tenant}
              moduleNames={moduleNames}
              onSaved={(result, message) => {
                setData(result);
                showToast({ kind: "success", title: message });
              }}
            />
          ) : tab === "moduller" ? (
            <ModulesTab
              key={tenant.modules.join(",")}
              tenant={tenant}
              options={modules}
              onSaved={(result, message) => {
                setData(result);
                showToast({ kind: "success", title: message });
              }}
            />
          ) : tab === "logo" ? (
            <LogoTab
              tenant={tenant}
              onSaved={(result, message) => {
                setData(result);
                showToast({ kind: "success", title: message });
              }}
            />
          ) : tab === "kvkk" ? (
            <KvkkTab
              tenant={tenant}
              onTenantChanged={(next) => setData({ tenant: next, modules })}
              onMessage={(message) =>
                showToast({ kind: "success", title: message })
              }
            />
          ) : tab === "eposta" ? (
            <MailTab
              tenant={tenant}
              currentUserEmail={user.email}
              onTenantChanged={(next) => setData({ tenant: next, modules })}
              onMessage={(message) =>
                showToast({ kind: "success", title: message })
              }
            />
          ) : tab === "qr" ? (
            <QrTab
              tenant={tenant}
              onTenantChanged={(next) => setData({ tenant: next, modules })}
              onMessage={(message) =>
                showToast({ kind: "success", title: message })
              }
            />
          ) : (
            <AdminsTab
              tenant={tenant}
              currentUserId={user.id}
              onTenantChanged={(next) => setData({ tenant: next, modules })}
              onMessage={(message) =>
                showToast({ kind: "success", title: message })
              }
            />
          )}
        </section>
      </div>
    </div>
  );
}
