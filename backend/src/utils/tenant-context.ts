import { AsyncLocalStorage } from "node:async_hooks";

/**
 * Çok firmalı yapı: o anki isteğin hangi firmaya ait olduğu.
 *
 * Giriş yapmış her istekte auth middleware'i (middlewares/auth.ts) kişinin
 * firmasını buraya koyar. Prisma'daki otomatik filtre (config/tenant-filter.ts)
 * bu bilgiyi okuyup firmaya ait tablolara yapılan her sorguya ekler.
 *
 * Firma bilgisi yoksa (giriş isteği, arka plan işleri, komut satırı
 * scriptleri) filtre uygulanmaz.
 */
type TenantStore = { tenantId: number };

const storage = new AsyncLocalStorage<TenantStore>();

/** Verilen işi bu firmanın bağlamında çalıştırır */
export function runWithTenant<T>(tenantId: number, action: () => T): T {
    return storage.run({ tenantId }, action);
}

/**
 * Verilen işi firma bağlamı olmadan çalıştırır (filtre uygulanmaz). Yalnız
 * Koqpit'in kendi firma yönetimi (platform) işleri için: başka bir firmaya
 * kayıt açar ya da bütün firmaları listeler.
 */
export function runWithoutTenant<T>(action: () => T): T {
    return storage.exit(action);
}

/** O anki isteğin firması; firma bağlamı yoksa undefined */
export function currentTenantId(): number | undefined {
    return storage.getStore()?.tenantId;
}


/**
 * O anki isteğin firması; yoksa hata. Yeni kayıt açarken firmanın açıkça
 * yazılması gereken yerlerde kullanılır (giriş yapmış istek içinde çalışır).
 */
export function requireTenantId(): number {
    const tenantId = currentTenantId();
    if (tenantId === undefined) {
        throw new Error("Firma bilgisi bulunamadı (istek firma bağlamında değil).");
    }
    return tenantId;
}