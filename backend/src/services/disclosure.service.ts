import { createHash } from "node:crypto";

import { prisma } from "../config/env.js";
import { DISCLOSURE, type DisclosureText } from "../content/disclosure.js";
import { buildTemplateDisclosure } from "../content/disclosure-template.js";
import { AppError } from "../errors/app-error.js";
import { HTTP_STATUS } from "../utils/http-status.js";
import { requireTenantId } from "../utils/tenant-context.js";
import { TEMPLATE_TENANT_ID } from "../utils/tenant-roles.js";

export type DisclosureStatus = {
    /** Firmanın güncel metni; firmaya metin tanımlanmadıysa null (pencere açılmaz) */
    disclosure: {
        version: string;
        title: string;
        draft: boolean;
        body: string;
    } | null;
    /** Kişinin bu sürümü okuduğu an (ISO); okumadıysa null */
    acknowledgedAt: string | null;
};

/** Gösterilen metnin özeti: kayıtta tam olarak hangi metnin okunduğunu kanıtlar */
function contentHash(text: DisclosureText): string {
    return createHash("sha256")
        .update(`${text.version}\n${text.title}\n${text.body}`)
        .digest("hex");
}

/**
 * Firmanın güncel aydınlatma metni:
 * 1. Firmaya yüklenmiş kendi metni (en sonuncusu)
 * 2. Demo firması: koddaki Akkaş metni (content/disclosure.ts)
 * 3. Veri sorumlusu bilgileri girilmişse: Koqpit şablon metni
 * 4. Hiçbiri yoksa null: pencere açılmaz
 */
export async function activeDisclosure(tenantId: number): Promise<DisclosureText | null> {
    const own = await prisma.tenantDisclosure.findFirst({
        where: { tenantId },
        orderBy: { createdAt: "desc" },
        select: { version: true, title: true, body: true },
    });
    if (own) return { ...own, draft: false };

    if (tenantId === TEMPLATE_TENANT_ID) return DISCLOSURE;

    const tenant = await prisma.tenant.findUnique({
        where: { id: tenantId },
        select: { name: true, legalName: true, legalAddress: true, kvkkEmail: true },
    });
    if (!tenant?.legalName || !tenant.legalAddress || !tenant.kvkkEmail) return null;

    return buildTemplateDisclosure({
        firmName: tenant.name,
        legalName: tenant.legalName,
        legalAddress: tenant.legalAddress,
        kvkkEmail: tenant.kvkkEmail,
    });
}

/** Aydınlatma kayıtları sayfasındaki satır: aktif her kişi, güncel sürümü okudu mu */
export type DisclosureReportRow = {
    userId: number;
    fullName: string;
    email: string;
    company: string | null;
    jobTitle: string | null;
    /** Güncel sürümü okuduğu an (ISO); okumadıysa null */
    acknowledgedAt: string | null;
    ipAddress: string | null;
    /** Güncel sürümü okumadıysa: daha önce okuduğu en son sürüm (varsa) */
    previousVersion: string | null;
};

export type DisclosureReport = {
    version: string;
    title: string;
    draft: boolean;
    rows: DisclosureReportRow[];
};

export class DisclosureService {
    async getStatus(userId: number): Promise<DisclosureStatus> {
        const text = await activeDisclosure(requireTenantId());
        if (!text) return { disclosure: null, acknowledgedAt: null };

        const row = await prisma.disclosureAcknowledgement.findUnique({
            where: { userId_version: { userId, version: text.version } },
            select: { createdAt: true },
        });
        return {
            disclosure: {
                version: text.version,
                title: text.title,
                draft: text.draft,
                body: text.body,
            },
            acknowledgedAt: row?.createdAt.toISOString() ?? null,
        };
    }

    /**
     * "Okudum ve anladım" kaydı. Kişinin gördüğü sürüm güncel değilse
     * (bu arada metin değişmişse) kabul edilmez; ekran yeni metni yükler.
     * Aynı sürüm ikinci kez gönderilirse ilk kayıt korunur.
     */
    async acknowledge(
        userId: number,
        version: unknown,
        meta: { ipAddress?: string; userAgent?: string },
    ): Promise<DisclosureStatus> {
        const text = await activeDisclosure(requireTenantId());
        if (!text || version !== text.version) {
            throw new AppError("Aydınlatma metni güncellendi. Lütfen yeni metni okuyun.", {
                statusCode: HTTP_STATUS.CONFLICT,
                code: "DISCLOSURE_VERSION_CHANGED",
            });
        }

        await prisma.disclosureAcknowledgement.upsert({
            where: { userId_version: { userId, version: text.version } },
            create: {
                userId,
                version: text.version,
                contentHash: contentHash(text),
                ipAddress: meta.ipAddress ?? null,
                userAgent: meta.userAgent?.slice(0, 500) ?? null,
            },
            update: {},
        });

        return this.getStatus(userId);
    }

    /**
     * Aydınlatma kayıtları sayfası: sisteme girebilen herkes ve güncel sürümü
     * okuyup okumadığı. Okumayanlar önce, sonra ada göre.
     */
    async getReport(): Promise<DisclosureReport> {
        const text = await activeDisclosure(requireTenantId());

        const users = await prisma.user.findMany({
            where: { isActive: true },
            select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
                profile: {
                    select: {
                        company: { select: { name: true } },
                        jobTitle: { select: { nameTr: true } },
                    },
                },
                disclosureAcknowledgements: {
                    orderBy: { createdAt: "desc" },
                    select: { version: true, createdAt: true, ipAddress: true },
                },
            },
        });

        const rows: DisclosureReportRow[] = users.map((u) => {
            const current = text
                ? u.disclosureAcknowledgements.find((a) => a.version === text.version)
                : undefined;
            const previous = current ? undefined : u.disclosureAcknowledgements[0];
            return {
                userId: u.id,
                fullName: `${u.firstName} ${u.lastName}`.trim(),
                email: u.email,
                company: u.profile?.company?.name ?? null,
                jobTitle: u.profile?.jobTitle?.nameTr ?? null,
                acknowledgedAt: current?.createdAt.toISOString() ?? null,
                ipAddress: current?.ipAddress ?? null,
                previousVersion: previous?.version ?? null,
            };
        });

        rows.sort((a, b) => {
            if (!a.acknowledgedAt !== !b.acknowledgedAt) return a.acknowledgedAt ? -1 : 1;
            return a.fullName.localeCompare(b.fullName, "tr-TR");
        });

        return {
            version: text?.version ?? "-",
            title: text?.title ?? "Bu firma için aydınlatma metni tanımlanmadı",
            draft: text?.draft ?? false,
            rows,
        };
    }
}

export const disclosureService = new DisclosureService();