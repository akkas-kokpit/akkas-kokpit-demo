"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  updateTenantModules,
  type ModuleOption,
  type TenantResponse,
  type TenantSummary,
} from "@/lib/platform";
import { cn } from "@/lib/utils";

import { MenuPreview } from "./menu-preview";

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
  const allSelected = options.every((option) => selected.includes(option.code));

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
            setSelected(
              allSelected
                ? options
                    .filter((option) => option.locked)
                    .map((option) => option.code)
                : options.map((option) => option.code),
            )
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
                title={
                  option.locked
                    ? "Kapatılırsa Firmalar ekranına girilemez."
                    : undefined
                }
                className={cn(
                  "flex min-h-12 items-center gap-3 rounded-xl border border-border px-3 text-sm",
                  option.locked
                    ? "cursor-not-allowed"
                    : "hover:bg-secondary/40",
                  checked && "bg-secondary/40",
                )}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={option.locked}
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

        <MenuPreview
          tenantName={tenant.name}
          options={options}
          selected={selected}
        />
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
