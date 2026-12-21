"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { getFieldErrors } from "@/lib/api";
import {
  updateTenant,
  type TenantResponse,
  type TenantSummary,
} from "@/lib/platform";
import { LIMITS, validateTenantName } from "@/lib/platform-validation";

import { FormField, TextInput } from "./form-field";

/** Firma sayfası > Genel: firma adı, bilgiler, aktif / pasif */
export function GeneralTab({
  tenant,
  moduleNames,
  onSaved,
}: {
  tenant: TenantSummary;
  moduleNames: Map<string, string>;
  onSaved: (result: TenantResponse, message: string) => void;
}) {
  const [name, setName] = useState(tenant.name);
  const [nameError, setNameError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  /** Pasife alma onayı açık mı */
  const [confirmDeactivate, setConfirmDeactivate] = useState(false);

  const [touched, setTouched] = useState(false);
  const nameChanged = name.trim() !== tenant.name;
  const localError = validateTenantName(name);
  const shownNameError = nameError ?? (touched ? localError : null);

  async function save(
    input: { name?: string; isActive?: boolean },
    message: string,
  ) {
    setError(null);
    setNameError(null);
    setIsSaving(true);
    try {
      onSaved(await updateTenant(tenant.id, input), message);
    } catch (err) {
      setNameError(getFieldErrors(err)["name"] ?? null);
      setError(err instanceof Error ? err.message : "Kaydedilemedi.");
    } finally {
      setIsSaving(false);
      setConfirmDeactivate(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {error && (
        <p
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </p>
      )}

      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          setTouched(true);
          if (nameChanged && !localError)
            void save({ name: name.trim() }, "Firma adı kaydedildi.");
        }}
        className="flex flex-col gap-2"
      >
        <FormField
          id="tenant-name"
          label="Firma adı"
          required
          error={shownNameError}
          hint="Menüde, e-postalarda ve çıktılarda görünür."
        >
          <div className="flex flex-wrap gap-2">
            <TextInput
              id="tenant-name"
              value={name}
              maxLength={LIMITS.tenantName.max}
              onChange={(event) => {
                setName(event.target.value);
                setNameError(null);
              }}
              onBlur={() => setTouched(true)}
              error={shownNameError}
              hasHint
              className="min-w-0 flex-1 basis-64"
            />
            <Button
              type="submit"
              className="h-10 px-5 font-semibold"
              disabled={!nameChanged || isSaving || !!localError}
            >
              {isSaving ? "Kaydediliyor…" : "Kaydet"}
            </Button>
            {nameChanged && (
              <Button
                type="button"
                variant="outline"
                className="h-10 px-4"
                disabled={isSaving}
                onClick={() => {
                  setName(tenant.name);
                  setNameError(null);
                  setTouched(false);
                }}
              >
                Vazgeç
              </Button>
            )}
          </div>
        </FormField>
      </form>

      <dl className="grid gap-x-6 gap-y-3 border-t border-border pt-5 text-sm sm:grid-cols-[160px_minmax(0,1fr)]">
        <dt className="text-muted-foreground">Kısa ad</dt>
        <dd>
          <span className="font-mono">{tenant.slug}</span>{" "}
          <span className="text-xs text-muted-foreground">(değişmez)</span>
        </dd>
        <dt className="text-muted-foreground">Kişi sayısı</dt>
        <dd>{tenant.userCount}</dd>
        <dt className="text-muted-foreground">Açılış tarihi</dt>
        <dd>{new Date(tenant.createdAt).toLocaleDateString("tr-TR")}</dd>
        <dt className="text-muted-foreground">Açık modüller</dt>
        <dd>
          {tenant.modules.length === 0
            ? "Yok"
            : tenant.modules
                .map((code) => moduleNames.get(code) ?? code)
                .join(", ")}
        </dd>
      </dl>

      <section
        aria-labelledby="tenant-status"
        className="flex flex-col gap-3 border-t border-border pt-5"
      >
        <h3 id="tenant-status" className="text-base font-semibold">
          Durum: {tenant.isActive ? "Aktif" : "Pasif"}
        </h3>
        {tenant.isPlatform ? (
          <p className="text-sm text-muted-foreground">
            Firmaları yöneten firma pasife alınamaz; alınırsa Firmalar ekranına
            giren kalmaz.
          </p>
        ) : tenant.isActive ? (
          confirmDeactivate ? (
            <div className="flex flex-col gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm">
              <p>
                <span className="font-semibold">{tenant.name}</span> pasife
                alınsın mı? Firmanın {tenant.userCount} kişisinin hiçbiri giriş
                yapamaz. Veriler silinmez; firma yeniden aktif edilince her şey
                yerinde olur.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="h-10 px-4"
                  disabled={isSaving}
                  onClick={() => setConfirmDeactivate(false)}
                >
                  Vazgeç
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  className="h-10 px-4 font-semibold"
                  disabled={isSaving}
                  onClick={() =>
                    void save(
                      { isActive: false },
                      `${tenant.name} pasife alındı.`,
                    )
                  }
                >
                  Evet, pasife al
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground">
                Pasif firmada kimse giriş yapamaz. Ödeme yapılmadığında ya da
                sözleşme bittiğinde kullanılır.
              </p>
              <Button
                type="button"
                variant="outline"
                className="h-10 px-4"
                onClick={() => setConfirmDeactivate(true)}
              >
                Pasife al
              </Button>
            </div>
          )
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              Firma pasif: kimse giriş yapamıyor. Veriler duruyor.
            </p>
            <Button
              type="button"
              className="h-10 px-5 font-semibold"
              disabled={isSaving}
              onClick={() =>
                void save({ isActive: true }, `${tenant.name} yeniden aktif.`)
              }
            >
              Aktif et
            </Button>
          </div>
        )}
      </section>
    </div>
  );
}
