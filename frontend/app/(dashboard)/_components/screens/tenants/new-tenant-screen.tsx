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
import {
  LIMITS,
  validateEmail,
  validatePersonName,
  validateSlug,
  validateTenantName,
} from "@/lib/platform-validation";
import { cn } from "@/lib/utils";

import { hasPermission } from "@/app/(dashboard)/_lib/permissions";
import { FormField, TextInput } from "./form-field";
import { MenuPreview } from "./menu-preview";

const STEPS = ["Firma bilgisi", "Modüller", "İlk yönetici", "Özet"] as const;

type FieldKey = "name" | "slug" | "firstName" | "lastName" | "email";

/** Alanın hangi adımda olduğu (hata olunca o adıma dönülür) */
const STEP_OF: Record<FieldKey, number> = {
  name: 0,
  slug: 0,
  firstName: 2,
  lastName: 2,
  email: 2,
};

/** Sunucunun alan adları → formdaki alanlar */
const SERVER_FIELD: Record<string, FieldKey> = {
  name: "name",
  slug: "slug",
  "admin.firstName": "firstName",
  "admin.lastName": "lastName",
  "admin.email": "email",
};

/**
 * Yeni firma: adım adım. Adımlar istenen sırayla açılır; her alan yazarken
 * kontrol edilir, hata alanın altında görünür. "Firmayı aç" ancak bütün
 * alanlar doğruysa açılır. Roller, başlangıç listeleri ve ÇSYS QR kodları
 * da kendiliğinden kurulur; logo, KVKK ve e-posta firmanın sayfasından girilir.
 */
