import { Router } from "express";

import { authenticate, requirePasswordChanged, requirePermission } from "../middlewares/auth.js";
import { signatureImageUpload } from "../middlewares/signature-upload.js";
import { validate } from "../middlewares/validate.js";
import {
    signatureImageKindSchema,
    updateSignatureSettingsSchema,
    type SignatureSettingsInput,
} from "../schemas/signature-settings.schema.js";
import {
    clearSignatureImage,
    getSignatureSettings,
    setSignatureImage,
    updateSignatureSettings,
} from "../services/signature-settings.service.js";
import {
    isSignatureStoredName,
    signatureImagePath,
    type SignatureImageKind,
} from "../utils/signature-storage.js";

/** Mail imzası ayarları: firma başına bir kayıt */
export const signatureSettingsRouter = Router();

/* ---------- Oturumsuz: imzadaki görseller ---------- */

// Mail programları görselleri giriş yapmadan çeker. Dosya adı rastgele olduğu
// için yalnızca adresi bilen (imzalı bir mail almış olan) açabilir.
signatureSettingsRouter.get("/files/:file", (req, res) => {
    const file = String(req.params.file);
    if (!isSignatureStoredName(file)) {
        res.status(404).end();
        return;
    }
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    res.sendFile(signatureImagePath(file), (error) => {
        if (error && !res.headersSent) res.status(404).end();
    });
});

/* ---------- Oturum gerekli ---------- */

signatureSettingsRouter.use(authenticate, requirePasswordChanged);

const edit = requirePermission("signatures:edit");

// İmzayı gösteren her ekran okur (Mail İmzam dahil)
signatureSettingsRouter.get("/", async (_req, res) => {
    res.status(200).json({ settings: await getSignatureSettings() });
});

signatureSettingsRouter.put(
    "/",
    edit,
    validate(updateSignatureSettingsSchema),
    async (req, res) => {
        const settings = await updateSignatureSettings(
            req.body as SignatureSettingsInput,
            req.user!.id,
        );
        res.status(200).json({ settings });
    },
);

signatureSettingsRouter.post(
    "/images/:kind",
    edit,
    validate(signatureImageKindSchema),
    signatureImageUpload,
    async (req, res) => {
        const settings = await setSignatureImage(
            req.params.kind as SignatureImageKind,
            req.file!.buffer,
            req.user!.id,
        );
        res.status(200).json({ settings });
    },
);

signatureSettingsRouter.delete(
    "/images/:kind",
    edit,
    validate(signatureImageKindSchema),
    async (req, res) => {
        const settings = await clearSignatureImage(
            req.params.kind as SignatureImageKind,
            req.user!.id,
        );
        res.status(200).json({ settings });
    },
);