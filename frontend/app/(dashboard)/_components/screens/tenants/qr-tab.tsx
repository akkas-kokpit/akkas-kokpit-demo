"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import { Download, Printer, RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { pdksLocationsApi } from "@/lib/pdks-locations";
import {
  fetchTenant,
  fetchTenantQr,
  renewTenantQr,
  type TenantQr,
  type TenantSummary,
} from "@/lib/platform";

import { PdksLocationsScreen } from "../pdks-locations-screen";

type Kind = "in" | "out";

const LABEL: Record<Kind, string> = { in: "Giriş", out: "Çıkış" };

/** QR görseli (PNG, yazdırmaya yetecek büyüklükte) */
function qrImage(text: string): Promise<string> {
  return QRCode.toDataURL(text, {
    width: 720,
    margin: 2,
    errorCorrectionLevel: "M",
    color: { dark: "#0b2a33", light: "#ffffff" },
  });
}

function escapeHtml(text: string): string {
  return text.replace(
    /[&<>"']/g,
    (ch) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        ch
      ]!,
  );
}

/**
 * Firma sayfası > ÇSYS QR: çalışanların mesaiye giriş / çıkış için okuttuğu
 * QR kodları. Yazdırılıp ofise asılır. Okutulabilecek konumları firmanın
 * yöneticisi Hesap Yönetimi > QR Lokasyonları'ndan tanımlar.
 */
