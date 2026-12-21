"use client";

import { useEffect, useState } from "react";
import { CircleCheck, Send, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { getFieldErrors } from "@/lib/api";
import {
  fetchTenantMail,
  removeTenantMail,
  saveTenantMail,
  sendTenantTestMail,
  type TenantMail,
  type TenantSummary,
} from "@/lib/platform";
import {
  hasErrors,
  LIMITS,
  SMTP_PORTS,
  validateEmail,
  validateFromName,
  validateSmtpHost,
} from "@/lib/platform-validation";
import { cn } from "@/lib/utils";

import { FormField, TextInput } from "./form-field";

/** Sık kullanılan sunucular: tek tıkla sunucu, port ve güvenlik dolar */
const PRESETS = [
  {
    label: "Office 365",
    host: "smtp.office365.com",
    port: 587,
    security: "starttls",
  },
  {
    label: "Gmail / Google Workspace",
    host: "smtp.gmail.com",
    port: 587,
    security: "starttls",
  },
  { label: "Yandex", host: "smtp.yandex.com", port: 465, security: "ssl" },
] as const;

const selectClass =
  "h-10 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring";

/**
 * Firma sayfası > E-posta: firmanın bildirimlerinin (izin, talep, rapor)
 * gönderildiği mail hesabı. Şifre şifrelenerek saklanır ve hiçbir zaman ekrana
 * gelmez. Ayar yoksa firmadan e-posta gitmez (Akkaş sunucu ayarını kullanır).
 */
export function MailTab({
  tenant,
  currentUserEmail,
  onTenantChanged,
  onMessage,
}: {
  tenant: TenantSummary;
  currentUserEmail: string;
  onTenantChanged: (tenant: TenantSummary) => void;
  onMessage: (message: string) => void;
}) {
  const [mail, setMail] = useState<TenantMail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchTenantMail(tenant.id)
      .then(setMail)
      .catch((err) =>
        setError(
          err instanceof Error ? err.message : "Mail ayarı yüklenemedi.",
        ),
      );
  }, [tenant.id]);

  if (!mail) {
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

  return (
    <div className="flex flex-col gap-6">
      <StatusBanner mail={mail} />
      <MailForm
        key={mail.updatedAt ?? "yeni"}
        tenantId={tenant.id}
        mail={mail}
        onSaved={(result, message) => {
          setMail(result.mail);
          onTenantChanged(result.tenant);
          onMessage(message);
        }}
      />
      {mail.configured && (
        <TestMail tenantId={tenant.id} defaultTo={currentUserEmail} />
      )}
    </div>
  );
}

function StatusBanner({ mail }: { mail: TenantMail }) {
  if (mail.configured) {
    return (
      <div className="flex items-start gap-2.5 rounded-xl border border-border bg-secondary/40 px-4 py-3 text-sm">
        <CircleCheck
          className="mt-0.5 size-4 shrink-0 text-emerald-700"
          aria-hidden
        />
        <span>
          E-postalar <span className="font-semibold">{mail.fromName}</span> &lt;
          {mail.fromAddress}&gt; adresinden gidiyor.
          {mail.updatedAt && (
            <span className="text-muted-foreground">
              {" "}
              Son değişiklik: {new Date(mail.updatedAt).toLocaleString("tr-TR")}
            </span>
          )}
        </span>
      </div>
    );
  }
  if (mail.usesServer) {
    return (
      <div className="rounded-xl border border-border bg-secondary/40 px-4 py-3 text-sm">
        Firmanın kendi ayarı yok: e-postalar sunucudaki ortak hesaptan gidiyor.
        Kendi hesabını girerseniz o kullanılır.
      </div>
    );
  }
  return (
    <div className="rounded-xl border border-warning-border bg-warning-muted px-4 py-3 text-sm text-warning">
      <span className="font-semibold">Mail ayarı girilmedi:</span> bu firmadan
      e-posta gitmiyor (izin, talep, rapor bildirimleri). Bilgileri firmanın
      BT&apos;sinden alın.
    </div>
  );
}

