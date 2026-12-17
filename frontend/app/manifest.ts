import type { MetadataRoute } from "next";

/**
 * PWA ikonları qp işaretinden üretilir (public/brand/qp-mark.png, marka zemini #013745).
 * - any: qp genişliğin ~%70'i
 * - maskable: Android ikonu daire / damla şeklinde keser; qp güvenli alanın
 *   (çapın %80'i) içinde kalsın diye genişliğin ~%56'sı.
 * Dosya adları değişince yeni ikon önbelleğe takılmadan gelir; ikonu
 * değiştirirken yeni adla kaydedin.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Koqpit",
    short_name: "Koqpit",
    description: "Şirket içi yönetim paneli.",
    start_url: "/login",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#013745",
    theme_color: "#013745",
    icons: [
      { src: "/icons/qp-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/qp-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/qp-maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/qp-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
