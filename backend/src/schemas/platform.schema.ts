import { z } from "zod";

import {
  isSellableTenantModuleCode,
  isTenantModuleCode,
  type TenantModuleCode,
} from "../constants/tenant-modules.js";
import { TENANT_SLUG_PATTERN } from "../services/platform-tenant.service.js";

/* Koqpit firma yönetimi (Firmalar ekranı) istek kontrolleri */

/** Harfle başlar; harf, boşluk, nokta, kesme ve tire (ekrandaki kuralla aynı: lib/platform-validation.ts) */
const PERSON_NAME_PATTERN = /^\p{L}[\p{L}\p{M} .'’-]*$/u;
const EMAIL_PATTERN = /^[^\s@<>"(),;:]+@[^\s@<>"(),;:]+\.[^\s@<>"(),;:]{2,}$/;

const personName = (label: string) =>
  z
    .string()
    .trim()
    .min(1, `${label} zorunlu.`)
    .max(60, `${label} en fazla 60 karakter olabilir.`)
    .regex(PERSON_NAME_PATTERN, `${label} yalnız harf içerebilir.`);

const email = z
  .string()
  .trim()
  .min(1, "E-posta zorunlu.")
  .max(200, "E-posta en fazla 200 karakter olabilir.")
  .regex(
    EMAIL_PATTERN,
    "Geçerli bir e-posta adresi yazın (ör. ad.soyad@firma.com).",
  );

export const createTenantSchema = z.object({
  body: z.object({
    name: z
      .string()
      .trim()
      .min(2, "Firma adı en az 2 karakter olmalı.")
      .max(100, "Firma adı en fazla 100 karakter olabilir."),
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .min(2, "Kısa ad en az 2 karakter olmalı.")
      .max(40, "Kısa ad en fazla 40 karakter olabilir.")
      .regex(
        TENANT_SLUG_PATTERN,
        "Kısa adda yalnız küçük harf, rakam ve tire olabilir (ör. loris, demo-a).",
      ),
    modules: z
      .array(z.string())
      .refine(
        (codes) => codes.every(isSellableTenantModuleCode),
        "Bilinmeyen modül seçildi.",
      )
      .transform((codes) => codes as TenantModuleCode[]),
    admin: z.object({
      firstName: personName("Ad"),
      lastName: personName("Soyad"),
      email,
    }),
  }),
});

export type CreateTenantBody = z.infer<typeof createTenantSchema>["body"];

export const updateTenantModulesSchema = z.object({
  params: z.object({ id: z.coerce.number().int().positive() }),
  body: z.object({
    modules: z
      .array(z.string())
      .refine(
        (codes) => codes.every(isTenantModuleCode),
        "Bilinmeyen modül seçildi.",
      )
      .transform((codes) => codes as TenantModuleCode[]),
  }),
});

export type UpdateTenantModulesBody = z.infer<
  typeof updateTenantModulesSchema
>["body"];

export const tenantIdSchema = z.object({
  params: z.object({
    id: z.coerce.number().int().positive("Firma bulunamadı."),
  }),
});

/** Firmanın QR lokasyonu: locationId metin kalır (lokasyon servisi kendisi doğrular) */
export const tenantLocationSchema = z.object({
  params: z.object({
    id: z.coerce.number().int().positive("Firma bulunamadı."),
    locationId: z.string().regex(/^[1-9]\d{0,9}$/, "Geçersiz lokasyon."),
  }),
});

export const updateTenantSchema = z.object({
  params: z.object({
    id: z.coerce.number().int().positive("Firma bulunamadı."),
  }),
  body: z
    .object({
      name: z
        .string()
        .trim()
        .min(2, "Firma adı en az 2 karakter olmalı.")
        .max(100, "Firma adı en fazla 100 karakter olabilir.")
        .optional(),
      isActive: z.boolean().optional(),
    })
    .refine(
      (body) => body.name !== undefined || body.isActive !== undefined,
      "Değişiklik yok.",
    ),
});

export type UpdateTenantBody = z.infer<typeof updateTenantSchema>["body"];

export const addTenantAdminSchema = z.object({
  params: z.object({
    id: z.coerce.number().int().positive("Firma bulunamadı."),
  }),
  body: z.object({
    firstName: personName("Ad"),
    lastName: personName("Soyad"),
    email,
  }),
});

export type AddTenantAdminBody = z.infer<typeof addTenantAdminSchema>["body"];

export const tenantAdminSchema = z.object({
  params: z.object({
    id: z.coerce.number().int().positive("Firma bulunamadı."),
    userId: z.coerce.number().int().positive("Yönetici bulunamadı."),
  }),
});

export const updateTenantKvkkSchema = z.object({
  params: z.object({
    id: z.coerce.number().int().positive("Firma bulunamadı."),
  }),
  body: z.object({
    legalName: z
      .string()
      .trim()
      .min(2, "Unvan en az 2 karakter olmalı.")
      .max(500, "Unvan en fazla 500 karakter olabilir."),
    legalAddress: z
      .string()
      .trim()
      .min(5, "Adres çok kısa; açık adresi yazın.")
      .max(500, "Adres en fazla 500 karakter olabilir."),
    kvkkEmail: email,
  }),
});

export type UpdateTenantKvkkBody = z.infer<
  typeof updateTenantKvkkSchema
>["body"];

export const publishDisclosureSchema = z.object({
  params: z.object({
    id: z.coerce.number().int().positive("Firma bulunamadı."),
  }),
  body: z.object({
    title: z
      .string()
      .trim()
      .min(5, "Başlık en az 5 karakter olmalı.")
      .max(200, "Başlık en fazla 200 karakter olabilir."),
    body: z
      .string()
      .max(100_000, "Metin çok uzun (en fazla 100.000 karakter)."),
  }),
});

export type PublishDisclosureBody = z.infer<
  typeof publishDisclosureSchema
>["body"];

const SMTP_HOST_PATTERN =
  /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/i;

export const saveTenantMailSchema = z.object({
  params: z.object({
    id: z.coerce.number().int().positive("Firma bulunamadı."),
  }),
  body: z.object({
    host: z
      .string()
      .trim()
      .min(1, "Mail sunucusu zorunlu.")
      .max(200, "Mail sunucusu en fazla 200 karakter olabilir.")
      .regex(
        SMTP_HOST_PATTERN,
        "Sunucu adresi geçersiz (ör. smtp.office365.com).",
      ),
    port: z.union(
      [z.literal(25), z.literal(465), z.literal(587), z.literal(2525)],
      {
        message: "Port 25, 465, 587 ya da 2525 olabilir.",
      },
    ),
    security: z.enum(["ssl", "starttls"], { message: "Güvenlik türü seçin." }),
    auth: z.boolean(),
    username: z
      .string()
      .trim()
      .max(200, "Kullanıcı adı en fazla 200 karakter olabilir.")
      .nullish(),
    password: z
      .string()
      .max(200, "Şifre en fazla 200 karakter olabilir.")
      .nullish(),
    fromName: z
      .string()
      .trim()
      .min(1, "Gönderen adı zorunlu.")
      .max(100, "Gönderen adı en fazla 100 karakter olabilir."),
    fromAddress: email,
  }),
});

export type SaveTenantMailBody = z.infer<typeof saveTenantMailSchema>["body"];

export const testTenantMailSchema = z.object({
  params: z.object({
    id: z.coerce.number().int().positive("Firma bulunamadı."),
  }),
  body: z.object({ to: email }),
});