export function NewTenantScreen() {
  const user = useSessionUser();
  const allowed = hasPermission(user, "tenants:manage");
  const router = useRouter();

  const [options, setOptions] = useState<ModuleOption[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [step, setStep] = useState(0);
  const [values, setValues] = useState<Record<FieldKey, string>>({
    name: "",
    slug: "",
    firstName: "",
    lastName: "",
    email: "",
  });
  /** Kısa ad elle değiştirildiyse addan otomatik üretilmez */
  const [slugEdited, setSlugEdited] = useState(false);
  const [modules, setModules] = useState<string[]>([]);
  /** Hatası gösterilecek alanlar (alandan çıkınca ya da adımdan ayrılınca) */
  const [touched, setTouched] = useState<Partial<Record<FieldKey, boolean>>>(
    {},
  );
  /** Açılmış adımlar (tik ve uyarı yalnız bunlarda) */
  const [visited, setVisited] = useState<boolean[]>([
    true,
    false,
    false,
    false,
  ]);
  /** Sunucunun döndüğü hatalar (alan değişince silinir) */
  const [serverErrors, setServerErrors] = useState<
    Partial<Record<FieldKey, string>>
  >({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!allowed) return;
    fetchTenants()
      .then((result) => setOptions(result.modules))
      .catch((err) =>
        setLoadError(
          err instanceof Error ? err.message : "Modüller yüklenemedi.",
        ),
      );
  }, [allowed]);

  if (!allowed) {
    return (
      <div className="rounded-2xl border border-border bg-card px-6 py-16 text-center text-sm text-muted-foreground">
        Bu sayfa için “Firmaları yönet” yetkisi gerekiyor.
      </div>
    );
  }

  const fieldErrors: Record<FieldKey, string | null> = {
    name: serverErrors.name ?? validateTenantName(values.name),
    slug: serverErrors.slug ?? validateSlug(values.slug),
    firstName:
      serverErrors.firstName ?? validatePersonName("Ad")(values.firstName),
    lastName:
      serverErrors.lastName ?? validatePersonName("Soyad")(values.lastName),
    email: serverErrors.email ?? validateEmail(values.email),
  };
  const shownError = (key: FieldKey) =>
    touched[key] || serverErrors[key] ? fieldErrors[key] : null;
  const stepFields = (index: number) =>
    (Object.keys(STEP_OF) as FieldKey[]).filter(
      (key) => STEP_OF[key] === index,
    );
  const stepValid = (index: number) =>
    stepFields(index).every((key) => !fieldErrors[key]);
  const allValid = STEPS.every((_, index) => stepValid(index));
  const names = new Map(
    (options ?? []).map((option) => [option.code, option.name]),
  );

  function set(key: FieldKey, value: string) {
    setValues((current) => ({
      ...current,
      [key]: value,
      // Kısa ad elle değiştirilmediyse addan üretilir
      ...(key === "name" && !slugEdited ? { slug: suggestSlug(value) } : {}),
    }));
    setServerErrors((current) => ({
      ...current,
      [key]: undefined,
      ...(key === "name" ? { slug: undefined } : {}),
    }));
  }

  const touch = (key: FieldKey) =>
    setTouched((current) => ({ ...current, [key]: true }));

  function goTo(index: number) {
    if (index === step) return;
    // Ayrılan adımın alanlarının hatası artık görünsün
    setTouched((current) => ({
      ...current,
      ...Object.fromEntries(stepFields(step).map((key) => [key, true])),
    }));
    setSubmitError(null);
    setStep(index);
    setVisited((current) => current.map((value, i) => value || i === index));
  }

  async function submit() {
    setTouched({
      name: true,
      slug: true,
      firstName: true,
      lastName: true,
      email: true,
    });
    if (!allValid) return;
    setSubmitError(null);
    setIsSaving(true);
    try {
      const ordered = (options ?? [])
        .map((option) => option.code)
        .filter((code) => modules.includes(code));
      const result = await createTenant({
        name: values.name.trim(),
        slug: values.slug,
        modules: ordered,
        admin: {
          firstName: values.firstName.trim(),
          lastName: values.lastName.trim(),
          email: values.email.trim(),
        },
      });
      router.push(`/firmalar/${result.tenant.id}`);
    } catch (err) {
      const fromServer = getFieldErrors(err);
      const mapped: Partial<Record<FieldKey, string>> = {};
      for (const [field, message] of Object.entries(fromServer)) {
        const key = SERVER_FIELD[field];
        if (key) mapped[key] = message;
      }
      setServerErrors(mapped);
      const first = (Object.keys(mapped) as FieldKey[])[0];
      if (first) {
        setStep(STEP_OF[first]);
        setSubmitError(null);
      } else {
        setSubmitError(err instanceof Error ? err.message : "Firma açılamadı.");
      }
      setIsSaving(false);
    }
  }

  /** Özet'te gösterilen eksikler: adım ve hata mesajı */
  const problems = (Object.keys(fieldErrors) as FieldKey[])
    .filter((key) => fieldErrors[key])
    .map((key) => ({ key, step: STEP_OF[key], message: fieldErrors[key]! }));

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
          const isSummary = index === STEPS.length - 1;
          const done =
            !current && !isSummary && visited[index] && stepValid(index);
          const warn =
            !current && !isSummary && visited[index] && !stepValid(index);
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
                    : "text-muted-foreground hover:bg-secondary/60",
                  (done || warn) && "text-foreground",
                )}
              >
                <span
                  className={cn(
                    "flex size-6 items-center justify-center rounded-full text-xs font-semibold",
                    current && "bg-primary text-primary-foreground",
                    done && "bg-ring text-white",
                    warn && "bg-destructive text-white",
                    !current &&
                      !done &&
                      !warn &&
                      "border border-input text-muted-foreground",
                  )}
                >
                  {done ? (
                    <Check className="size-3.5" aria-hidden />
                  ) : warn ? (
                    "!"
                  ) : (
                    index + 1
                  )}
                </span>
                {label}
                {warn && <span className="sr-only"> (eksik)</span>}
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

          {submitError && (
            <p
              role="alert"
              className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
            >
              {submitError}
            </p>
          )}

          {step === 0 && (
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                id="tenant-name"
                label="Firma adı"
                required
                error={shownError("name")}
                hint="Menüde, e-postalarda ve çıktılarda görünür."
              >
                <TextInput
                  id="tenant-name"
                  value={values.name}
                  maxLength={LIMITS.tenantName.max}
                  onChange={(event) => set("name", event.target.value)}
                  onBlur={() => touch("name")}
                  placeholder="ör. Loris"
                  error={shownError("name")}
                  hasHint
                  autoFocus
                />
              </FormField>
              <FormField
                id="tenant-slug"
                label="Kısa ad"
                required
                error={shownError("slug")}
                hint="Küçük harf, rakam ve tire. Firmanın sabit kimliği; sonradan değişmez."
              >
                <TextInput
                  id="tenant-slug"
                  value={values.slug}
                  maxLength={LIMITS.slug.max}
                  onChange={(event) => {
                    setSlugEdited(true);
                    set(
                      "slug",
                      event.target.value
                        .toLowerCase()
                        .replace(/[^a-z0-9-]/g, ""),
                    );
                  }}
                  onBlur={() => touch("slug")}
                  placeholder="ör. loris"
                  error={shownError("slug")}
                  hasHint
                  className="font-mono"
                />
              </FormField>
            </div>
          )}

          {step === 1 && (
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-muted-foreground">
                  Sözleşmedeki modülleri seçin. Ana sayfa ve Yetkilendirme her
                  firmada açıktır; modüller sonradan da değiştirilebilir.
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
              {loadError ? (
                <p role="alert" className="text-sm text-destructive">
                  {loadError}
                </p>
              ) : !options ? (
                <p className="text-sm text-muted-foreground">Yükleniyor…</p>
              ) : (
                <fieldset className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                  <legend className="sr-only">Modüller</legend>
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
                </fieldset>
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
                <FormField
                  id="admin-first"
                  label="Ad"
                  required
                  error={shownError("firstName")}
                >
                  <TextInput
                    id="admin-first"
                    value={values.firstName}
                    maxLength={LIMITS.personName.max}
                    onChange={(event) => set("firstName", event.target.value)}
                    onBlur={() => touch("firstName")}
                    autoComplete="off"
                    error={shownError("firstName")}
                  />
                </FormField>
                <FormField
                  id="admin-last"
                  label="Soyad"
                  required
                  error={shownError("lastName")}
                >
                  <TextInput
                    id="admin-last"
                    value={values.lastName}
                    maxLength={LIMITS.personName.max}
                    onChange={(event) => set("lastName", event.target.value)}
                    onBlur={() => touch("lastName")}
                    autoComplete="off"
                    error={shownError("lastName")}
                  />
                </FormField>
              </div>
              <FormField
                id="admin-email"
                label="E-posta"
                required
                error={shownError("email")}
                hint="Girişte kullanılır. Her kişinin e-postası bütün firmalarda tek olmalı."
              >
                <TextInput
                  id="admin-email"
                  type="email"
                  inputMode="email"
                  autoComplete="off"
                  value={values.email}
                  maxLength={LIMITS.email.max}
                  onChange={(event) => set("email", event.target.value)}
                  onBlur={() => touch("email")}
                  placeholder="ad.soyad@firma.com"
                  error={shownError("email")}
                  hasHint
                />
              </FormField>
            </div>
          )}

          {step === 3 && (
            <div className="flex flex-col gap-4 text-sm">
              {problems.length > 0 && (
                <div className="flex flex-col gap-1.5 rounded-xl border border-warning-border bg-warning-muted px-4 py-3 text-warning">
                  <span className="font-semibold">
                    Firmayı açmadan önce düzeltin:
                  </span>
                  <ul className="flex flex-col gap-1">
                    {problems.map((problem) => (
                      <li key={problem.key}>
                        <button
                          type="button"
                          onClick={() => goTo(problem.step)}
                          className="text-left underline underline-offset-2"
                        >
                          {STEPS[problem.step]}: {problem.message}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-[160px_minmax(0,1fr)_auto]">
                <dt className="text-muted-foreground">Firma</dt>
                <dd className="font-medium">
                  {values.name.trim() || "–"} ·{" "}
                  <span className="font-mono font-normal">
                    {values.slug || "–"}
                  </span>
                </dd>
                <EditLink
                  onClick={() => goTo(0)}
                  label="Firma bilgisini düzenle"
                />
                <dt className="text-muted-foreground">Modüller</dt>
                <dd>
                  {modules.length === 0
                    ? "Seçilmedi"
                    : modules.map((code) => names.get(code) ?? code).join(", ")}
                </dd>
                <EditLink onClick={() => goTo(1)} label="Modülleri düzenle" />
                <dt className="text-muted-foreground">İlk yönetici</dt>
                <dd>
                  {`${values.firstName.trim()} ${values.lastName.trim()}`.trim() ||
                    "–"}{" "}
                  · {values.email.trim() || "–"}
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
                disabled={isSaving || !allValid}
                onClick={submit}
              >
                {isSaving ? "Açılıyor…" : "Firmayı aç"}
              </Button>
            )}
          </div>
        </section>

        <div className="flex w-full flex-col gap-4 sm:w-72">
          <aside
            aria-label="Özet"
            className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5 text-sm"
          >
            <h2 className="text-base font-semibold">Özet</h2>
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-2">
              <dt className="text-muted-foreground">Firma</dt>
              <dd className="font-medium break-words">
                {values.name.trim() || "–"}
              </dd>
              <dt className="text-muted-foreground">Kısa ad</dt>
              <dd className="font-mono">{values.slug || "–"}</dd>
              <dt className="text-muted-foreground">Modüller</dt>
              <dd>{modules.length > 0 ? `${modules.length} modül` : "–"}</dd>
              <dt className="text-muted-foreground">Yönetici</dt>
              <dd className="break-words">{values.email.trim() || "–"}</dd>
            </dl>
          </aside>

          {/* Seçilen modüllere göre firmanın yöneticisinin menüsü; her adımda görünür */}
          {options && (
            <MenuPreview
              tenantName={values.name.trim()}
              options={options}
              selected={modules}
              className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5"
            />
          )}
        </div>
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
