"use client";

import { useEffect, useRef, useState } from "react";
import { ImageUp, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  analyzeLogo,
  prepareLogo,
  type PreparedLogo,
} from "@/lib/logo-prepare";
import {
  removeTenantLogo,
  uploadTenantLogo,
  type TenantResponse,
  type TenantSummary,
} from "@/lib/platform";
import { tenantLogoSrc } from "@/lib/tenant-logo";

/** Seçilen ama henüz kaydedilmemiş logo */
type Pending = { file: File; whiten: boolean; prepared: PreparedLogo };

/**
 * Firma sayfası > Logo: menüde (firma adının yerinde) ve ziyaretçi PDF / Excel
 * çıktılarının koyu bandında görünür. Seçilen logo tarayıcıda hazırlanır:
 * zemini saydam yapılır, kenarı kırpılır, koyu yazılıysa beyaza çevrilir
 * (lib/logo-prepare.ts). Kaydetmeden önce önizlemede görülür.
 */
export function LogoTab({
  tenant,
  onSaved,
}: {
  tenant: TenantSummary;
  onSaved: (result: TenantResponse, message: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);

  // Önizleme adresini bırak
  useEffect(
    () => () => {
      if (pending) URL.revokeObjectURL(pending.prepared.url);
    },
    [pending],
  );

  const current = tenantLogoSrc(tenant.logoUrl);
  const shown = pending?.prepared.url ?? current;

  async function choose(file: File) {
    setError(null);
    if (!/\.(png|jpe?g)$/i.test(file.name)) {
      setError("Logo PNG ya da JPG dosyası olmalı (SVG, PDF kabul edilmez).");
      return;
    }
    setBusy(true);
    try {
      const { isDark } = await analyzeLogo(file);
      setPending({
        file,
        whiten: isDark,
        prepared: await prepareLogo(file, { whiten: isDark }),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Logo hazırlanamadı.");
    } finally {
      setBusy(false);
    }
  }

  async function toggleWhiten(whiten: boolean) {
    if (!pending) return;
    setBusy(true);
    try {
      setPending({
        ...pending,
        whiten,
        prepared: await prepareLogo(pending.file, { whiten }),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Logo hazırlanamadı.");
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    if (!pending) return;
    setError(null);
    setBusy(true);
    try {
      const file = new File([pending.prepared.blob], "logo.png", {
        type: "image/png",
      });
      onSaved(await uploadTenantLogo(tenant.id, file), "Logo kaydedildi.");
      setPending(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Logo yüklenemedi.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setError(null);
    setBusy(true);
    try {
      onSaved(await removeTenantLogo(tenant.id), "Logo kaldırıldı.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Logo kaldırılamadı.");
    } finally {
      setBusy(false);
      setConfirmRemove(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <input
        ref={input}
        type="file"
        accept=".png,.jpg,.jpeg,image/png,image/jpeg"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) void choose(file);
        }}
      />

      <p className="text-sm text-muted-foreground">
        Firmanın gönderdiği logoyu seçin. Zemini saydam yapılır, kenar boşluğu
        kırpılır; koyu yazılıysa koyu menüde okunsun diye beyaza çevrilir.
        Kaydetmeden önce aşağıda nasıl görüneceğine bakın.
      </p>

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <figure className="flex flex-col gap-2">
          <figcaption className="text-xs font-medium text-muted-foreground">
            Menüde
          </figcaption>
          <div className="flex h-32 flex-col items-center justify-center gap-1 rounded-xl bg-sidebar px-6">
            {shown ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={shown}
                alt={`${tenant.name} logosu`}
                className="max-h-6 max-w-24 object-contain"
              />
            ) : (
              <span className="text-sm font-semibold text-sidebar-foreground">
                {tenant.name}
              </span>
            )}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/koqpit-yazi-96.png" alt="" className="w-[58px]" />
          </div>
        </figure>
        <figure className="flex flex-col gap-2">
          <figcaption className="text-xs font-medium text-muted-foreground">
            Ziyaretçi PDF / Excel bandında
          </figcaption>
          <div className="flex h-32 items-center gap-4 rounded-xl bg-primary px-5">
            {shown ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={shown}
                alt=""
                className="max-h-8 max-w-28 object-contain"
              />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src="/brand/koqpit-yazi.png" alt="" className="h-7 w-auto" />
            )}
            <span className="flex flex-col">
              <span className="text-base font-semibold text-white">
                Günlük ziyaretçi listesi
              </span>
              <span className="text-xs text-sidebar-foreground">
                Örnek çıktı başlığı
              </span>
            </span>
          </div>
        </figure>
      </div>

      {pending ? (
        <div className="flex flex-col gap-3 rounded-xl border border-ring/40 bg-accent/40 p-4">
          <p className="text-sm">
            <span className="font-semibold">Önizleme:</span> {pending.file.name}{" "}
            · {pending.prepared.width}×{pending.prepared.height} piksel. Henüz
            kaydedilmedi.
          </p>
          <label className="flex min-h-9 items-center gap-2.5 text-sm">
            <input
              type="checkbox"
              checked={pending.whiten}
              disabled={busy}
              onChange={(event) => void toggleWhiten(event.target.checked)}
              className="size-4 accent-primary"
            />
            Beyaza çevir (koyu yazılı logolar koyu zeminde okunsun)
          </label>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              className="h-10 px-4"
              disabled={busy}
              onClick={() => setPending(null)}
            >
              Vazgeç
            </Button>
            <Button
              type="button"
              className="h-10 px-5 font-semibold"
              disabled={busy}
              onClick={save}
            >
              {busy ? "Kaydediliyor…" : "Kaydet"}
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            className="h-10 px-4 font-semibold"
            disabled={busy}
            onClick={() => input.current?.click()}
          >
            <ImageUp aria-hidden />
            {busy ? "Hazırlanıyor…" : current ? "Logoyu değiştir" : "Logo seç"}
          </Button>
          {current &&
            (confirmRemove ? (
              <span className="inline-flex flex-wrap items-center gap-2 text-sm">
                Logo kaldırılsın mı? Menüde firma adı yazar.
                <Button
                  type="button"
                  variant="outline"
                  className="h-9 px-3"
                  disabled={busy}
                  onClick={() => setConfirmRemove(false)}
                >
                  Vazgeç
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  className="h-9 px-3 font-semibold"
                  disabled={busy}
                  onClick={remove}
                >
                  Kaldır
                </Button>
              </span>
            ) : (
              <Button
                type="button"
                variant="outline"
                className="h-10 px-4"
                disabled={busy}
                onClick={() => setConfirmRemove(true)}
              >
                <Trash2 aria-hidden />
                Kaldır
              </Button>
            ))}
        </div>
      )}
    </div>
  );
}