export function QrTab({
  tenant,
  onTenantChanged,
  onMessage,
}: {
  tenant: TenantSummary;
  onTenantChanged: (tenant: TenantSummary) => void;
  onMessage: (message: string) => void;
}) {
  const [qr, setQr] = useState<TenantQr | null>(null);
  const [images, setImages] = useState<Partial<Record<Kind, string>>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmRenew, setConfirmRenew] = useState(false);

  // Firmanın QR Lokasyonları sayfasıyla aynı kayıtlar: biz girersek onlar da görür
  const locationsApi = useMemo(
    () => pdksLocationsApi(`/platform/tenants/${tenant.id}/locations`),
    [tenant.id],
  );
  const refreshTenant = useCallback(() => {
    fetchTenant(tenant.id)
      .then((result) => onTenantChanged(result.tenant))
      .catch(() => undefined);
  }, [tenant.id, onTenantChanged]);

  useEffect(() => {
    fetchTenantQr(tenant.id)
      .then(setQr)
      .catch((err) =>
        setError(
          err instanceof Error ? err.message : "QR kodları yüklenemedi.",
        ),
      );
  }, [tenant.id]);

  useEffect(() => {
    if (!qr) return;
    let active = true;
    Promise.all([
      qr.inCode ? qrImage(qr.inCode) : null,
      qr.outCode ? qrImage(qr.outCode) : null,
    ])
      .then(([inImage, outImage]) => {
        if (active)
          setImages({ in: inImage ?? undefined, out: outImage ?? undefined });
      })
      .catch(() => {
        if (active) setError("QR görseli oluşturulamadı.");
      });
    return () => {
      active = false;
    };
  }, [qr]);

  async function renew() {
    setBusy(true);
    setError(null);
    try {
      const result = await renewTenantQr(tenant.id);
      setQr(result.qr);
      onTenantChanged(result.tenant);
      onMessage(
        "Yeni QR kodları üretildi. Eskileri artık çalışmaz; yenilerini yazdırıp asın.",
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "QR kodları yenilenemedi.");
    } finally {
      setBusy(false);
      setConfirmRenew(false);
    }
  }

  function print() {
    if (!images.in || !images.out) return;
    const win = window.open("", "_blank", "width=900,height=1000");
    if (!win) {
      setError(
        "Yazdırma penceresi açılamadı; tarayıcının açılır pencere engelini kaldırın.",
      );
      return;
    }
    const name = escapeHtml(tenant.name);
    const page = (kind: Kind) => `
      <section>
        <p class="firm">${name}</p>
        <img src="${images[kind]}" alt="${LABEL[kind]} QR kodu">
        <h1>${LABEL[kind].toLocaleUpperCase("tr-TR")}</h1>
        <p class="how">Koqpit uygulamasında <b>Mesai Takibim</b> sayfasından QR okutun.</p>
      </section>`;
    win.document
      .write(`<!doctype html><html lang="tr"><head><meta charset="utf-8">
      <title>${name} · ÇSYS QR kodları</title>
      <style>
        @page { size: A4; margin: 18mm; }
        body { margin: 0; font-family: Arial, sans-serif; color: #0b2a33; }
        section { height: 255mm; display: flex; flex-direction: column; align-items: center; justify-content: center; page-break-after: always; text-align: center; }
        section:last-child { page-break-after: auto; }
        img { width: 130mm; height: 130mm; }
        .firm { font-size: 20pt; font-weight: bold; margin: 0 0 8mm; }
        h1 { font-size: 44pt; letter-spacing: 2px; margin: 6mm 0 4mm; }
        .how { font-size: 13pt; margin: 0; }
      </style></head><body>${page("in")}${page("out")}
      <script>window.onload = () => { window.print(); };</script></body></html>`);
    win.document.close();
  }

  if (!qr) {
    return error ? (
      <p
        role="alert"
        className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
      >
        {error}
      </p>
    ) : (
      <p className="text-sm text-muted-foreground">Yükleniyor…</p>
    );
  }

  const missing = !qr.inCode || !qr.outCode;

  return (
    <div className="flex flex-col gap-5">
      <p className="text-sm text-muted-foreground">
        Çalışanlar mesaiye girerken ve çıkarken bu kodları okutur. Yazdırıp
        ofisin girişine asın. QR yalnız aşağıdaki lokasyonların yarıçapı içinde
        okutulursa geçer. Lokasyonları firmanın yöneticisi{" "}
        <span className="font-medium text-foreground">
          Hesap Yönetimi › QR Lokasyonları
        </span>
        ’ndan girer; beceremezse buradan siz girebilirsiniz, onların ekranında
        da görünür.
      </p>

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </p>
      )}

      {qr.usesServerCodes && (
        <p className="rounded-xl border border-border bg-secondary/40 px-4 py-3 text-sm">
          Bu firmada sunucudaki ortak kodlar geçerli (ofislerde asılı olanlar).
          Yenilerseniz firmaya özel kod üretilir ve asılı QR&apos;ların hepsi
          değişmelidir.
        </p>
      )}

      {missing ? (
        <p className="rounded-xl border border-warning-border bg-warning-muted px-4 py-3 text-sm text-warning">
          Bu firmanın QR kodu yok; çalışanlar QR ile giriş yapamaz. “Kodları
          üret” ile oluşturun.
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {(["in", "out"] as const).map((kind) => (
            <figure
              key={kind}
              className="flex flex-col items-center gap-3 rounded-xl border border-border p-5"
            >
              <figcaption className="text-base font-semibold">
                {LABEL[kind]}
              </figcaption>
              {images[kind] ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={images[kind]}
                  alt={`${LABEL[kind]} QR kodu`}
                  className="size-48 rounded-lg"
                />
              ) : (
                <span
                  className="size-48 animate-pulse rounded-lg bg-secondary"
                  aria-hidden
                />
              )}
              <code
                className="max-w-full truncate text-xs text-muted-foreground"
                title={kind === "in" ? qr.inCode! : qr.outCode!}
              >
                {kind === "in" ? qr.inCode : qr.outCode}
              </code>
              {images[kind] && (
                <a
                  href={images[kind]}
                  download={`${tenant.slug}-csys-${kind === "in" ? "giris" : "cikis"}.png`}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
                >
                  <Download className="size-4" aria-hidden />
                  PNG indir
                </a>
              )}
            </figure>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
        {confirmRenew ? (
          <span className="inline-flex flex-wrap items-center gap-2 rounded-lg border border-warning-border bg-warning-muted px-3 py-2 text-sm text-warning">
            {missing
              ? "Firmaya giriş ve çıkış QR kodları üretilsin mi?"
              : "Yeni kodlar üretilsin mi? Asılı QR'lar hemen çalışmaz olur; yenilerini yazdırıp asmanız gerekir."}
            <Button
              type="button"
              variant="outline"
              className="h-9 px-3"
              disabled={busy}
              onClick={() => setConfirmRenew(false)}
            >
              Vazgeç
            </Button>
            <Button
              type="button"
              className="h-9 px-3 font-semibold"
              disabled={busy}
              onClick={renew}
            >
              {missing ? "Üret" : "Evet, yenile"}
            </Button>
          </span>
        ) : (
          <Button
            type="button"
            variant="outline"
            className="h-10 px-4"
            disabled={busy}
            onClick={() => setConfirmRenew(true)}
          >
            <RefreshCw aria-hidden />
            {missing ? "Kodları üret" : "Kodları yenile"}
          </Button>
        )}
        {!missing && (
          <Button
            type="button"
            className="h-10 px-5 font-semibold"
            disabled={!images.in || !images.out}
            onClick={print}
          >
            <Printer aria-hidden />
            Yazdır (A4, 2 sayfa)
          </Button>
        )}
      </div>

      <div className="border-t border-border pt-4">
        <PdksLocationsScreen
          api={locationsApi}
          embedded
          onChanged={refreshTenant}
        />
      </div>
    </div>
  );
}
