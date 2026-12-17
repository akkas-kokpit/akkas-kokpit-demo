"use client";

/**
 * Mail İmzaları › İmza ayarları: firmanın imzadaki bilgileri ve görselleri.
 * Yerleşim herkes için aynı; burada girilenler bütün çalışanların imzasına
 * yansır. Boş bırakılan alan imzada görünmez. Sağda örnek bir kişiyle önizleme.
 * Yalnız "Mail imzası bilgilerini düzenle" izni olanlar açar.
 */

import { useMemo, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { ArrowLeft, ImageIcon, Loader2, Trash2, Upload } from "lucide-react";

import { Button } from "@/components/ui/button";
import { getFieldErrors } from "@/lib/api";
import {
    buildEmailSignature,
    signatureAssetBaseUrl,
    signatureDocument,
} from "@/lib/email-signature";
import {
    removeSignatureImage,
    saveSignatureSettings,
    signatureImageUrl,
    uploadSignatureImage,
    type SignatureImageKind,
    type SignatureSettings,
    type SignatureSettingsInput,
} from "@/lib/signature-settings";
import { cn } from "@/lib/utils";

import { SignatureImageCropDialog } from "./signature-image-cropper";

type TextField = keyof SignatureSettingsInput;

const EMPTY: SignatureSettings = {
    companyName: null,
    socialHandle: null,
    officePhone: null,
    website: null,
    websiteUrl: null,
    address: null,
    privacyNoticeUrl: null,
    instagramUrl: null,
    twitterUrl: null,
    facebookUrl: null,
    youtubeUrl: null,
    nameColor: null,
    lineColor: null,
    legalText: null,
    logoFile: null,
    logoAlt: null,
    brandsFile: null,
    brandsAlt: null,
    sloganFile: null,
    sloganAlt: null,
};

/** Önizlemedeki örnek kişi */
const SAMPLE_PERSON = {
    fullName: "Ayşe Yılmaz",
    lastName: "Yılmaz",
    titleTr: "Satış Uzmanı",
    titleEn: "Sales Specialist",
    mobile: "05320000000",
    email: "ayse.yilmaz@firma.com",
};

const IMAGE_SLOTS: { kind: SignatureImageKind; file: "logoFile" | "brandsFile" | "sloganFile"; alt: "logoAlt" | "brandsAlt" | "sloganAlt"; title: string; hint: string }[] = [
    { kind: "logo", file: "logoFile", alt: "logoAlt", title: "Logo", hint: "İmzanın sağında durur. Önerilen 500 × 250 piksel; dik logo otomatik kareye sığdırılır." },
    { kind: "brands", file: "brandsFile", alt: "brandsAlt", title: "Geniş görsel 1", hint: "Çizginin altında, imza genişliğinde (ör. markalar şeridi). Önerilen 1280 × 160 piksel; daha yüksek görsel otomatik küçültülür." },
    { kind: "slogan", file: "sloganFile", alt: "sloganAlt", title: "Geniş görsel 2", hint: "Birinci geniş görselin altında (ör. slogan). Önerilen 1280 × 160 piksel; daha yüksek görsel otomatik küçültülür." },
];

/** Formda düzenlenen yazı alanları (görseller ayrı yüklenir) */
const TEXT_FIELDS: TextField[] = [
    "companyName",
    "socialHandle",
    "officePhone",
    "website",
    "websiteUrl",
    "address",
    "privacyNoticeUrl",
    "instagramUrl",
    "twitterUrl",
    "facebookUrl",
    "youtubeUrl",
    "nameColor",
    "lineColor",
    "legalText",
    "logoAlt",
    "brandsAlt",
    "sloganAlt",
];

/** Kayıttan yalnız formdaki alanlar alınır (tenantId, updatedAt gibi alanlar gönderilmez) */
function toInput(settings: SignatureSettings): Required<SignatureSettingsInput> {
    return Object.fromEntries(
        TEXT_FIELDS.map((field) => [field, settings[field] ?? null]),
    ) as Required<SignatureSettingsInput>;
}

export function SignatureSettingsPanel({
    initial,
    onClose,
    onSaved,
}: {
    /** Firmanın kayıtlı ayarları; hiç girilmemişse null */
    initial: SignatureSettings | null;
    onClose: () => void;
    /** Ayarlar ya da görseller değişince (imzalar yeniden çizilsin) */
    onSaved: (settings: SignatureSettings | null) => void;
}) {
    const [saved, setSaved] = useState<SignatureSettings>(initial ?? EMPTY);
    const [draft, setDraft] = useState<Required<SignatureSettingsInput>>(() => toInput(initial ?? EMPTY));
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [message, setMessage] = useState<{ kind: "success" | "error"; text: string } | null>(null);
    const [busy, setBusy] = useState<null | "save" | SignatureImageKind>(null);
    const [imageError, setImageError] = useState<{ kind: SignatureImageKind; text: string } | null>(null);
    /** Seçilen görsel önce kırpma penceresinde açılır */
    const [cropping, setCropping] = useState<{ kind: SignatureImageKind; file: File } | null>(null);
    const iframeRef = useRef<HTMLIFrameElement>(null);
    const [height, setHeight] = useState(420);

    const dirty = useMemo(() => {
        const current = toInput(saved);
        return (Object.keys(draft) as TextField[]).some(
            (key) => (draft[key] ?? "") !== (current[key] ?? ""),
        );
    }, [draft, saved]);

    // Önizleme: kaydedilmemiş yazılar ve kayıtlı görsellerle
    const previewDoc = useMemo(
        () =>
            signatureDocument(
                buildEmailSignature(SAMPLE_PERSON, {
                    assetBaseUrl: signatureAssetBaseUrl(),
                    settings: { ...saved, ...normalize(draft) },
                }),
            ),
        [draft, saved],
    );

    function set(field: TextField, value: string) {
        setDraft((current) => ({ ...current, [field]: value }));
        setErrors((current) => {
            if (!current[field]) return current;
            const next = { ...current };
            delete next[field];
            return next;
        });
    }

    function applySaved(next: SignatureSettings | null) {
        const value = next ?? EMPTY;
        setSaved(value);
        onSaved(next);
        return value;
    }

    async function onSave() {
        setBusy("save");
        setMessage(null);
        setErrors({});
        try {
            const next = applySaved(await saveSignatureSettings(normalize(draft)));
            setDraft(toInput(next));
            setMessage({ kind: "success", text: "İmza ayarları kaydedildi. Bütün çalışanların imzası güncellendi." });
        } catch (err) {
            setErrors(getFieldErrors(err));
            setMessage({ kind: "error", text: err instanceof Error ? err.message : "Kaydedilemedi." });
        } finally {
            setBusy(null);
        }
    }

    /** Görsel seçilince: PNG ya da JPG ise kırpma penceresi açılır */
    function onPick(kind: SignatureImageKind, event: ChangeEvent<HTMLInputElement>) {
        const file = event.target.files?.[0];
        event.target.value = ""; // aynı dosya tekrar seçilebilsin
        if (!file) return;
        setMessage(null);
        if (file.type !== "image/png" && file.type !== "image/jpeg") {
            setImageError({ kind, text: "Görsel PNG ya da JPG dosyası olmalı." });
            return;
        }
        setImageError(null);
        setCropping({ kind, file });
    }

    async function onUpload(kind: SignatureImageKind, file: File) {
        setCropping(null);
        setBusy(kind);
        setMessage(null);
        setImageError(null);
        try {
            applySaved(await uploadSignatureImage(kind, file));
            setMessage({ kind: "success", text: "Görsel yüklendi." });
        } catch (err) {
            // Hata, görselin kendi kutusunda gösterilir
            setImageError({ kind, text: err instanceof Error ? err.message : "Görsel yüklenemedi." });
        } finally {
            setBusy(null);
        }
    }

    async function onRemove(kind: SignatureImageKind) {
        setBusy(kind);
        setMessage(null);
        setImageError(null);
        try {
            applySaved(await removeSignatureImage(kind));
            setMessage({ kind: "success", text: "Görsel kaldırıldı." });
        } catch (err) {
            setImageError({ kind, text: err instanceof Error ? err.message : "Görsel kaldırılamadı." });
        } finally {
            setBusy(null);
        }
    }

    const field = (name: TextField, label: string, placeholder?: string, hint?: string) => (
        <label className="flex flex-col gap-1">
            <span className="text-[12px] font-medium text-muted-foreground">{label}</span>
            <input
                value={draft[name] ?? ""}
                onChange={(e) => set(name, e.target.value)}
                placeholder={placeholder}
                aria-invalid={errors[name] ? true : undefined}
                className={cn(
                    "h-9 rounded-md border bg-background px-3 text-sm outline-none focus-visible:border-teal-600 focus-visible:ring-2 focus-visible:ring-teal-600/20",
                    errors[name] ? "border-destructive" : "border-border",
                )}
            />
            {errors[name] ? (
                <span className="text-[12px] text-destructive">{errors[name]}</span>
            ) : hint ? (
                <span className="text-[11px] text-subtle">{hint}</span>
            ) : null}
        </label>
    );

    const color = (name: "nameColor" | "lineColor", label: string, fallback: string) => (
        <label className="flex flex-col gap-1">
            <span className="text-[12px] font-medium text-muted-foreground">{label}</span>
            <span className="flex items-center gap-2">
                <input
                    type="color"
                    value={/^#[0-9a-fA-F]{6}$/.test(draft[name] ?? "") ? (draft[name] as string) : fallback}
                    onChange={(e) => set(name, e.target.value.toUpperCase())}
                    className="h-9 w-12 cursor-pointer rounded-md border border-border bg-background p-1"
                    aria-label={`${label} seç`}
                />
                <input
                    value={draft[name] ?? ""}
                    onChange={(e) => set(name, e.target.value)}
                    placeholder={`Boş: ${fallback}`}
                    aria-invalid={errors[name] ? true : undefined}
                    className={cn(
                        "h-9 w-32 rounded-md border bg-background px-3 font-mono text-sm outline-none focus-visible:border-teal-600",
                        errors[name] ? "border-destructive" : "border-border",
                    )}
                />
            </span>
            {errors[name] && <span className="text-[12px] text-destructive">{errors[name]}</span>}
        </label>
    );

    return (
        <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2">
                    <Button type="button" variant="outline" size="sm" className="h-8 gap-1.5" onClick={onClose}>
                        <ArrowLeft className="size-3.5" aria-hidden />
                        İmzalar
                    </Button>
                    <h2 className="truncate text-base font-semibold sm:text-lg">İmza ayarları</h2>
                </div>
                <Button type="button" className="h-9 gap-2" disabled={!dirty || busy !== null} onClick={() => void onSave()}>
                    {busy === "save" && <Loader2 className="size-4 animate-spin" aria-hidden />}
                    Kaydet
                </Button>
            </div>

            {message && (
                <p
                    role={message.kind === "error" ? "alert" : "status"}
                    className={cn(
                        "rounded-md border px-3 py-2 text-sm",
                        message.kind === "error"
                            ? "border-destructive/30 bg-destructive/10 text-destructive"
                            : "border-emerald-600/30 bg-emerald-600/10 text-emerald-700 dark:text-emerald-400",
                    )}
                >
                    {message.text}
                </p>
            )}

            <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,740px)]">
                <div className="flex flex-col gap-4">
                    <Section title="Firma bilgileri" hint="Bütün çalışanların imzasında aynı yazar. Boş bırakılan satır görünmez.">
                        <div className="grid gap-3 sm:grid-cols-2">
                            {field("companyName", "Firma adı", "Örnek Firma A.Ş.", "Sosyal medya ikonlarının yanında yazar")}
                            {field("socialHandle", "Sosyal medya kullanıcı adı", "ornekfirma")}
                            {field("officePhone", "Santral telefonu (T:)", "0 212 555 00 00")}
                            {field("website", "Web sitesi (görünen)", "www.ornekfirma.com")}
                            {field("websiteUrl", "Web sitesi adresi (link)", "https://www.ornekfirma.com/", "Logo ve görsellere tıklayınca açılır")}
                            {field("privacyNoticeUrl", "KVKK aydınlatma metni adresi", "https://…", "Boşsa KVKK cümlesi görünmez")}
                        </div>
                        {field("address", "Adres", "Mahalle, cadde, no, ilçe / il")}
                    </Section>

                    <Section title="Sosyal medya" hint="Adresi girilen hesabın ikonu imzada görünür.">
                        <div className="grid gap-3 sm:grid-cols-2">
                            {field("instagramUrl", "Instagram", "https://www.instagram.com/…")}
                            {field("twitterUrl", "X / Twitter", "https://twitter.com/…")}
                            {field("facebookUrl", "Facebook", "https://www.facebook.com/…")}
                            {field("youtubeUrl", "YouTube", "https://www.youtube.com/@…")}
                        </div>
                    </Section>

                    <Section title="Renkler">
                        <div className="flex flex-wrap gap-4">
                            {color("nameColor", "Ad ve etiket rengi", "#222222")}
                            {color("lineColor", "Çizgi rengi", "#D0D0D0")}
                        </div>
                    </Section>

                    <Section title="Görseller" hint="PNG ya da JPG, en fazla 2 MB. Görsel seçince kırpma penceresi açılır; yükleyince hemen kaydedilir.">
                        <div className="flex flex-col gap-3">
                            {IMAGE_SLOTS.map((slot) => {
                                const file = saved[slot.file];
                                return (
                                    <div key={slot.kind} className="flex flex-col gap-2 rounded-md border border-border p-3">
                                        <div className="flex flex-wrap items-start justify-between gap-2">
                                            <div className="flex min-w-0 flex-col">
                                                <span className="text-sm font-medium">{slot.title}</span>
                                                <span className="text-[12px] text-subtle">{slot.hint}</span>
                                            </div>
                                            <div className="flex gap-2">
                                                <label
                                                    className={cn(
                                                        "inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-border px-3 text-[13px] font-medium hover:bg-secondary/60",
                                                        busy !== null && "pointer-events-none opacity-50",
                                                    )}
                                                >
                                                    {busy === slot.kind ? (
                                                        <Loader2 className="size-3.5 animate-spin" aria-hidden />
                                                    ) : (
                                                        <Upload className="size-3.5" aria-hidden />
                                                    )}
                                                    {file ? "Değiştir" : "Yükle"}
                                                    <input
                                                        type="file"
                                                        accept="image/png,image/jpeg"
                                                        className="sr-only"
                                                        onChange={(e) => onPick(slot.kind, e)}
                                                    />
                                                </label>
                                                {file && (
                                                    <Button
                                                        type="button"
                                                        variant="outline"
                                                        size="sm"
                                                        className="h-8 gap-1.5 text-destructive"
                                                        disabled={busy !== null}
                                                        onClick={() => void onRemove(slot.kind)}
                                                    >
                                                        <Trash2 className="size-3.5" aria-hidden />
                                                        Kaldır
                                                    </Button>
                                                )}
                                            </div>
                                        </div>
                                        {imageError?.kind === slot.kind && (
                                            <p
                                                role="alert"
                                                className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-[13px] text-destructive"
                                            >
                                                {imageError.text}
                                            </p>
                                        )}
                                        {file ? (
                                            // eslint-disable-next-line @next/next/no-img-element
                                            <img
                                                src={signatureImageUrl(file, signatureAssetBaseUrl())}
                                                alt={slot.title}
                                                className="max-h-24 max-w-full self-start rounded border border-border bg-white object-contain p-1"
                                            />
                                        ) : (
                                            <span className="flex items-center gap-1.5 text-[12px] text-subtle">
                                                <ImageIcon className="size-3.5" aria-hidden />
                                                Yüklenmedi: imzada görünmez
                                            </span>
                                        )}
                                        {file && field(slot.alt, "Görsel açıklaması", "Görsel açılmazsa yerine yazan metin")}
                                    </div>
                                );
                            })}
                        </div>
                    </Section>

                    <Section title="Gizlilik metni" hint="İmzanın en altındaki uzun metin. Boşsa görünmez.">
                        <textarea
                            value={draft.legalText ?? ""}
                            onChange={(e) => set("legalText", e.target.value)}
                            rows={6}
                            className={cn(
                                "rounded-md border bg-background px-3 py-2 text-[13px] leading-snug outline-none focus-visible:border-teal-600",
                                errors.legalText ? "border-destructive" : "border-border",
                            )}
                        />
                        {errors.legalText && <span className="text-[12px] text-destructive">{errors.legalText}</span>}
                    </Section>
                </div>

                <section className="flex flex-col gap-2 rounded-lg border border-border bg-card p-3 shadow-sm xl:sticky xl:top-4">
                    <span className="text-sm font-medium">Önizleme</span>
                    <span className="text-[12px] text-subtle">Örnek bir çalışanla. Yazılar kaydetmeden de burada görünür.</span>
                    <div className="overflow-x-auto">
                        <iframe
                            ref={iframeRef}
                            title="İmza önizlemesi"
                            srcDoc={previewDoc}
                            sandbox="allow-same-origin"
                            className="w-[700px] max-w-none rounded-md border border-border bg-white"
                            style={{ height }}
                            onLoad={() => {
                                const doc = iframeRef.current?.contentDocument;
                                if (doc) setHeight(doc.documentElement.scrollHeight + 4);
                            }}
                        />
                    </div>
                </section>
            </div>

            {cropping && (
                <SignatureImageCropDialog
                    kind={cropping.kind}
                    title={IMAGE_SLOTS.find((slot) => slot.kind === cropping.kind)?.title ?? "Görsel"}
                    file={cropping.file}
                    onCancel={() => setCropping(null)}
                    onUpload={(file) => void onUpload(cropping.kind, file)}
                />
            )}
        </div>
    );
}

/** Boş yazılar boş (null) kaydedilir */
function normalize(draft: Required<SignatureSettingsInput>): SignatureSettingsInput {
    return Object.fromEntries(
        Object.entries(draft).map(([key, value]) => [key, typeof value === "string" && value.trim() === "" ? null : value]),
    ) as SignatureSettingsInput;
}

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
    return (
        <section className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4 shadow-sm">
            <div className="flex flex-col gap-0.5">
                <h3 className="text-sm font-semibold">{title}</h3>
                {hint && <p className="text-[12px] text-muted-foreground">{hint}</p>}
            </div>
            {children}
        </section>
    );
}
