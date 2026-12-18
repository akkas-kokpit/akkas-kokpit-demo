import type { NextFunction, Request, Response } from "express";
import multer from "multer";

import { AppError } from "../errors/app-error.js";
import { HTTP_STATUS } from "../utils/http-status.js";
import { SIGNATURE_IMAGE_MAX_SIZE } from "../utils/signature-storage.js";

// Dosya önce bellekte tutulur: içeriği kontrol edildikten sonra diske yazılır.
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: SIGNATURE_IMAGE_MAX_SIZE, files: 1, fields: 2 },
    fileFilter: (_req, file, callback) => {
        if (!/\.(png|jpe?g)$/i.test(file.originalname)) {
            callback(
                new AppError("Görsel PNG ya da JPG dosyası olmalı.", {
                    statusCode: HTTP_STATUS.UNPROCESSABLE_ENTITY,
                    code: "INVALID_FILE_TYPE",
                }),
            );
            return;
        }
        callback(null, true);
    },
});

/** "file" alanındaki tek imza görselini alır. */
export const signatureImageUpload = (req: Request, res: Response, next: NextFunction): void => {
    upload.single("file")(req, res, (error: unknown) => {
        if (error instanceof multer.MulterError) {
            const tooLarge = error.code === "LIMIT_FILE_SIZE";
            next(
                new AppError(tooLarge ? "Görsel 2 MB'tan büyük olamaz." : "Görsel yüklenemedi.", {
                    statusCode: HTTP_STATUS.UNPROCESSABLE_ENTITY,
                    code: tooLarge ? "FILE_TOO_LARGE" : "UPLOAD_FAILED",
                }),
            );
            return;
        }
        if (error) {
            next(error);
            return;
        }
        if (!req.file) {
            next(
                new AppError("Yüklenecek görsel seçilmedi.", {
                    statusCode: HTTP_STATUS.UNPROCESSABLE_ENTITY,
                    code: "FILE_REQUIRED",
                }),
            );
            return;
        }
        next();
    });
};