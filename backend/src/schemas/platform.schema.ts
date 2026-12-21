import { z } from "zod";

import { isSellableTenantModuleCode, type TenantModuleCode } from "../constants/tenant-modules.js";
import { TENANT_SLUG_PATTERN } from "../services/platform-tenant.service.js";

/* Koqpit firma yönetimi (Firmalar ekranı) istek kontrolleri */

const personName = (label: string) =>
    z
        .string()
        .trim()
        .min(1, `${label} boş olamaz.`)
        .max(60, `${label} en fazla 60 karakter olabilir.`);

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
            .regex(TENANT_SLUG_PATTERN, "Kısa adda yalnız küçük harf, rakam ve tire olabilir (ör. loris, demo-a)."),
        modules: z
            .array(z.string())
            .refine((codes) => codes.every(isSellableTenantModuleCode), "Bilinmeyen modül seçildi.")
            .transform((codes) => codes as TenantModuleCode[]),
        admin: z.object({
            firstName: personName("Ad"),
            lastName: personName("Soyad"),
            email: z.string().trim().email("Geçerli bir e-posta adresi yazın.").max(200),
        }),
    }),
});

export type CreateTenantBody = z.infer<typeof createTenantSchema>["body"];

export const updateTenantModulesSchema = z.object({
    params: z.object({ id: z.coerce.number().int().positive() }),
    body: z.object({
        modules: z
            .array(z.string())
            .refine((codes) => codes.every(isSellableTenantModuleCode), "Bilinmeyen modül seçildi.")
            .transform((codes) => codes as TenantModuleCode[]),
    }),
});

export type UpdateTenantModulesBody = z.infer<typeof updateTenantModulesSchema>["body"];

export const tenantIdSchema = z.object({
    params: z.object({ id: z.coerce.number().int().positive("Firma bulunamadı.") }),
});

export const updateTenantSchema = z.object({
    params: z.object({ id: z.coerce.number().int().positive("Firma bulunamadı.") }),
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
        .refine((body) => body.name !== undefined || body.isActive !== undefined, "Değişiklik yok."),
});

export type UpdateTenantBody = z.infer<typeof updateTenantSchema>["body"];

export const addTenantAdminSchema = z.object({
    params: z.object({ id: z.coerce.number().int().positive("Firma bulunamadı.") }),
    body: z.object({
        firstName: personName("Ad"),
        lastName: personName("Soyad"),
        email: z.string().trim().email("Geçerli bir e-posta adresi yazın.").max(200),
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
    params: z.object({ id: z.coerce.number().int().positive("Firma bulunamadı.") }),
    body: z.object({
        legalName: z.string().trim().min(2, "Unvan boş olamaz.").max(500, "Unvan en fazla 500 karakter olabilir."),
        legalAddress: z.string().trim().min(5, "Adres boş olamaz.").max(500, "Adres en fazla 500 karakter olabilir."),
        kvkkEmail: z.string().trim().email("Geçerli bir e-posta adresi yazın.").max(200),
    }),
});

export type UpdateTenantKvkkBody = z.infer<typeof updateTenantKvkkSchema>["body"];

export const publishDisclosureSchema = z.object({
    params: z.object({ id: z.coerce.number().int().positive("Firma bulunamadı.") }),
    body: z.object({
        title: z.string().trim().min(5, "Başlık boş olamaz.").max(200, "Başlık en fazla 200 karakter olabilir."),
        body: z.string().max(100_000, "Metin çok uzun (en fazla 100.000 karakter)."),
    }),
});

export type PublishDisclosureBody = z.infer<typeof publishDisclosureSchema>["body"];