/* ---------- Ayar formu ---------- */

function MailForm({
  tenantId,
  mail,
  onSaved,
}: {
  tenantId: number;
  mail: TenantMail;
  onSaved: (
    result: { mail: TenantMail; tenant: TenantSummary },
    message: string,
  ) => void;
}) {
  const [fromName, setFromName] = useState(mail.fromName ?? "");
  const [fromAddress, setFromAddress] = useState(mail.fromAddress ?? "");
  const [host, setHost] = useState(mail.host ?? "");
  const [port, setPort] = useState<number>(mail.port ?? 587);
  const [security, setSecurity] = useState<"ssl" | "starttls">(
    mail.security ?? "starttls",
  );
  const [auth, setAuth] = useState(
    mail.configured ? mail.username !== null : true,
  );
  const [username, setUsername] = useState(mail.username ?? "");
  const [password, setPassword] = useState("");
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);

  // Kullanıcı adı boşsa gönderen adres kullanılır
  const effectiveUsername = username.trim() || fromAddress.trim().toLowerCase();
  // Kayıtlı şifre, kullanıcı adı değişmedikçe korunur
  const keepsPassword = mail.hasPassword && mail.username === effectiveUsername;

  const localErrors: Record<string, string | null> = {
    fromName: validateFromName(fromName),
    fromAddress: validateEmail(fromAddress),
    host: validateSmtpHost(host),
    username:
      auth && username.trim() && username.trim().length > 200
        ? "Kullanıcı adı çok uzun."
        : null,
    password: auth && !password && !keepsPassword ? "Şifre zorunlu." : null,
  };
  const shown = (key: string) =>
    serverErrors[key] || (touched[key] ? localErrors[key] : null);
  const touch = (key: string) =>
    setTouched((current) => ({ ...current, [key]: true }));
  const edited = (key: string) =>
    setServerErrors((current) => ({ ...current, [key]: "" }));

  const dirty =
    !mail.configured ||
    fromName.trim() !== (mail.fromName ?? "") ||
    fromAddress.trim().toLowerCase() !== (mail.fromAddress ?? "") ||
    host.trim().toLowerCase() !== (mail.host ?? "") ||
    port !== mail.port ||
    security !== mail.security ||
    auth !== (mail.username !== null) ||
    (auth && effectiveUsername !== (mail.username ?? "")) ||
    password !== "";

  function applyPreset(preset: (typeof PRESETS)[number]) {
    setHost(preset.host);
    setPort(preset.port);
    setSecurity(preset.security);
    edited("host");
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setTouched({
      fromName: true,
      fromAddress: true,
      host: true,
      username: true,
      password: true,
    });
    if (hasErrors(localErrors)) return;
    setServerErrors({});
    setError(null);
    setBusy(true);
    try {
      const result = await saveTenantMail(tenantId, {
        host: host.trim(),
        port,
        security,
        auth,
        username: auth ? username.trim() || null : null,
        password: auth && password ? password : null,
        fromName: fromName.trim(),
        fromAddress: fromAddress.trim(),
      });
      onSaved(result, "Mail ayarı kaydedildi. Test maili göndererek deneyin.");
    } catch (err) {
      const fields = getFieldErrors(err);
      setServerErrors(fields);
      if (Object.keys(fields).length === 0)
        setError(err instanceof Error ? err.message : "Kaydedilemedi.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    setError(null);
    try {
      onSaved(await removeTenantMail(tenantId), "Mail ayarı silindi.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Silinemedi.");
    } finally {
      setBusy(false);
      setConfirmRemove(false);
    }
  }

  return (
    <form onSubmit={save} noValidate className="flex flex-col gap-5">
      {error && (
        <p
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </p>
      )}

      <fieldset className="flex flex-col gap-4">
        <legend className="mb-3 text-base font-semibold">Gönderen</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            id="mail-from-name"
            label="Gönderen adı"
            required
            error={shown("fromName")}
            hint="Çalışanların gelen kutusunda görünür."
          >
            <TextInput
              id="mail-from-name"
              value={fromName}
              maxLength={LIMITS.fromName.max}
              onChange={(event) => {
                setFromName(event.target.value);
                edited("fromName");
              }}
              onBlur={() => touch("fromName")}
              placeholder="ör. Loris İK"
              error={shown("fromName")}
              hasHint
            />
          </FormField>
          <FormField
            id="mail-from-address"
            label="Gönderen adresi"
            required
            error={shown("fromAddress")}
            hint="Firmanın gerçek bir posta kutusu olmalı."
          >
            <TextInput
              id="mail-from-address"
              type="email"
              inputMode="email"
              value={fromAddress}
              maxLength={LIMITS.email.max}
              onChange={(event) => {
                setFromAddress(event.target.value);
                edited("fromAddress");
              }}
              onBlur={() => touch("fromAddress")}
              placeholder="bildirim@firma.com"
              error={shown("fromAddress")}
              hasHint
            />
          </FormField>
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-4 border-t border-border pt-5">
        <legend className="sr-only">Mail sunucusu</legend>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-base font-semibold">Mail sunucusu (SMTP)</span>
          <span className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            Hazır ayar:
            {PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => applyPreset(preset)}
                className="rounded-md bg-secondary px-2 py-1 font-medium text-foreground hover:bg-secondary/70"
              >
                {preset.label}
              </button>
            ))}
          </span>
        </div>
        <div className="grid gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
          <FormField
            id="mail-host"
            label="Sunucu adresi"
            required
            error={shown("host")}
            hint="Firmanın BT'sinden alınır."
          >
            <TextInput
              id="mail-host"
              value={host}
              maxLength={LIMITS.smtpHost.max}
              onChange={(event) => {
                setHost(event.target.value.trim());
                edited("host");
              }}
              onBlur={() => touch("host")}
              placeholder="smtp.office365.com"
              autoCapitalize="none"
              spellCheck={false}
              error={shown("host")}
              hasHint
              className="font-mono"
            />
          </FormField>
          <FormField
            id="mail-port"
            label="Port"
            required
            error={serverErrors["port"] || null}
          >
            <select
              id="mail-port"
              value={port}
              onChange={(event) => {
                const next = Number(event.target.value);
                setPort(next);
                // 465 baştan şifreli; diğerleri STARTTLS
                setSecurity(next === 465 ? "ssl" : "starttls");
              }}
              className={selectClass}
            >
              {SMTP_PORTS.map((value) => (
                <option key={value} value={value}>
                  {value}
                  {value === 587 ? " (önerilen)" : ""}
                </option>
              ))}
            </select>
          </FormField>
          <FormField
            id="mail-security"
            label="Güvenlik"
            required
            error={serverErrors["security"] || null}
          >
            <select
              id="mail-security"
              value={security}
              onChange={(event) =>
                setSecurity(event.target.value as "ssl" | "starttls")
              }
              className={selectClass}
            >
              <option value="starttls">STARTTLS</option>
              <option value="ssl">SSL</option>
            </select>
          </FormField>
        </div>

        <label className="flex min-h-9 items-center gap-2.5 text-sm">
          <input
            type="checkbox"
            checked={auth}
            onChange={(event) => setAuth(event.target.checked)}
            className="size-4 accent-primary"
          />
          Sunucu kullanıcı adı ve şifre istiyor
        </label>

        {auth && (
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              id="mail-username"
              label="Kullanıcı adı"
              error={shown("username")}
              hint="Boş bırakılırsa gönderen adresi kullanılır."
            >
              <TextInput
                id="mail-username"
                value={username}
                maxLength={200}
                onChange={(event) => {
                  setUsername(event.target.value);
                  edited("username");
                }}
                onBlur={() => touch("username")}
                placeholder={fromAddress.trim() || "bildirim@firma.com"}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                error={shown("username")}
                hasHint
              />
            </FormField>
            <FormField
              id="mail-password"
              label="Şifre"
              required={!keepsPassword}
              error={shown("password")}
              hint={
                keepsPassword
                  ? "Kayıtlı şifre korunur; değiştirmek için yenisini yazın."
                  : "Şifrelenerek saklanır; kaydedildikten sonra bir daha gösterilmez."
              }
            >
              <TextInput
                id="mail-password"
                type="password"
                value={password}
                maxLength={LIMITS.password.max}
                onChange={(event) => {
                  setPassword(event.target.value);
                  edited("password");
                }}
                onBlur={() => touch("password")}
                placeholder={keepsPassword ? "••••••••" : ""}
                autoComplete="new-password"
                error={shown("password")}
                hasHint
              />
            </FormField>
          </div>
        )}
        <p className="text-xs text-muted-foreground">
          Office 365 kullanılıyorsa firmanın BT&apos;sinin bu hesap için “SMTP
          AUTH”u açması gerekir.
        </p>
      </fieldset>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
        <div>
          {mail.configured &&
            (confirmRemove ? (
              <span className="inline-flex flex-wrap items-center gap-2 text-sm">
                Ayar silinsin mi? Bu firmadan e-posta gitmez.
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
                  Sil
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
                Ayarı sil
              </Button>
            ))}
        </div>
        <Button
          type="submit"
          className="h-10 px-5 font-semibold"
          disabled={busy || !dirty}
        >
          {busy ? "Kaydediliyor…" : "Kaydet"}
        </Button>
      </div>
    </form>
  );
}

