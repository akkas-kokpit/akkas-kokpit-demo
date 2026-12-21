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
import {
  hasErrors,
  LIMITS,
  validateEmail,
  validatePersonName,
} from "@/lib/platform-validation";
import { cn } from "@/lib/utils";

import { FormField, TextInput } from "./form-field";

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
  /** Sunucunun döndüğü alan hataları (alan değişince silinir) */
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  const localErrors: Record<string, string | null> = {
    firstName: validatePersonName("Ad")(firstName),
    lastName: validatePersonName("Soyad")(lastName),
    email: validateEmail(email),
  };
  const shown = (key: string) =>
    serverErrors[key] || (touched[key] ? localErrors[key] : null);
  const touch = (key: string) =>
    setTouched((current) => ({ ...current, [key]: true }));
  const clearServer = (key: string) =>
    setServerErrors((current) => ({ ...current, [key]: "" }));

  function closeAdd() {
    setShowAdd(false);
    setFirstName("");
    setLastName("");
    setEmail("");
    setServerErrors({});
    setTouched({});
    setError(null);
  }

  async function add(event: React.FormEvent) {
    event.preventDefault();
    setTouched({ firstName: true, lastName: true, email: true });
    if (hasErrors(localErrors)) return;
    setError(null);
    setServerErrors({});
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
      const fields = getFieldErrors(err);
      setServerErrors(fields);
      if (Object.keys(fields).length === 0) {
        setError(err instanceof Error ? err.message : "Yönetici eklenemedi.");
      }
    } finally {
      setBusy(false);
    }
  }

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
              className="flex flex-col gap-3 border-t border-border bg-secondary/30 px-4 py-4"
            >
              <p className="text-sm font-semibold">Yeni yönetici</p>
              <div className="grid gap-3 sm:grid-cols-[1fr_1fr_2fr]">
                <FormField
                  id="new-admin-first"
                  label="Ad"
                  required
                  error={shown("firstName")}
                >
                  <TextInput
                    id="new-admin-first"
                    autoFocus
                    autoComplete="off"
                    value={firstName}
                    maxLength={LIMITS.personName.max}
                    onChange={(event) => {
                      setFirstName(event.target.value);
                      clearServer("firstName");
                    }}
                    onBlur={() => touch("firstName")}
                    error={shown("firstName")}
                  />
                </FormField>
                <FormField
                  id="new-admin-last"
                  label="Soyad"
                  required
                  error={shown("lastName")}
                >
                  <TextInput
                    id="new-admin-last"
                    autoComplete="off"
                    value={lastName}
                    maxLength={LIMITS.personName.max}
                    onChange={(event) => {
                      setLastName(event.target.value);
                      clearServer("lastName");
                    }}
                    onBlur={() => touch("lastName")}
                    error={shown("lastName")}
                  />
                </FormField>
                <FormField
                  id="new-admin-email"
                  label="E-posta"
                  required
                  error={shown("email")}
                  hint="Girişte kullanılır; başka bir firmada kayıtlı olmamalı."
                >
                  <TextInput
                    id="new-admin-email"
                    type="email"
                    inputMode="email"
                    autoComplete="off"
                    value={email}
                    maxLength={LIMITS.email.max}
                    onChange={(event) => {
                      setEmail(event.target.value);
                      clearServer("email");
                    }}
                    onBlur={() => touch("email")}
                    placeholder="ad.soyad@firma.com"
                    error={shown("email")}
                    hasHint
                  />
                </FormField>
              </div>
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="h-10 px-4"
                  disabled={busy}
                  onClick={closeAdd}
                >
                  Vazgeç
                </Button>
                <Button
                  type="submit"
                  className="h-10 px-5 font-semibold"
                  disabled={busy}
                >
                  {busy ? "Ekleniyor…" : "Yönetici ekle"}
                </Button>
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