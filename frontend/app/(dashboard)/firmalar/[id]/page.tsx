import { Suspense } from "react";

import { TenantDetailScreen } from "@/app/(dashboard)/_components/screens/tenants/tenant-detail-screen";

export default function TenantDetailPage() {
  // Açık sekme adreste (?sekme=...); useSearchParams Suspense içinde olmalı
  return (
    <Suspense>
      <TenantDetailScreen />
    </Suspense>
  );
}
