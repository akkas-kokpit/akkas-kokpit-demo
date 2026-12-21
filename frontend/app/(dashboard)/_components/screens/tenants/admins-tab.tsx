"use client";

import { useEffect, useState } from "react";
import { KeyRound, Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { getFieldErrors } from "@/lib/api";
import {
  addTenantAdmin,
  fetchTenantAdmins,
  resetTenantAdminPassword,
  type TenantAdmin,
  type TenantSummary,
} from "@/lib/platform";
import { cn } from "@/lib/utils";

/*
 * Firma sayfası > Yöneticiler: firmanın Admin'leri. Yönetici ekleme (tablonun
 * altında satır içi) ve şifreyi başlangıç şifresine döndürme.
 */

function initials(admin: TenantAdmin): string {
  return `${admin.firstName.charAt(0)}${admin.lastName.charAt(0)}`.toLocaleUpperCase(
    "tr-TR",
  );
}

export function AdminsTab({
  tenant,
  currentUserId,
  onTenantChanged,
  onMessage,
}: {
  tenant: TenantSummary;
  currentUserId: number;
  onTenantChanged: (tenant: TenantSummary) => void;
  onMessage: (message: string) => void;
}) {
  const [admins, setAdmins] = useState<TenantAdmin[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** Şifresi sıfırlanmak üzere seçilen yönetici (onay bekliyor) */
  const [confirmReset, setConfirmReset] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [showAdd, setShowAdd] = useState(false);

  useEffect(() => {
    fetchTenantAdmins(tenant.id)
      .then(setAdmins)
      .catch((err) =>
        setError(
          err instanceof Error ? err.message : "Yöneticiler yüklenemedi.",
        ),
      );
  }, [tenant.id]);

  async function reset(admin: TenantAdmin) {
    setError(null);
    setBusy(true);
    try {
      setAdmins(await resetTenantAdminPassword(tenant.id, admin.id));
      onMessage(
        `${admin.firstName} ${admin.lastName} için şifre başlangıç şifresine döndü.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Şifre sıfırlanamadı.");
    } finally {
      setBusy(false);
      setConfirmReset(null);
    }
  }

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [addErrors, setAddErrors] = useState<Record<string, string>>({});

  function closeAdd() {
    setShowAdd(false);
    setFirstName("");
    setLastName("");
    setEmail("");
    setAddErrors({});
  }

  async function add(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setAddErrors({});
    setBusy(true);
    try {
      const result = await addTenantAdmin(tenant.id, {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim(),
      });
      setAdmins(result.admins);
      onTenantChanged(result.tenant);
      onMessage(
        `${firstName.trim()} ${lastName.trim()} yönetici olarak eklendi.`,
      );
      closeAdd();
    } catch (err) {
      setAddErrors(getFieldErrors(err));
      setError(err instanceof Error ? err.message : "Yönetici eklenemedi.");
    } finally {
      setBusy(false);
    }
  }

  const cellInput =
    "h-9 w-full min-w-0 rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring";

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Firmanın her şeyini yöneten kişiler. Çalışanları firma kendisi ekler.
        </p>
        {!showAdd && (
          <Button
            type="button"
            className="h-9 px-4 font-semibold"
            onClick={() => setShowAdd(true)}
          >
            <Plus aria-hidden />
            Yönetici ekle
          </Button>
        )}
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </p>
      )}

      {admins && admins.length === 0 && !showAdd && (
        <p className="rounded-xl border border-warning-border bg-warning-muted px-4 py-3 text-sm text-warning">
          Bu firmada yönetici yok: kimse firmayı yönetemiyor. “Yönetici ekle”
          ile bir yönetici açın.
        </p>
      )}

      {!admins ? (
        !error && <p className="text-sm text-muted-foreground">Yükleniyor…</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border empty:hidden">
          {(admins.length > 0 || showAdd) && (
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/60 text-left text-xs text-muted-foreground">
                  <th scope="col" className="px-4 py-2.5 font-medium">
                    Kişi
                  </th>
                  <th scope="col" className="px-3 py-2.5 font-medium">
                    E-posta
                  </th>
                  <th scope="col" className="px-3 py-2.5 font-medium">
                    Durum
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-2.5 text-right font-medium"
                  >
                    <span className="sr-only">İşlem</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {admins.map((admin) => (
                  <tr
                    key={admin.id}
                    className="border-b border-border last:border-b-0"
                  >
                    <td className="px-4 py-3">
                      <span className="flex items-center gap-3">
                        <span
                          aria-hidden
                          className="flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-semibold text-primary"
                        >
                          {initials(admin)}
                        </span>
                        <span className="font-medium">
                          {admin.firstName} {admin.lastName}
                        </span>
                      </span>
                    </td>
                    <td className="px-3 py-3 text-muted-foreground">
                      {admin.email}
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold",
                          !admin.isActive
                            ? "bg-destructive/10 text-destructive"
                            : admin.mustChangePassword
                              ? "bg-warning-muted text-warning"
                              : "bg-emerald-50 text-emerald-800",
                        )}
                      >
                        {!admin.isActive
                          ? "Girişi kapalı"
                          : admin.mustChangePassword
                            ? "İlk girişi bekliyor"
                            : "Aktif"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {admin.id === currentUserId ? (
                        <span className="text-xs text-muted-foreground">
                          Siz
                        </span>
                      ) : confirmReset === admin.id ? (
                        <span className="inline-flex items-center gap-2">
                          <span className="text-xs text-muted-foreground">
                            Başlangıç şifresine dönsün mü?
                          </span>
                          <Button
                            type="button"
                            variant="outline"
                            className="h-8 px-2.5 text-xs"
                            disabled={busy}
                            onClick={() => setConfirmReset(null)}
                          >
                            Vazgeç
                          </Button>
                          <Button
                            type="button"
                            className="h-8 px-2.5 text-xs font-semibold"
                            disabled={busy}
                            onClick={() => reset(admin)}
                          >
                            Sıfırla
                          </Button>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmReset(admin.id)}
                          aria-label={`${admin.firstName} ${admin.lastName}: şifreyi sıfırla`}
                          className="inline-flex min-h-8 items-center gap-1.5 text-sm font-medium text-primary hover:underline"
                        >
                          <KeyRound className="size-3.5" aria-hidden />
                          Şifreyi sıfırla
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {showAdd && (
            <form
              onSubmit={add}
              noValidate
              aria-label="Yönetici ekle"
              className="border-t border-border bg-secondary/30 px-4 py-3"
            >
              <div className="flex flex-wrap items-start gap-2">
                <label className="flex min-w-32 flex-1 flex-col gap-1">
                  <span className="sr-only">Ad</span>
                  <input
                    autoFocus
                    value={firstName}
                    onChange={(event) => setFirstName(event.target.value)}
                    placeholder="Ad"
                    className={cellInput}
                  />
                  {addErrors["firstName"] && (
                    <span className="text-xs text-destructive">
                      {addErrors["firstName"]}
                    </span>
                  )}
                </label>
                <label className="flex min-w-32 flex-1 flex-col gap-1">
                  <span className="sr-only">Soyad</span>
                  <input
                    value={lastName}
                    onChange={(event) => setLastName(event.target.value)}
                    placeholder="Soyad"
                    className={cellInput}
                  />
                  {addErrors["lastName"] && (
                    <span className="text-xs text-destructive">
                      {addErrors["lastName"]}
                    </span>
                  )}
                </label>
                <label className="flex min-w-56 flex-[2] flex-col gap-1">
                  <span className="sr-only">E-posta</span>
                  <input
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="E-posta (girişte kullanılır)"
                    className={cellInput}
                  />
                  {addErrors["email"] && (
                    <span className="text-xs text-destructive">
                      {addErrors["email"]}
                    </span>
                  )}
                </label>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="h-9 px-3"
                    disabled={busy}
                    onClick={closeAdd}
                  >
                    Vazgeç
                  </Button>
                  <Button
                    type="submit"
                    className="h-9 px-4 font-semibold"
                    disabled={
                      busy ||
                      !firstName.trim() ||
                      !lastName.trim() ||
                      !email.trim()
                    }
                  >
                    {busy ? "Ekleniyor…" : "Ekle"}
                  </Button>
                </div>
              </div>
            </form>
          )}
        </div>
      )}
      <p className="text-xs text-muted-foreground">
        Şifre sıfırlanınca kişi başlangıç şifresiyle girer ve ilk girişte yeni
        şifre belirler; açık oturumları kapanır.
      </p>
    </div>
  );
}
