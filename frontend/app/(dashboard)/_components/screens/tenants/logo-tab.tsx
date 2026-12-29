"use client";

import { useEffect, useRef, useState } from "react";
import { Crop, ImageUp, SlidersHorizontal, Trash2 } from "lucide-react";

import { SignatureImageCropDialog } from "@/components/email-signature/signature-image-cropper";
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
import {
  LOGO_SCALE,
  menuLogoBox,
  pdfLogoBox,
  tenantLogoSrc,
} from "@/lib/tenant-logo";

/** Seçilen ama henüz kaydedilmemiş logo */
type Pending = {
  /** Seçilen dosya; kırpma her zaman bunun üzerinden yapılır */
  original: File;
  /** Kırpılmış hâli (kırpılmadıysa original ile aynı) */
  file: File;
  whiten: boolean;
  /** Düz renk zemin var mı; yoksa "zemini sil" sunulmaz */
  hasBackground: boolean;
  removeBackground: boolean;
  /** Menüdeki boyut, yüzde */
  scale: number;
  prepared: PreparedLogo;
};

/** Kırpma penceresindeki çerçeveler (en / boy) */
const CROP_SHAPES = [
  { label: "Kare", ratio: 1 },
  { label: "2 : 1", ratio: 2 },
  { label: "3 : 1", ratio: 3 },
  { label: "5 : 1", ratio: 5 },
];

