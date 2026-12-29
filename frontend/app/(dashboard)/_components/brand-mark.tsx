"use client";

import { useLiveSessionUser } from "@/components/auth/live-session-user";
import { KokpitLogo } from "@/components/brand/kokpit-logo";
import { menuLogoBox, tenantLogoSrc } from "@/lib/tenant-logo";
import { cn } from "@/lib/utils";

/**
 * Logodaki "koqpit" yazısı (resim). Menüde 58 piksel genişlikte, firma
 * logosuyla aynı boyda durur. Bulanık görünmesin diye ekranın keskinliğine göre
 * önceden küçültülmüş hâli (96 / 144 piksel) seçilir.
 */
function KoqpitWord({ className }: { className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/brand/koqpit-yazi-96.png"
      srcSet="/brand/koqpit-yazi-96.png 1x, /brand/koqpit-yazi-144.png 2x"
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
    // Logo zeminsiz, doğrudan menünün üstünde durur (Firmalar > Logo'da koyu
    // zemine göre hazırlanır). Altındaki koqpit yazısıyla aşağı yukarı aynı boyda.
    return (
      <div
        title={tenantName}
        className={cn("flex max-w-full flex-col items-center gap-1", !compact && "w-full")}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={logoSrc}
          alt={tenantName}
          style={menuLogoBox(tenant?.logoScale, compact)}
          className="w-auto object-contain"
        />
        {!compact && <KoqpitWord className="w-[58px]" />}
      </div>
    );
  }

  return (
    <div title={tenantName} className={cn("flex w-20 flex-col items-center text-center", className)}>
      <span className="line-clamp-2 text-sm leading-tight font-semibold break-words text-sidebar-foreground">
        {tenantName}
      </span>
      <KoqpitWord className="mt-1 w-[58px]" />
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