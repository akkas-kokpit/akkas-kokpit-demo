"use client";

import { useLiveSessionUser } from "@/components/auth/live-session-user";
import { KokpitLogo } from "@/components/brand/kokpit-logo";
import { cn } from "@/lib/utils";

/** Logodaki "koqpit" yazısı (resim) */
function KoqpitWord({ className }: { className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/brand/koqpit-yazi.png" alt="koqpit" className={cn("h-auto", className)} />;
}

/**
 * Menünün ve üst çubuğun başındaki marka alanı: firma adı, altında "koqpit".
 * Firma bilgisi henüz gelmemişse (eski oturum) logo gösterilir.
 */
export function BrandMark({ className }: { className?: string }) {
  const tenantName = useLiveSessionUser().tenant?.name;

  if (!tenantName) {
    return <KokpitLogo variant="beyaz" className={cn("w-20", className)} />;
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
    return <img src="/brand/akkas-a-mark.png" alt="Koqpit" className={cn("size-9 object-contain", className)} />;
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