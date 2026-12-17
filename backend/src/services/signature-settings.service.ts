import { prisma } from "../config/env.js";
import { AppError } from "../errors/app-error.js";
import type { SignatureSettings } from "../generated/prisma/client.js";
import type { SignatureSettingsInput } from "../schemas/signature-settings.schema.js";
import { HTTP_STATUS } from "../utils/http-status.js";
import {
    deleteSignatureImage,
    detectSignatureImageType,
    readSignatureImageSize,
    saveSignatureImage,
    signatureImageShapeError,
    type SignatureImageKind,
} from "../utils/signature-storage.js";
import { requireTenantId } from "../utils/tenant-context.js";

/** Görsel alanının veritabanındaki sütunu */
function fileData(kind: SignatureImageKind, value: string | null) {
    if (kind === "logo") return { logoFile: value };
    if (kind === "brands") return { brandsFile: value };
    return { sloganFile: value };
}

function currentFile(settings: SignatureSettings | null, kind: SignatureImageKind): string | null {
    if (!settings) return null;
    if (kind === "logo") return settings.logoFile;
    if (kind === "brands") return settings.brandsFile;
    return settings.sloganFile;
}

/** Kişinin firmasının imza ayarları; hiç girilmemişse null */
export async function getSignatureSettings(): Promise<SignatureSettings | null> {
    return prisma.signatureSettings.findUnique({ where: { tenantId: requireTenantId() } });
}

/** Yazı, bağlantı ve renk alanlarını kaydeder (görseller ayrı yüklenir) */
export async function updateSignatureSettings(
    input: SignatureSettingsInput,
    userId: number,
): Promise<SignatureSettings> {
    const tenantId = requireTenantId();
    const data = { ...input, updatedById: userId };
    return prisma.signatureSettings.upsert({
        where: { tenantId },
        create: { tenantId, ...data },
        update: data,
    });
}

/** Görseli kaydeder; aynı alanda eski yüklenmiş görsel varsa siler */
export async function setSignatureImage(
    kind: SignatureImageKind,
    buffer: Buffer,
    userId: number,
): Promise<SignatureSettings> {
    const ext = detectSignatureImageType(buffer);
    if (!ext) {
        throw new AppError("Görsel PNG ya da JPG dosyası olmalı.", {
            statusCode: HTTP_STATUS.UNPROCESSABLE_ENTITY,
            code: "INVALID_FILE_TYPE",
        });
    }

    // İmza uzamasın: geniş görseller yatay olmalı, logo dik olamaz
    const shapeError = signatureImageShapeError(kind, readSignatureImageSize(buffer, ext));
    if (shapeError) {
        throw new AppError(shapeError, {
            statusCode: HTTP_STATUS.UNPROCESSABLE_ENTITY,
            code: "INVALID_IMAGE_SIZE",
        });
    }

    const tenantId = requireTenantId();
    const previous = currentFile(
        await prisma.signatureSettings.findUnique({ where: { tenantId } }),
        kind,
    );

    const storedName = await saveSignatureImage(buffer, ext);
    const data = { ...fileData(kind, storedName), updatedById: userId };
    const saved = await prisma.signatureSettings.upsert({
        where: { tenantId },
        create: { tenantId, ...data },
        update: data,
    });

    await deleteSignatureImage(previous);
    return saved;
}

/** Görseli kaldırır: o bölüm imzada artık görünmez */
export async function clearSignatureImage(
    kind: SignatureImageKind,
    userId: number,
): Promise<SignatureSettings | null> {
    const tenantId = requireTenantId();
    const settings = await prisma.signatureSettings.findUnique({ where: { tenantId } });
    if (!settings) return null;

    const saved = await prisma.signatureSettings.update({
        where: { tenantId },
        data: { ...fileData(kind, null), updatedById: userId },
    });

    await deleteSignatureImage(currentFile(settings, kind));
    return saved;
}