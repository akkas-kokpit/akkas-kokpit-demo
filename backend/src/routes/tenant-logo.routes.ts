import { Router } from "express";

import { isTenantLogoStoredName, tenantLogoPath } from "../utils/tenant-logo-storage.js";

/**
 * Firma logoları: oturum gerekmez (menüde <img> ile, çıktılarda fetch ile alınır).
 * Dosya adı rastgele ve her yüklemede değişir; bu yüzden uzun süre önbelleğe alınabilir.
 */
export const tenantLogoRouter = Router();

tenantLogoRouter.get("/:file", (req, res) => {
    const file = String(req.params.file);
    if (!isTenantLogoStoredName(file)) {
        res.status(404).end();
        return;
    }
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    // Çıktılar (PDF / Excel) logoyu fetch ile okur; uygulama başka adreste olabilir
    res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
    res.sendFile(tenantLogoPath(file), (error) => {
        if (error && !res.headersSent) res.status(404).end();
    });
});
