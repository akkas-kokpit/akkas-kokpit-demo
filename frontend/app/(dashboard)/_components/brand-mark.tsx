"use client";

import { useLiveSessionUser } from "@/components/auth/live-session-user";
import { KokpitLogo } from "@/components/brand/kokpit-logo";
import { tenantLogoSrc } from "@/lib/tenant-logo";
import { cn } from "@/lib/utils";

/**
 * Logodaki "koqpit" yazısı (resim). Menüde 48 piksel genişlikte durur; büyük
 * resmi tarayıcı küçültünce bulanık görünüyordu, o yüzden ekranın keskinliğine
 * göre önceden küçültülmüş hâli (48 / 96 / 144 piksel) seçilir.
 */
function KoqpitWord({ className }: { className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/brand/koqpit-yazi-96.png"
      srcSet="/brand/koqpit-yazi-48.png 1x, /brand/koqpit-yazi-96.png 2x, /brand/koqpit-yazi-144.png 3x"
      alt="koqpit"
      className={cn("h-auto", className)}
    />
  );
}

/**
 * Menünün ve üst çubuğun başındaki marka alanı: firma logosu (yoksa firma adı),
 * altında "koqpit". Firma bilgisi henüz gelmemişse (eski oturum) logo gösterilir.
 */
export function BrandMark({
  className,
  compact = false,
}: {
  className?: string;
  /** Üst çubuk (telefon) gibi alçak yerlerde: logo küçük, altında koqpit yazısı yok */
  compact?: boolean;
}) {
  const tenant = useLiveSessionUser().tenant;
  const tenantName = tenant?.name;
  const logoSrc = tenantLogoSrc(tenant?.logoUrl);

  if (!tenantName) {
    return <KokpitLogo variant="beyaz" className={cn("w-20", className)} />;
  }

  if (logoSrc) {
    // Logo zeminsiz, doğrudan menünün üstünde durur. Koyu menüde okunsun diye
    // firmalardan açık renkli (beyaz yazılı) logo istenir.
    return (
      <div title={tenantName} className="flex max-w-full flex-col items-center gap-1.5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={logoSrc}
          alt={tenantName}
          className={cn("w-auto object-contain", compact ? "max-h-7 max-w-28" : "max-h-9 max-w-40")}
        />
        {!compact && <KoqpitWord className="w-12 opacity-80" />}
      </div>
    );
  }

  return (
    <div title={tenantName} className={cn("flex w-20 flex-col items-center text-center", className)}>
      <span className="line-clamp-2 text-sm leading-tight font-semibold break-words text-sidebar-foreground">
        {tenantName}
      </span>
      <KoqpitWord className="mt-1 w-12" />
    </div>
  );
}

/** Daraltılmış menüdeki küçük işaret: turkuaz qp */
export function BrandInitial({ className }: { className?: string }) {
  const tenantName = useLiveSessionUser().tenant?.name;

  if (!tenantName) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src="/brand/qp-mark.png" alt="Koqpit" className={cn("size-9 object-contain", className)} />;
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/brand/qp-mark.png"
      alt={tenantName}
      title={tenantName}
      className={cn("size-9 object-contain", className)}
    />
  );
}