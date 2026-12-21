"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronUp, FileText } from "lucide-react";

import { Button } from "@/components/ui/button";
import { getFieldErrors } from "@/lib/api";
import {
  fetchTenantKvkk,
  publishTenantDisclosure,
  updateTenantKvkk,
  type TenantKvkk,
  type TenantSummary,
} from "@/lib/platform";
import { cn } from "@/lib/utils";

import { DisclosureBody } from "../../disclosure";

const DEFAULT_TITLE =
  "Kişisel Verilerin Korunması Kanunu Kapsamında Personel Aydınlatma Metni";

const SOURCE_LABEL: Record<NonNullable<TenantKvkk["source"]>, string> = {
  own: "Firmanın kendi metni",
  platform: "Akkaş'ın metni",
  template: "Koqpit şablon metni (aşağıdaki bilgilerle doldurulmuş)",
};

const inputClass =
  "w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring";

/**
 * Firma sayfası > KVKK: çalışanların ilk girişte okuyup onayladığı aydınlatma
 * metni. Firmanın kendi metni yoksa Koqpit şablonu, veri sorumlusu bilgileriyle
 * doldurularak gösterilir. Yeni metin yeni sürüm olur; çalışanlar yeniden okur.
 */
export function KvkkTab({
  tenant,
  onTenantChanged,
  onMessage,
}: {
  tenant: TenantSummary;
  onTenantChanged: (tenant: TenantSummary) => void;
  onMessage: (message: string) => void;
}) {
  const [kvkk, setKvkk] = useState<TenantKvkk | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showText, setShowText] = useState(false);
  const [showUpload, setShowUpload] = useState(false);

  useEffect(() => {
    fetchTenantKvkk(tenant.id)
      .then(setKvkk)
      .catch((err) =>
        setError(
          err instanceof Error ? err.message : "KVKK bilgileri yüklenemedi.",
        ),
      );
  }, [tenant.id]);

  if (!kvkk) {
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

  function applied(
    result: { kvkk: TenantKvkk; tenant: TenantSummary },
    message: string,
  ) {
    setKvkk(result.kvkk);
    onTenantChanged(result.tenant);
    onMessage(message);
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Gösterilen metin */}
      <section className="flex flex-col gap-3">
        <div
          className={cn(
            "flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3",
            kvkk.source
              ? "border-border bg-secondary/40"
              : "border-warning-border bg-warning-muted",
          )}
        >
          <div className="flex flex-col gap-0.5 text-sm">
            <span className="text-xs text-muted-foreground">
              Çalışanlara gösterilen
            </span>
            {kvkk.source && kvkk.shown ? (
              <span className="font-semibold">
                {SOURCE_LABEL[kvkk.source]}{" "}
                <span className="font-normal text-muted-foreground">
                  · sürüm {kvkk.shown.version}
                </span>
              </span>
            ) : (
              <span className="font-semibold text-warning">
                Yok: bilgiler eksik olduğu için aydınlatma penceresi açılmıyor.
              </span>
            )}
          </div>
          {kvkk.shown && (
            <Button
              type="button"
              variant="outline"
              className="h-9 px-3"
              onClick={() => setShowText((value) => !value)}
            >
              {showText ? (
                <ChevronUp aria-hidden />
              ) : (
                <ChevronDown aria-hidden />
              )}
              {showText ? "Metni gizle" : "Metni görüntüle"}
            </Button>
          )}
        </div>
        {showText && kvkk.shown && (
          <div className="max-h-96 overflow-y-auto rounded-xl border border-border px-5 py-4">
            <h3 className="mb-3 text-base font-semibold">{kvkk.shown.title}</h3>
            <DisclosureBody text={kvkk.shown.body} />
          </div>
        )}
      </section>

      {/* Veri sorumlusu bilgileri (şablon metin için) */}
      {!tenant.isPlatform && (
        <InfoForm
          key={`${kvkk.legalName}|${kvkk.legalAddress}|${kvkk.kvkkEmail}`}
          tenantId={tenant.id}
          kvkk={kvkk}
          onSaved={(result) => applied(result, "KVKK bilgileri kaydedildi.")}
        />
      )}

      {/* Firmanın kendi metni */}
      <section className="flex flex-col gap-3 border-t border-border pt-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold">Firmanın kendi metni</h3>
            <p className="text-sm text-muted-foreground">
              Firma avukatının hazırladığı metni gönderirse buradan yayınlayın;
              şablonun yerine geçer.
            </p>
          </div>
          {!showUpload && (
            <Button
              type="button"
              variant="outline"
              className="h-9 px-3"
              onClick={() => setShowUpload(true)}
            >
              <FileText aria-hidden />
              {kvkk.ownVersions.length > 0
                ? "Yeni sürüm yayınla"
                : "Kendi metnini yayınla"}
            </Button>
          )}
        </div>

        {showUpload && (
          <PublishForm
            tenantId={tenant.id}
            onCancel={() => setShowUpload(false)}
            onPublished={(result) => {
              setShowUpload(false);
              applied(
                result,
                "Metin yayınlandı. Çalışanlar bir sonraki girişte yeni metni okuyacak.",
              );
            }}
          />
        )}

        {kvkk.ownVersions.length > 0 && (
          <ul className="flex flex-col divide-y divide-border rounded-xl border border-border text-sm">
            {kvkk.ownVersions.map((item, index) => (
              <li
                key={item.version}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5"
              >
                <span className="font-mono text-xs">{item.version}</span>
                <span className="min-w-0 flex-1 truncate">{item.title}</span>
                <span className="text-xs text-muted-foreground">
                  {new Date(item.createdAt).toLocaleString("tr-TR")}
                  {index === 0 && " · gösterilen"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/* ---------- Veri sorumlusu bilgileri ---------- */

function InfoForm({
  tenantId,
  kvkk,
  onSaved,
}: {
  tenantId: number;
  kvkk: TenantKvkk;
  onSaved: (result: { kvkk: TenantKvkk; tenant: TenantSummary }) => void;
}) {
  const [legalName, setLegalName] = useState(kvkk.legalName ?? "");
  const [legalAddress, setLegalAddress] = useState(kvkk.legalAddress ?? "");
  const [kvkkEmail, setKvkkEmail] = useState(kvkk.kvkkEmail ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const dirty =
    legalName.trim() !== (kvkk.legalName ?? "") ||
    legalAddress.trim() !== (kvkk.legalAddress ?? "") ||
    kvkkEmail.trim() !== (kvkk.kvkkEmail ?? "");

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setErrors({});
    setError(null);
    setBusy(true);
    try {
      onSaved(
        await updateTenantKvkk(tenantId, {
          legalName: legalName.trim(),
          legalAddress: legalAddress.trim(),
          kvkkEmail: kvkkEmail.trim(),
        }),
      );
    } catch (err) {
      setErrors(getFieldErrors(err));
      setError(err instanceof Error ? err.message : "Kaydedilemedi.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={save}
      noValidate
      className="flex flex-col gap-3 border-t border-border pt-5"
    >
      <div>
        <h3 className="text-base font-semibold">Veri sorumlusu bilgileri</h3>
        <p className="text-sm text-muted-foreground">
          Firmanın kendi metni yoksa şablon metin bu bilgilerle doldurulur.
          Değişince çalışanlar metni yeniden okur.
        </p>
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        Veri sorumlusunun tam unvanı
        <input
          value={legalName}
          onChange={(event) => setLegalName(event.target.value)}
          placeholder="ör. Loris Danışmanlık A.Ş."
          className={cn(inputClass, "h-10")}
        />
        {errors["legalName"] && (
          <span className="font-normal text-destructive">
            {errors["legalName"]}
          </span>
        )}
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        Adres
        <textarea
          value={legalAddress}
          onChange={(event) => setLegalAddress(event.target.value)}
          rows={2}
          className={cn(inputClass, "py-2")}
        />
        {errors["legalAddress"] && (
          <span className="font-normal text-destructive">
            {errors["legalAddress"]}
          </span>
        )}
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        KVKK başvuru e-postası
        <input
          type="email"
          value={kvkkEmail}
          onChange={(event) => setKvkkEmail(event.target.value)}
          placeholder="kvkk@firma.com"
          className={cn(inputClass, "h-10 sm:max-w-sm")}
        />
        {errors["kvkkEmail"] && (
          <span className="font-normal text-destructive">
            {errors["kvkkEmail"]}
          </span>
        )}
      </label>
      <div className="flex justify-end">
        <Button
          type="submit"
          className="h-10 px-5 font-semibold"
          disabled={
            busy ||
            !dirty ||
            !legalName.trim() ||
            !legalAddress.trim() ||
            !kvkkEmail.trim()
          }
        >
          {busy ? "Kaydediliyor…" : "Kaydet"}
        </Button>
      </div>
    </form>
  );
}

/* ---------- Kendi metnini yayınla ---------- */

function PublishForm({
  tenantId,
  onCancel,
  onPublished,
}: {
  tenantId: number;
  onCancel: () => void;
  onPublished: (result: { kvkk: TenantKvkk; tenant: TenantSummary }) => void;
}) {
  const file = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState(DEFAULT_TITLE);
  const [body, setBody] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);

  async function readFile(selected: File) {
    setError(null);
    if (!/\.txt$/i.test(selected.name)) {
      setError(
        "Yalnız .txt dosyası okunabilir. Word ya da PDF'ten metni kopyalayıp aşağıya yapıştırın.",
      );
      return;
    }
    setBody((await selected.text()).replace(/^\uFEFF/, ""));
  }

  async function publish() {
    setErrors({});
    setError(null);
    setBusy(true);
    try {
      onPublished(
        await publishTenantDisclosure(tenantId, { title: title.trim(), body }),
      );
    } catch (err) {
      setErrors(getFieldErrors(err));
      setError(err instanceof Error ? err.message : "Yayınlanamadı.");
      setConfirm(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border p-4">
      <input
        ref={file}
        type="file"
        accept=".txt,text/plain"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(event) => {
          const selected = event.target.files?.[0];
          event.target.value = "";
          if (selected) void readFile(selected);
        }}
      />
      {error && <p className="text-sm text-destructive">{error}</p>}
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        Başlık
        <input
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          className={cn(inputClass, "h-10")}
        />
        {errors["title"] && (
          <span className="font-normal text-destructive">
            {errors["title"]}
          </span>
        )}
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        <span className="flex flex-wrap items-center justify-between gap-2">
          Metin
          <button
            type="button"
            onClick={() => file.current?.click()}
            className="text-sm font-medium text-primary hover:underline"
          >
            .txt dosyasından oku
          </button>
        </span>
        <textarea
          value={body}
          onChange={(event) => setBody(event.target.value)}
          rows={12}
          placeholder="Metni Word ya da PDF'ten kopyalayıp buraya yapıştırın. Alt başlık için satıra “## ” ile, madde için “- ” ile başlayın; **kalın** yazı için iki yıldız."
          className={cn(inputClass, "py-2 font-mono text-xs leading-relaxed")}
        />
        {errors["body"] ? (
          <span className="font-normal text-destructive">{errors["body"]}</span>
        ) : (
          <span className="text-xs font-normal text-muted-foreground">
            {body.trim().length} karakter
          </span>
        )}
      </label>

      {confirm ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-warning-muted px-3 py-2.5 text-sm text-warning">
          <span>
            Yayınlansın mı? Bütün çalışanlar bir sonraki girişte bu metni okuyup
            onaylayacak.
          </span>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              className="h-9 px-3"
              disabled={busy}
              onClick={() => setConfirm(false)}
            >
              Vazgeç
            </Button>
            <Button
              type="button"
              className="h-9 px-3 font-semibold"
              disabled={busy}
              onClick={publish}
            >
              {busy ? "Yayınlanıyor…" : "Evet, yayınla"}
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            className="h-10 px-4"
            onClick={onCancel}
          >
            Vazgeç
          </Button>
          <Button
            type="button"
            className="h-10 px-5 font-semibold"
            disabled={body.trim().length < 200 || !title.trim()}
            onClick={() => setConfirm(true)}
          >
            Yayınla
          </Button>
        </div>
      )}
    </div>
  );
}
