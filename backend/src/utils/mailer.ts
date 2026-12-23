import nodemailer, { type Transporter } from "nodemailer";

import { prisma } from "../config/env.js";
import { decrypt } from "./crypto.js";
import { currentTenantId } from "./tenant-context.js";

/**
 * E-posta gönderimi. Her firmanın e-postası kendi mail hesabından gider.
 *
 * Firmanın mail ayarı (TenantMailSettings) operasyon ekibi tarafından girilir:
 *   npm run tenant -- set-mail <kısa-ad> --host smtp.office365.com --port 587 ...
 *   npm run tenant -- test-mail <kısa-ad> <alıcı>
 * Ayarı olmayan firmadan e-posta gitmez; uygulama içi bildirimler çalışmaya devam eder.
 *
 * Demo firması (1) ve firma bağlamı olmayan işler, firma ayarı yoksa sunucu
 * .env'deki ortak hesabı kullanır. .env örneği (Office 365):
 *   SMTP_HOST=smtp.office365.com
 *   SMTP_PORT=587
 *   SMTP_USER=bildirim@sirket.com.tr
 *   SMTP_PASS=********
 *   SMTP_FROM="Koqpit <bildirim@sirket.com.tr>"
 *   APP_PUBLIC_URL=https://kokpit.sirket.com.tr
 *
 * Aç / kapat (bütün firmalar için):
 *   MAIL_ENABLED=false   → hiçbir e-posta gitmez (ne gideceği yalnızca kayda düşer)
 *   MAIL_TEST_TO=adres   → e-postalar yalnızca bu adrese gider (test modu)
 *   İkisi de yoksa bütün e-postalar normal gider.
 */

/** Firma ayarı yoksa .env'deki ortak hesabı kullanan firma (Demo / Akkaş) */
const ENV_MAIL_TENANT_ID = 1;

/** Mail sunucusu portu yalnızca bunlardan biri olabilir (başka servislere bağlanılmasın) */
export const ALLOWED_SMTP_PORTS = [25, 465, 587, 2525] as const;

type MailAccount = {
  transporter: Transporter;
  from: string | { name: string; address: string };
};

export type MailServerSettings = {
  host: string;
  port: number;
  secure: boolean;
  username: string | null;
  password: string | null;
};

/** Mail sunucusuna bağlantı; takılırsa uzun beklemesin */
export function createMailTransport(settings: MailServerSettings): Transporter {
  if (!(ALLOWED_SMTP_PORTS as readonly number[]).includes(settings.port)) {
    throw new Error(`Mail sunucusu portu ${ALLOWED_SMTP_PORTS.join(", ")} olabilir.`);
  }
  return nodemailer.createTransport({
    host: settings.host,
    port: settings.port,
    secure: settings.secure,
    auth: settings.username
      ? { user: settings.username, pass: settings.password ?? "" }
      : undefined,
    connectionTimeout: 15_000,
    greetingTimeout: 15_000,
    socketTimeout: 30_000,
  });
}

// .env'deki ortak hesap (bir kez kurulur)
let envAccount: MailAccount | null | undefined;

function getEnvAccount(): MailAccount | null {
  if (envAccount !== undefined) return envAccount;

  const host = process.env.SMTP_HOST;
  if (!host) {
    console.info("[mail] SMTP_HOST tanımlı değil; ortak e-posta hesabı kapalı.");
    envAccount = null;
    return null;
  }

  const port = Number(process.env.SMTP_PORT ?? 587);
  envAccount = {
    transporter: nodemailer.createTransport({
      host,
      port,
      secure: process.env.SMTP_SECURE === "true" || port === 465,
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS ?? "" }
        : undefined,
    }),
    from: process.env.SMTP_FROM ?? process.env.SMTP_USER ?? "",
  };
  return envAccount;
}

// Firma hesapları: ayar değişince (updatedAt) yeniden kurulur
const tenantAccounts = new Map<number, { stamp: number; account: MailAccount }>();

/**
 * Firmanın mail hesabı. Ayar yoksa: Demo firması için .env'deki ortak hesap,
 * diğer firmalar için null (e-posta gitmez).
 */
