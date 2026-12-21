"use client";

import { useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  CORE_PERMISSIONS,
  updateTenantModules,
  type ModuleOption,
  type TenantResponse,
  type TenantSummary,
} from "@/lib/platform";
import { cn } from "@/lib/utils";

import { groupNavigation, navigationItems } from "../../../_lib/navigation";

/**
 * Firma sayfası > Modüller: firmanın satın aldığı modüller. Açılan modülün
 * sayfaları firmanın Admin'ine eklenir; kapatılanın verisi silinmez.
 */
export function ModulesTab({
  tenant,
  options,
  onSaved,
}: {
  tenant: TenantSummary;
  options: ModuleOption[];
  onSaved: (result: TenantResponse, message: string) => void;
}) {
  const [selected, setSelected] = useState<string[]>(tenant.modules);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const names = new Map(options.map((option) => [option.code, option.name]));
  const added = selected.filter((code) => !tenant.modules.includes(code));
  const removed = tenant.modules.filter((code) => !selected.includes(code));
  const dirty = added.length > 0 || removed.length > 0;
  const allSelected = selected.length === options.length;

  const menu = useMemo(() => {
    const allowed = new Set<string>([
      ...CORE_PERMISSIONS,
      ...options
        .filter((option) => selected.includes(option.code))
        .flatMap((option) => option.permissions),
    ]);
    return groupNavigation(
      navigationItems.filter((item) => {
        if (!allowed.has(item.permission)) return false;
        // Yöneticinin menüsü: çalışanın kendi sayfaları (İzinlerim gibi) hariç
        return !("personal" in item && item.personal === true);
      }),
    );
  }, [options, selected]);
  const pageCount = menu.reduce(
    (sum, section) => sum + section.items.length,
    0,
  );

  function toggle(code: string, checked: boolean) {
    setSelected((current) =>
      checked ? [...current, code] : current.filter((item) => item !== code),
    );
  }

  async function save() {
    setError(null);
    setIsSaving(true);
    try {
      const ordered = options
        .map((option) => option.code)
        .filter((code) => selected.includes(code));
      onSaved(
        await updateTenantModules(tenant.id, ordered),
        "Modüller kaydedildi.",
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Kaydedilemedi.");
    } finally {
      setIsSaving(false);
    }
  }

  const list = (codes: string[]) =>
    codes.map((code) => names.get(code) ?? code).join(", ");

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="max-w-2xl text-sm text-muted-foreground">
          Açılan modülün sayfaları firmanın Admin&apos;ine hemen açılır.
          Kapatılan modülün verisi silinmez, yalnız gizlenir; tekrar açılınca
          geri gelir.
        </p>
        <button
          type="button"
          onClick={() =>
            setSelected(allSelected ? [] : options.map((option) => option.code))
          }
          className="text-sm font-medium text-primary hover:underline"
        >
          {allSelected ? "Hiçbirini seçme" : "Hepsini seç"}
        </button>
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-start gap-5">
        <div className="grid min-w-0 flex-[999_1_420px] gap-2 sm:grid-cols-2">
          {options.map((option) => {
            const checked = selected.includes(option.code);
            return (
              <label
                key={option.code}
                className={cn(
                  "flex min-h-12 items-center gap-3 rounded-xl border border-border px-3 text-sm hover:bg-secondary/40",
                  checked && "bg-secondary/40",
                )}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={(event) =>
                    toggle(option.code, event.target.checked)
                  }
                  className="size-4 accent-primary"
                />
                {option.name}
              </label>
            );
          })}
        </div>

        <aside
          aria-label="Menü önizlemesi"
          className="flex w-full flex-col gap-3 rounded-xl border border-border bg-card p-4 lg:w-64 lg:flex-none"
        >
          <div className="flex flex-col gap-0.5">
            <span className="text-sm font-semibold">Menü önizlemesi</span>
            <span className="text-xs text-muted-foreground">
              Firmanın yöneticisi {pageCount} sayfa görür.
            </span>
          </div>
          <nav
            aria-label={`${tenant.name} menüsü`}
            className="flex max-h-[520px] flex-col gap-1 overflow-y-auto rounded-lg border border-sidebar-border bg-sidebar p-2"
          >
            {menu.length === 0 && (
              <span className="px-2 py-3 text-xs text-sidebar-foreground/70">
                Hiç sayfa yok.
              </span>
            )}
            {menu.map((section, index) => (
              <div
                key={section.title ?? `s-${index}`}
                className="flex flex-col"
              >
                {section.title && (
                  <span className="px-2 pt-2 pb-1 text-[11px] font-semibold text-sidebar-foreground/70">
                    {section.title}
                  </span>
                )}
                {section.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <span
                      key={item.href}
                      className="flex items-center gap-2.5 rounded-md px-2 py-1.5 text-[13px] text-sidebar-foreground"
                    >
                      <Icon className="size-3.5 opacity-70" aria-hidden />
                      {item.label}
                    </span>
                  );
                })}
              </div>
            ))}
          </nav>
          <p className="text-xs leading-5 text-muted-foreground">
            Kaydetmeden önce seçime göre değişir.
          </p>
        </aside>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
        <p className="text-sm text-muted-foreground">
          {dirty ? (
            <>
              {added.length > 0 && (
                <>
                  Açılacak:{" "}
                  <span className="font-semibold text-foreground">
                    {list(added)}
                  </span>
                </>
              )}
              {added.length > 0 && removed.length > 0 && " · "}
              {removed.length > 0 && (
                <>
                  Kapanacak:{" "}
                  <span className="font-semibold text-foreground">
                    {list(removed)}
                  </span>
                </>
              )}
            </>
          ) : (
            `${tenant.modules.length} modül açık`
          )}
        </p>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            className="h-10 px-4"
            disabled={!dirty || isSaving}
            onClick={() => setSelected(tenant.modules)}
          >
            Vazgeç
          </Button>
          <Button
            type="button"
            className="h-10 px-5 font-semibold"
            disabled={!dirty || isSaving}
            onClick={save}
          >
            {isSaving ? "Kaydediliyor…" : "Kaydet"}
          </Button>
        </div>
      </div>
    </div>
  );
}