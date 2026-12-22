"use client";

import { useMemo } from "react";

import { CORE_PERMISSIONS, type ModuleOption } from "@/lib/platform";

import { groupNavigation, navigationItems } from "../../../_lib/navigation";

/**
 * Seçilen modüllere göre firmanın yöneticisinin göreceği menü. Firma sayfasındaki
 * Modüller sekmesinde ve yeni firma sihirbazının Modüller adımında kullanılır.
 */
export function MenuPreview({
  tenantName,
  options,
  selected,
  className,
}: {
  tenantName: string;
  options: ModuleOption[];
  selected: string[];
  className?: string;
}) {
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

  return (
    <aside
      aria-label="Menü önizlemesi"
      className={
        className ??
        "flex w-full flex-col gap-3 rounded-xl border border-border bg-card p-4 lg:w-64 lg:flex-none"
      }
    >
      <div className="flex flex-col gap-0.5">
        <span className="text-sm font-semibold">Menü önizlemesi</span>
        <span className="text-xs text-muted-foreground">
          Firmanın yöneticisi {pageCount} sayfa görür.
        </span>
      </div>
      <nav
        aria-label={`${tenantName || "Firma"} menüsü`}
        className="flex max-h-[520px] flex-col gap-1 overflow-y-auto rounded-lg border border-sidebar-border bg-sidebar p-2"
      >
        {menu.length === 0 && (
          <span className="px-2 py-3 text-xs text-sidebar-foreground/70">
            Hiç sayfa yok.
          </span>
        )}
        {menu.map((section, index) => (
          <div key={section.title ?? `s-${index}`} className="flex flex-col">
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
        Seçime göre hemen değişir.
      </p>
    </aside>
  );
}
