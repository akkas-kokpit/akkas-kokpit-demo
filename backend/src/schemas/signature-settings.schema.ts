import { z } from "zod";

import { SIGNATURE_IMAGE_KINDS } from "../utils/signature-storage.js";

/*
 * Mail imzası ayarlarının istek kontrolleri. Boş bırakılan alan null olur
 * ve imzada görünmez. Bağlantılar http(s) ile başlamalı: imzada link olur.
 */

const blankToNull = (value: string | null | undefined) =>
    value === undefined ? undefined : value === null || value === "" ? null : value;

const text = (max: number, label: string) =>
    z
        .string()
        .trim()
        .max(max, `${label} en fazla ${max} karakter olabilir.`)
        .nullable()
        .optional()
        .transform(blankToNull);

const link = (label: string) =>
    z
        .string()
        .trim()
        .max(300, `${label} en fazla 300 karakter olabilir.`)
        .refine(
            (value) => value === "" || /^https?:\/\/\S+$/i.test(value),
            `${label} http:// ya da https:// ile başlamalı.`,
        )
        .nullable()
        .optional()
        .transform(blankToNull);

const color = (label: string) =>
    z
        .string()
        .trim()
        .refine(
            (value) => value === "" || /^#[0-9a-fA-F]{6}$/.test(value),
            `${label} #1F8FA8 gibi yazılmalı.`,
        )
        .nullable()
        .optional()
        .transform(blankToNull);

export const updateSignatureSettingsSchema = z.object({
    body: z
        .object({
            companyName: text(120, "Firma adı"),
            socialHandle: text(60, "Sosyal medya kullanıcı adı"),
            officePhone: text(40, "Telefon"),
            website: text(120, "Web sitesi"),
            websiteUrl: link("Web sitesi adresi"),
            address: text(300, "Adres"),
            privacyNoticeUrl: link("KVKK aydınlatma metni adresi"),
            instagramUrl: link("Instagram adresi"),
            twitterUrl: link("Twitter adresi"),
            facebookUrl: link("Facebook adresi"),
            youtubeUrl: link("YouTube adresi"),
            nameColor: color("Ad rengi"),
            lineColor: color("Çizgi rengi"),
            legalText: text(5000, "Gizlilik metni"),
            logoAlt: text(200, "Logo açıklaması"),
            brandsAlt: text(300, "Geniş görsel 1 açıklaması"),
            sloganAlt: text(200, "Geniş görsel 2 açıklaması"),
        })
        .strict(),
});

export type SignatureSettingsInput = z.infer<typeof updateSignatureSettingsSchema>["body"];

export const signatureImageKindSchema = z.object({
    params: z.object({
        kind: z.enum(SIGNATURE_IMAGE_KINDS, { error: "Geçersiz görsel alanı." }),
    }),
});