/**
 * Firma sayfası > Logo: menüde (firma adının yerinde) ve ziyaretçi PDF / Excel
 * çıktılarının koyu bandında görünür. Seçilen logo tarayıcıda hazırlanır:
 * zemini saydam yapılır, kenarı kırpılır, koyu yazılıysa beyaza çevrilir
 * (lib/logo-prepare.ts). İstenirse elle kırpılır, boyutu sürgüyle ayarlanır.
 * Kaydetmeden önce önizlemede görülür.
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
  /** Yalnız kaydederken: düğmede "Kaydediliyor…" yazar */
  const [saving, setSaving] = useState(false);
  /** Son önizleme işinin numarası; geç biten eski iş yenisinin üstüne yazmasın */
  const job = useRef(0);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [cropping, setCropping] = useState(false);

  // Önizleme adresini bırak (boyut değişince görsel aynı kalır, bırakılmaz)
  const previewUrl = pending?.prepared.url;
  useEffect(
    () => () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    },
    [previewUrl],
  );

  const current = tenantLogoSrc(tenant.logoUrl);
  const shown = pending?.prepared.url ?? current;
  const scale = pending?.scale ?? tenant.logoScale;
  const menuBox = menuLogoBox(scale);
  const outputBox = pdfLogoBox(scale);
  // Keskin ekranlar iki kat piksel ister; dosya buna yetmiyorsa uyar
  const blurry =
    pending !== null &&
    Math.min(
      (96 * scale) / 100 / pending.prepared.sourceWidth,
      (24 * scale) / 100 / pending.prepared.sourceHeight,
    ) > 0.5;

  async function choose(file: File) {
    setError(null);
    if (!/\.(png|jpe?g)$/i.test(file.name)) {
      setError("Logo PNG ya da JPG dosyası olmalı (SVG, PDF kabul edilmez).");
      return;
    }
    setBusy(true);
    try {
      const { isDark, hasSolidBackground } = await analyzeLogo(file);
      setPending({
        original: file,
        file,
        whiten: isDark,
        hasBackground: hasSolidBackground,
        removeBackground: hasSolidBackground,
        scale: current ? tenant.logoScale : LOGO_SCALE.forNew,
        prepared: await prepareLogo(file, {
          whiten: isDark,
          removeBackground: hasSolidBackground,
        }),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Logo hazırlanamadı.");
    } finally {
      setBusy(false);
    }
  }

  /** Kayıtlı logoyu yeniden dosya seçmeden kırpmak / boyutunu değiştirmek için açar */
  async function edit() {
    if (!current) return;
    setError(null);
    setBusy(true);
    try {
      const response = await fetch(current);
      if (!response.ok) throw new Error("Kayıtlı logo açılamadı.");
      const blob = await response.blob();
      const file = new File(
        [blob],
        blob.type === "image/jpeg" ? "logo.jpg" : "logo.png",
        { type: blob.type },
      );
      const { hasSolidBackground } = await analyzeLogo(file);
      const options = { whiten: false, removeBackground: false };
      setPending({
        original: file,
        file,
        ...options,
        hasBackground: hasSolidBackground,
        scale: tenant.logoScale,
        prepared: await prepareLogo(file, options),
      });
    } catch {
      setError("Kayıtlı logo açılamadı. Sayfayı yenileyip tekrar deneyin.");
    } finally {
      setBusy(false);
    }
  }

  /**
   * Beyaza çevirme, zemin ya da kırpma değişince önizlemeyi yeniden hazırlar.
   * Çok kısa sürdüğü için düğmeler kapatılmaz (kapatılınca ekran titriyordu);
   * kutu hemen işaretlenir, görsel hazır olunca değişir.
   */
  async function rework(
    change: Partial<Pick<Pending, "file" | "whiten" | "removeBackground">>,
  ) {
    if (!pending) return;
    setError(null);
    const id = ++job.current;
    const next = { ...pending, ...change };
    if (!change.file) setPending(next);
    try {
      if (change.file) {
        next.hasBackground = (
          await analyzeLogo(change.file)
        ).hasSolidBackground;
      }
      const prepared = await prepareLogo(next.file, next);
      if (id !== job.current) {
        URL.revokeObjectURL(prepared.url);
        return;
      }
      // Bu sırada sürgü oynatıldıysa yeni boyut korunur
      setPending((now) =>
        now
          ? { ...now, ...change, hasBackground: next.hasBackground, prepared }
          : now,
      );
    } catch (err) {
      if (id === job.current)
        setError(err instanceof Error ? err.message : "Logo hazırlanamadı.");
    }
  }

  async function save() {
    if (!pending) return;
    job.current += 1;
    setError(null);
    setBusy(true);
    setSaving(true);
    try {
      // Önizleme henüz yenileniyor olabilir: kaydedilen her zaman seçili ayarlarla hazırlanır
      const prepared = await prepareLogo(pending.file, pending);
      URL.revokeObjectURL(prepared.url);
      const file = new File([prepared.blob], "logo.png", { type: "image/png" });
      onSaved(await uploadTenantLogo(tenant.id, file, pending.scale), "Logo kaydedildi.");
      setPending(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Logo yüklenemedi.");
    } finally {
      setBusy(false);
      setSaving(false);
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
        Boyutunu ayarlayıp isterseniz elle kırpabilirsiniz. Kaydetmeden önce
        aşağıda nasıl görüneceğine bakın.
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
          {/* Menünün gerçek genişliği (232 px): logo burada nasılsa menüde de öyle */}
          <div className="flex h-32 items-center justify-center rounded-xl bg-sidebar">
            <div className="flex w-[232px] max-w-full flex-col items-center gap-1">
              {shown ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={shown}
                  alt={`${tenant.name} logosu`}
                  style={menuBox}
                  className="w-auto object-contain"
                />
              ) : (
                <span className="text-sm font-semibold text-sidebar-foreground">
                  {tenant.name}
                </span>
              )}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/brand/koqpit-yazi-96.png" alt="" className="w-[58px]" />
            </div>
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
                style={{
                  maxWidth: outputBox.width,
                  maxHeight: outputBox.height,
                }}
                className="w-auto object-contain"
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
            · {pending.prepared.sourceWidth}×{pending.prepared.sourceHeight}{" "}
            piksel. Henüz kaydedilmedi.
          </p>
          <div className="flex max-w-md flex-col gap-1.5">
            <label
              htmlFor="logo-scale"
              className="flex items-center justify-between text-sm font-medium"
            >
              Boyut
              <span className="font-normal text-muted-foreground tabular-nums">
                %{pending.scale}
              </span>
            </label>
            <input
              id="logo-scale"
              type="range"
              min={LOGO_SCALE.min}
              max={LOGO_SCALE.max}
              step={LOGO_SCALE.step}
              value={pending.scale}
              disabled={busy}
              onChange={(event) =>
                setPending({ ...pending, scale: Number(event.target.value) })
              }
              className="h-9 w-full accent-primary"
            />
            {blurry && (
              <p className="text-xs text-amber-700">
                Bu boyutta keskin ekranlarda biraz bulanık görünebilir. Varsa
                daha büyük bir dosya seçin.
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              className="h-9 px-3"
              disabled={busy}
              onClick={() => setCropping(true)}
            >
              <Crop aria-hidden />
              Kırp
            </Button>
            {pending.file !== pending.original && (
              <Button
                type="button"
                variant="ghost"
                className="h-9 px-3"
                disabled={busy}
                onClick={() => void rework({ file: pending.original })}
              >
                Kırpmayı geri al
              </Button>
            )}
          </div>
          {pending.hasBackground && (
            <label className="flex min-h-9 items-center gap-2.5 text-sm">
              <input
                type="checkbox"
                checked={pending.removeBackground}
                disabled={busy}
                onChange={(event) =>
                  void rework({ removeBackground: event.target.checked })
                }
                className="size-4 accent-primary"
              />
              Düz renk zemini sil
            </label>
          )}
          <label className="flex min-h-9 items-center gap-2.5 text-sm">
            <input
              type="checkbox"
              checked={pending.whiten}
              disabled={busy}
              onChange={(event) => void rework({ whiten: event.target.checked })}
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
              onClick={() => {
                job.current += 1;
                setPending(null);
              }}
            >
              Vazgeç
            </Button>
            <Button
              type="button"
              className="h-10 min-w-32 px-5 font-semibold"
              disabled={busy}
              onClick={save}
            >
              {saving ? "Kaydediliyor…" : "Kaydet"}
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
          {current && !confirmRemove && (
            <Button
              type="button"
              variant="outline"
              className="h-10 px-4"
              disabled={busy}
              onClick={() => void edit()}
            >
              <SlidersHorizontal aria-hidden />
              Boyut / kırpma
            </Button>
          )}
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

      {pending && cropping && (
        <SignatureImageCropDialog
          kind="logo"
          title="Logo"
          file={pending.original}
          shapes={CROP_SHAPES}
          cropLabel="Kırp"
          allowUncropped={false}
          onCancel={() => setCropping(false)}
          onUpload={(file) => {
            setCropping(false);
            void rework({ file });
          }}
        />
      )}
    </div>
  );
}