/* ---------- Test maili ---------- */

function TestMail({
  tenantId,
  defaultTo,
}: {
  tenantId: number;
  defaultTo: string;
}) {
  const [to, setTo] = useState(defaultTo);
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(
    null,
  );

  const localError = validateEmail(to);

  async function send(event: React.FormEvent) {
    event.preventDefault();
    setTouched(true);
    if (localError) return;
    setBusy(true);
    setResult(null);
    try {
      await sendTenantTestMail(tenantId, to.trim());
      setResult({
        ok: true,
        text: `Gönderildi → ${to.trim()}. Gelen kutusunu ve gereksiz klasörünü kontrol edin.`,
      });
    } catch (err) {
      setResult({
        ok: false,
        text: err instanceof Error ? err.message : "Gönderilemedi.",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={send}
      noValidate
      className="flex flex-col gap-3 rounded-xl border border-border bg-secondary/30 p-4"
    >
      <div>
        <h3 className="text-base font-semibold">Test maili</h3>
        <p className="text-sm text-muted-foreground">
          Kayıtlı ayarla bir deneme e-postası gönderir.
        </p>
      </div>
      <div className="flex flex-wrap items-start gap-2">
        <FormField
          id="mail-test-to"
          label="Alıcı"
          required
          error={touched ? localError : null}
          className="min-w-64 flex-1"
        >
          <TextInput
            id="mail-test-to"
            type="email"
            inputMode="email"
            value={to}
            maxLength={LIMITS.email.max}
            onChange={(event) => {
              setTo(event.target.value);
              setResult(null);
            }}
            onBlur={() => setTouched(true)}
            error={touched ? localError : null}
          />
        </FormField>
        <Button
          type="submit"
          variant="outline"
          className="mt-7 h-10 px-4 font-semibold"
          disabled={busy}
        >
          <Send aria-hidden />
          {busy ? "Gönderiliyor…" : "Gönder"}
        </Button>
      </div>
      {result && (
        <p
          role={result.ok ? "status" : "alert"}
          className={cn(
            "rounded-lg px-3 py-2 text-sm",
            result.ok
              ? "bg-emerald-50 text-emerald-800"
              : "bg-destructive/10 text-destructive",
          )}
        >
          {result.text}
        </p>
      )}
    </form>
  );
}