async function getTenantAccount(tenantId: number): Promise<MailAccount | null> {
  const settings = await prisma.tenantMailSettings.findUnique({ where: { tenantId } });

  if (!settings) {
    tenantAccounts.delete(tenantId);
    if (tenantId === ENV_MAIL_TENANT_ID) return getEnvAccount();
    console.info(`[mail] Firma #${tenantId} için mail ayarı girilmemiş; e-posta gönderilmedi.`);
    return null;
  }

  const stamp = settings.updatedAt.getTime();
  const cached = tenantAccounts.get(tenantId);
  if (cached && cached.stamp === stamp) return cached.account;
  cached?.account.transporter.close();

  let password: string | null = null;
  if (settings.passwordEnc) {
    try {
      password = decrypt(settings.passwordEnc);
    } catch (error) {
      console.error(`[mail] Firma #${tenantId} mail şifresi çözülemedi:`, error);
      return null;
    }
  }

  const account: MailAccount = {
    transporter: createMailTransport({
      host: settings.host,
      port: settings.port,
      secure: settings.secure,
      username: settings.username,
      password,
    }),
    from: { name: settings.fromName, address: settings.fromAddress },
  };
  tenantAccounts.set(tenantId, { stamp, account });
  return account;
}

/** Uygulamanın tarayıcıdaki adresi (e-postadaki bağlantılar için) */
export function appUrl(path: string): string {
  const base = (
    process.env.APP_PUBLIC_URL ??
    process.env.CORS_ORIGIN ??
    "http://localhost:3000"
  ).replace(/\/$/, "");
  return `${base}${path}`;
}

/** sent: gitti · off: gönderim kapalı ya da hesap yok · failed: hata / alıcı yok */
export type MailResult = "sent" | "off" | "failed";

/** E-posta gönderir; hata olursa yalnızca kaydeder, işlemi durdurmaz. */
export async function sendMail(message: {
  to: string[];
  /** Bilgi (CC): alıcılar bu adresleri görür */
  cc?: string[];
  subject: string;
  html: string;
  text: string;
  attachments?: { filename: string; content: Buffer; contentType?: string }[];
}): Promise<MailResult> {
  const realTo = [...new Set(message.to.filter(Boolean))];
  if (realTo.length === 0) return "failed";
  const realCc = [...new Set((message.cc ?? []).filter(Boolean))].filter((email) => !realTo.includes(email));
  // Kayıtlarda ve test şeridinde görünen alıcı yazısı
  const recipients = realTo.join(", ") + (realCc.length > 0 ? ` (bilgi: ${realCc.join(", ")})` : "");

  // KAPALI: .env'de MAIL_ENABLED=false ise hiçbir e-posta gitmez; ne gideceği kayda düşer.
  if (process.env.MAIL_ENABLED?.trim().toLowerCase() === "false") {
    console.info(`[mail] Gönderim kapalı (MAIL_ENABLED=false); gitmedi → ${recipients} | ${message.subject}`);
    return "off";
  }

  // Hangi hesaptan: isteğin / arka plan işinin firması
  const tenantId = currentTenantId();
  let account: MailAccount | null;
  try {
    account = tenantId === undefined ? getEnvAccount() : await getTenantAccount(tenantId);
  } catch (error) {
    console.error("[mail] Mail hesabı hazırlanamadı:", error);
    return "failed";
  }
  if (!account) return "off";

  // TEST MODU: .env'de MAIL_TEST_TO varsa bütün e-postalar yalnızca o adrese gider;
  // asıl alıcılar konu satırında ve e-postanın üstünde yazar. Canlıda bu satır olmamalı.
  const testTo = process.env.MAIL_TEST_TO?.trim();
  const to = testTo ? [testTo] : realTo;
  // Test modunda bilgi alıcılarına da gitmez
  const cc = testTo ? [] : realCc;
  const subject = testTo ? `[TEST · asıl alıcı: ${recipients}] ${message.subject}` : message.subject;
  const html = testTo
    ? message.html.replace(
        /<body([^>]*)>/,
        `<body$1><div style="background:#fef3c7;color:#92400e;font-family:Segoe UI,Arial,sans-serif;font-size:13px;padding:10px 16px;text-align:center;border-bottom:1px solid #f59e0b"><b>TEST MODU</b> · Bu e-posta normalde şu kişilere gidecekti: ${recipients}</div>`,
      )
    : message.html;

  try {
    const info = await account.transporter.sendMail({
      from: account.from,
      to,
      cc,
      subject,
      html,
      text: testTo ? `TEST MODU - asıl alıcılar: ${recipients}\n\n${message.text}` : message.text,
      attachments: message.attachments,
    });
    const rejected = (info.rejected ?? []).map(String);
    console.info(
      `[mail] Gönderildi${tenantId === undefined ? "" : ` (firma #${tenantId})`} → ${testTo ? `${testTo} (TEST; asıl alıcı: ${recipients})` : recipients} | ${message.subject}` +
        (rejected.length > 0 ? ` | KABUL EDİLMEYEN: ${rejected.join(", ")}` : ""),
    );
    return "sent";
  } catch (error) {
    console.error("[mail] E-posta gönderilemedi:", error);
    return "failed";
  }
}
