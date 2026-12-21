/** Mail sunucusu adı: ör. smtp.office365.com */
export const SMTP_HOST_PATTERN =
  /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/i;

/**
 * Gönderim hatasını anlaşılır bir cümleye çevirir (Firmalar ekranı ve
 * `npm run tenant -- test-mail`). Sunucunun asıl mesajı parantez içinde kalır.
 */
export function explainMailError(error: unknown): string {
  const code = (error as { code?: string } | null)?.code;
  const message = error instanceof Error ? error.message : String(error);
  switch (code) {
    case "EAUTH":
      return `Kullanıcı adı ya da şifre kabul edilmedi. Office 365'te bu hesap için "SMTP AUTH" açık olmalı. (${message})`;
    case "EDNS":
    case "ENOTFOUND":
      return `Sunucu adı bulunamadı; mail sunucusu adresini kontrol edin. (${message})`;
    case "ETIMEDOUT":
    case "ECONNECTION":
    case "ESOCKET":
    case "ECONNREFUSED":
      return `Sunucuya bağlanılamadı; sunucu adresi, port ve güvenlik ayarını kontrol edin. (${message})`;
    case "EENVELOPE":
      return `Sunucu gönderen ya da alıcı adresini kabul etmedi; gönderen adres bu hesaba ait olmalı. (${message})`;
    default:
      return message;
  }
}
