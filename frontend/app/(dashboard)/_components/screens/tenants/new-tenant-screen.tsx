"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check } from "lucide-react";

import { useSessionUser } from "@/components/auth/route-guard";
import { Button } from "@/components/ui/button";
import { getFieldErrors } from "@/lib/api";
import {
  createTenant,
  fetchTenants,
  suggestSlug,
  type ModuleOption,
} from "@/lib/platform";
import { cn } from "@/lib/utils";

import { hasPermission } from "@/app/(dashboard)/_lib/permissions";
import { ErrorNote, Field, fieldClass } from "../offers/offer-ui";

const STEPS = ["Firma bilgisi", "Modüller", "İlk yönetici", "Özet"] as const;

/**
 * Yeni firma: adım adım. Firma, modüller ve ilk yönetici girilir; "Firmayı aç"
 * denince roller, başlangıç listeleri ve ÇSYS QR kodları da kendiliğinden kurulur.
 * Logo, KVKK ve e-posta sonra firmanın sayfasındaki sekmelerden tamamlanır.
 */
export function NewTenantScreen() {
  const user = useSessionUser();
  const allowed = hasPermission(user, "tenants:manage");
  const router = useRouter();

  const [options, setOptions] = useState<ModuleOption[] | null>(null);
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  /** Kısa ad elle değiştirildiyse addan otomatik üretilmez */
  const [slugEdited, setSlugEdited] = useState(false);
  const [modules, setModules] = useState<string[]>([]);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  /** Açılmış adımlar: tik yalnız görülen ve doldurulan adıma konur */
  const [touched, setTouched] = useState<boolean[]>([
    true,
    false,
    false,
    false,
  ]);

  useEffect(() => {
    if (!allowed) return;
    fetchTenants()
      .then((result) => setOptions(result.modules))
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Modüller yüklenemedi."),
      );
  }, [allowed]);

  if (!allowed) {
    return (
      <div className="rounded-2xl border border-border bg-card px-6 py-16 text-center text-sm text-muted-foreground">
        Bu sayfa için “Firmaları yönet” yetkisi gerekiyor.
      </div>
    );
  }

  const names = new Map(
    (options ?? []).map((option) => [option.code, option.name]),
  );
  const emailLooksValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const valid = [
    name.trim().length >= 2 && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug),
    true,
    firstName.trim() !== "" && lastName.trim() !== "" && emailLooksValid,
    true,
  ];
  /** Eksik adımlar (Özet'te gösterilir; hepsi tamamlanınca firma açılabilir) */
  const missing = STEPS.map((label, index) => ({ label, index })).filter(
    ({ index }) => !valid[index],
  );

  function goTo(index: number) {
    if (index === step) return;
    setError(null);
    setStep(index);
    setTouched((current) => current.map((value, i) => value || i === index));
  }

  async function submit() {
    setErrors({});
    setError(null);
    setIsSaving(true);
    try {
      const ordered = (options ?? [])
        .map((option) => option.code)
        .filter((code) => modules.includes(code));
      const result = await createTenant({
        name: name.trim(),
        slug,
        modules: ordered,
        admin: {
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          email: email.trim(),
        },
      });
      router.push(`/firmalar/${result.tenant.id}`);
    } catch (err) {
      const fieldErrors = getFieldErrors(err);
      setErrors(fieldErrors);
      setError(err instanceof Error ? err.message : "Firma açılamadı.");
      // Hatalı alanın olduğu adıma dön
      if (fieldErrors["name"] || fieldErrors["slug"]) setStep(0);
      else if (Object.keys(fieldErrors).some((key) => key.startsWith("admin.")))
        setStep(2);
      setIsSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <Link
        href="/firmalar"
        className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Firmalar
      </Link>
      <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
        Yeni firma
      </h1>

      <ol
        aria-label="Adımlar"
        className="flex flex-wrap gap-x-4 gap-y-2 rounded-2xl border border-border bg-card px-4 py-3"
      >
        {STEPS.map((label, index) => {
          const current = index === step;
          // Tamamlanan adım tik alır (Özet hariç); adımlar istenen sırayla açılır
          const done =
            !current &&
            index < STEPS.length - 1 &&
            valid[index] &&
            touched[index];
          return (
            <li key={label}>
              <button
                type="button"
                aria-current={current ? "step" : undefined}
                onClick={() => goTo(index)}
                className={cn(
                  "flex min-h-9 items-center gap-2 rounded-lg px-1.5 text-sm",
                  current
                    ? "font-semibold text-foreground"
                    : done
                      ? "text-foreground"
                      : "text-muted-foreground",
                  !current && "hover:bg-secondary/60",
                )}
              >
                <span
                  className={cn(
                    "flex size-6 items-center justify-center rounded-full text-xs font-semibold",
                    done && "bg-ring text-white",
                    current && "bg-primary text-primary-foreground",
                    !done &&
                      !current &&
                      "border border-input text-muted-foreground",
                  )}
                >
                  {done ? (
                    <Check className="size-3.5" aria-hidden />
                  ) : (
                    index + 1
                  )}
                </span>
                {label}
              </button>
            </li>
          );
        })}
      </ol>

      <div className="flex flex-wrap items-start gap-5">
        <section className="flex min-w-0 flex-[999_1_480px] flex-col gap-5 rounded-2xl border border-border bg-card p-5 sm:p-6">
          <div>
            <p className="text-sm text-muted-foreground">
              Adım {step + 1} / {STEPS.length}
            </p>
            <h2 className="text-lg font-semibold">{STEPS[step]}</h2>
          </div>

          {error && <ErrorNote>{error}</ErrorNote>}

          {step === 0 && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                id="tenant-name"
                label="Firma adı"
                required
                error={errors["name"]}
                hint="Menüde ve e-postalarda görünür."
              >
                <input
                  id="tenant-name"
                  value={name}
                  onChange={(event) => {
                    setName(event.target.value);
                    if (!slugEdited) setSlug(suggestSlug(event.target.value));
                  }}
                  placeholder="ör. Loris"
                  className={cn(fieldClass, "h-10 border-input")}
                />
              </Field>
              <Field
                id="tenant-slug"
                label="Kısa ad"
                required
                error={errors["slug"]}
                hint="Küçük harf, rakam ve tire. Sonradan değişmez."
              >
                <input
                  id="tenant-slug"
                  value={slug}
                  onChange={(event) => {
                    setSlugEdited(true);
                    setSlug(
                      event.target.value
                        .toLowerCase()
                        .replace(/[^a-z0-9-]/g, ""),
                    );
                  }}
                  placeholder="ör. loris"
                  className={cn(fieldClass, "h-10 border-input font-mono")}
                />
              </Field>
            </div>
          )}

          {step === 1 && (
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-muted-foreground">
                  Sözleşmedeki modülleri seçin. Ana sayfa ve Yetkilendirme her
                  firmada açıktır.
                </p>
                {options && (
                  <button
                    type="button"
                    onClick={() =>
                      setModules(
                        modules.length === options.length
                          ? []
                          : options.map((option) => option.code),
                      )
                    }
                    className="text-sm font-medium text-primary hover:underline"
                  >
                    {modules.length === options.length
                      ? "Hiçbirini seçme"
                      : "Hepsini seç"}
                  </button>
                )}
              </div>
              {!options ? (
                <p className="text-sm text-muted-foreground">Yükleniyor…</p>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                  {options.map((option) => {
                    const checked = modules.includes(option.code);
                    return (
                      <label
                        key={option.code}
                        className={cn(
                          "flex min-h-12 items-center gap-3 rounded-xl border border-border px-3 text-sm hover:bg-secondary/40",
                          checked && "bg-secondary/40",
                        )}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(event) =>
                            setModules((current) =>
                              event.target.checked
                                ? [...current, option.code]
                                : current.filter(
                                    (code) => code !== option.code,
                                  ),
                            )
                          }
                          className="size-4 accent-primary"
                        />
                        {option.name}
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {step === 2 && (
            <div className="flex flex-col gap-4">
              <p className="text-sm text-muted-foreground">
                Firmanın her şeyini yönetecek kişi (Admin). Başlangıç şifresiyle
                açılır, ilk girişte şifresini değiştirir.
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  id="admin-first"
                  label="Ad"
                  required
                  error={errors["admin.firstName"]}
                >
                  <input
                    id="admin-first"
                    value={firstName}
                    onChange={(event) => setFirstName(event.target.value)}
                    className={cn(fieldClass, "h-10 border-input")}
                  />
                </Field>
                <Field
                  id="admin-last"
                  label="Soyad"
                  required
                  error={errors["admin.lastName"]}
                >
                  <input
                    id="admin-last"
                    value={lastName}
                    onChange={(event) => setLastName(event.target.value)}
                    className={cn(fieldClass, "h-10 border-input")}
                  />
                </Field>
              </div>
              <Field
                id="admin-email"
                label="E-posta"
                required
                error={errors["admin.email"]}
                hint="Girişte kullanılır. Başka bir firmada kayıtlı olmamalı."
              >
                <input
                  id="admin-email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="ad.soyad@firma.com"
                  className={cn(fieldClass, "h-10 border-input")}
                />
              </Field>
            </div>
          )}

          {step === 3 && (
            <div className="flex flex-col gap-4 text-sm">
              {missing.length > 0 && (
                <div className="flex flex-col gap-1.5 rounded-xl border border-warning-border bg-warning-muted px-4 py-3 text-warning">
                  <span className="font-semibold">
                    Firmayı açmadan önce tamamlayın:
                  </span>
                  {missing.map((item) => (
                    <button
                      key={item.index}
                      type="button"
                      onClick={() => goTo(item.index)}
                      className="w-fit text-left underline underline-offset-2"
                    >
                      {item.label}
                      {item.index === 0
                        ? " (firma adı ve kısa ad)"
                        : " (ad, soyad ve geçerli bir e-posta)"}
                    </button>
                  ))}
                </div>
              )}
              <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-[160px_minmax(0,1fr)_auto]">
                <dt className="text-muted-foreground">Firma</dt>
                <dd className="font-medium">
                  {name.trim()} ·{" "}
                  <span className="font-mono font-normal">{slug}</span>
                </dd>
                <EditLink
                  onClick={() => goTo(0)}
                  label="Firma bilgisini düzenle"
                />
                <dt className="text-muted-foreground">Modüller</dt>
                <dd>
                  {modules.length === 0
                    ? "Yok"
                    : modules.map((code) => names.get(code) ?? code).join(", ")}
                </dd>
                <EditLink onClick={() => goTo(1)} label="Modülleri düzenle" />
                <dt className="text-muted-foreground">İlk yönetici</dt>
                <dd>
                  {firstName.trim()} {lastName.trim()} · {email.trim()}
                </dd>
                <EditLink
                  onClick={() => goTo(2)}
                  label="İlk yöneticiyi düzenle"
                />
              </dl>
              <p className="rounded-xl bg-secondary/50 px-4 py-3 text-muted-foreground">
                Açılınca kendiliğinden kurulur: Admin ve Çalışan rolleri,
                ziyaret amaçları, kargo firmaları, paket türleri, demirbaş
                kategorileri ve ÇSYS QR kodları. Logo, KVKK ve e-posta ayarını
                firmanın sayfasından tamamlarsınız.
              </p>
            </div>
          )}

          <div className="flex flex-wrap justify-between gap-2 border-t border-border pt-4">
            <Button
              type="button"
              variant="outline"
              className="h-10 px-4"
              disabled={step === 0 || isSaving}
              onClick={() => goTo(step - 1)}
            >
              Geri
            </Button>
            {step < STEPS.length - 1 ? (
              <Button
                type="button"
                className="h-10 px-5 font-semibold"
                onClick={() => goTo(step + 1)}
              >
                Devam: {STEPS[step + 1]}
              </Button>
            ) : (
              <Button
                type="button"
                className="h-10 px-5 font-semibold"
                disabled={isSaving || missing.length > 0}
                onClick={submit}
              >
                {isSaving ? "Açılıyor…" : "Firmayı aç"}
              </Button>
            )}
          </div>
        </section>

        <aside
          aria-label="Özet"
          className="flex w-full flex-col gap-3 rounded-2xl border border-border bg-card p-5 text-sm sm:w-72"
        >
          <h2 className="text-base font-semibold">Özet</h2>
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-2">
            <dt className="text-muted-foreground">Firma</dt>
            <dd className="font-medium">{name.trim() || "–"}</dd>
            <dt className="text-muted-foreground">Kısa ad</dt>
            <dd className="font-mono">{slug || "–"}</dd>
            <dt className="text-muted-foreground">Modüller</dt>
            <dd>{modules.length > 0 ? `${modules.length} modül` : "–"}</dd>
            <dt className="text-muted-foreground">Yönetici</dt>
            <dd className="break-words">{email.trim() || "–"}</dd>
          </dl>
        </aside>
      </div>
    </div>
  );
}

function EditLink({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <dd>
      <button
        type="button"
        onClick={onClick}
        aria-label={label}
        className="text-sm font-medium text-primary hover:underline"
      >
        Düzenle
      </button>
    </dd>
  );
}
