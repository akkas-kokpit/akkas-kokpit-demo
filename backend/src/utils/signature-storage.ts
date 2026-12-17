import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { unlink, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * Mail imzası görselleri (logo ve iki geniş görsel). Mail programları bu
 * görselleri giriş yapmadan çeker; bu yüzden adresleri herkese açıktır ve
 * dosya adları tahmin edilemez (rastgele). Sunucuda /app/uploads altına düşer.
 */
export const SIGNATURE_UPLOAD_DIR = path.resolve(
    process.env.SIGNATURE_UPLOAD_DIR ?? "uploads/signatures",
);

mkdirSync(SIGNATURE_UPLOAD_DIR, { recursive: true });

/** Görsel en fazla 2 MB */
export const SIGNATURE_IMAGE_MAX_SIZE = 2 * 1024 * 1024;

/** Ayarlardaki görsel alanları: logo, geniş görsel 1 (şerit), geniş görsel 2 (slogan) */
export const SIGNATURE_IMAGE_KINDS = ["logo", "brands", "slogan"] as const;
export type SignatureImageKind = (typeof SIGNATURE_IMAGE_KINDS)[number];

/** Yüklenen dosyaların adı: sig-<rastgele>.png ya da .jpg */
const STORED_NAME = /^sig-[0-9a-f-]{36}\.(png|jpg)$/;

export function isSignatureStoredName(value: string): boolean {
    return STORED_NAME.test(value);
}

/** Dosyanın gerçekten PNG ya da JPEG olup olmadığına içeriğinden bakar (uzantıya değil) */
export function detectSignatureImageType(buffer: Buffer): "png" | "jpg" | null {
    if (buffer.length > 8 && buffer[0] === 0x89 && buffer.toString("ascii", 1, 4) === "PNG") {
        return "png";
    }
    if (buffer.length > 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
        return "jpg";
    }
    return null;
}

export function signatureImagePath(storedName: string): string {
    return path.join(SIGNATURE_UPLOAD_DIR, path.basename(storedName));
}

export async function saveSignatureImage(buffer: Buffer, ext: "png" | "jpg"): Promise<string> {
    const storedName = `sig-${randomUUID()}.${ext}`;
    await writeFile(signatureImagePath(storedName), buffer);
    return storedName;
}

/** Yüklenmiş görseli siler. "asset:" ile başlayan hazır dosyalara dokunmaz. */
export async function deleteSignatureImage(storedName: string | null | undefined): Promise<void> {
    if (!storedName || !isSignatureStoredName(storedName)) return;
    await unlink(signatureImagePath(storedName)).catch(() => undefined);
}

/** Görselin piksel olarak eni ve boyu (dosyanın başındaki bilgiden okunur) */
export function readSignatureImageSize(
    buffer: Buffer,
    ext: "png" | "jpg",
): { width: number; height: number } | null {
    if (ext === "png") {
        if (buffer.length < 24) return null;
        return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
    }
    // JPEG: boyut bilgisi SOF bölümünde yazar; oraya kadar bölümler atlanır
    let offset = 2;
    while (offset + 9 < buffer.length) {
        if (buffer[offset] !== 0xff) {
            offset += 1;
            continue;
        }
        const marker = buffer[offset + 1]!;
        if (marker === 0xff) {
            offset += 1;
            continue;
        }
        if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
            offset += 2;
            continue;
        }
        const length = buffer.readUInt16BE(offset + 2);
        const isSof = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
        if (isSof) {
            return { width: buffer.readUInt16BE(offset + 7), height: buffer.readUInt16BE(offset + 5) };
        }
        offset += 2 + length;
    }
    return null;
}

/**
 * İmza uzamasın diye görselin oranı kontrol edilir:
 * geniş görseller en az 3'e 1 yatay, logo dik olamaz. Uygunsa null döner.
 */
export function signatureImageShapeError(
    kind: SignatureImageKind,
    size: { width: number; height: number } | null,
): string | null {
    if (!size || size.width <= 0 || size.height <= 0) {
        return "Görselin boyutu okunamadı. Başka bir PNG ya da JPG deneyin.";
    }
    if (kind === "logo") {
        return size.height > size.width
            ? `Logo dik olamaz (şu an ${size.width} × ${size.height}). Kare ya da yatay bir logo yükleyin.`
            : null;
    }
    return size.width < size.height * 3
        ? `Geniş görsel çok yüksek (şu an ${size.width} × ${size.height}). Eni, boyunun en az 3 katı olmalı; önerilen 1280 × 160 piksel.`
        : null;
}