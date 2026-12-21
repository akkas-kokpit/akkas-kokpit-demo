import {
  Router,
  type NextFunction,
  type Request,
  type Response,
} from "express";

import { AppError } from "../errors/app-error.js";
import {
  authenticate,
  requirePasswordChanged,
  requirePermission,
} from "../middlewares/auth.js";
import { tenantLogoUpload } from "../middlewares/tenant-logo-upload.js";
import { validate } from "../middlewares/validate.js";
import { platformController } from "../modules/platform/platform.module.js";
import {
  addTenantAdminSchema,
  createTenantSchema,
  publishDisclosureSchema,
  saveTenantMailSchema,
  tenantAdminSchema,
  tenantIdSchema,
  tenantLocationSchema,
  testTenantMailSchema,
  updateTenantKvkkSchema,
  updateTenantModulesSchema,
  updateTenantSchema,
} from "../schemas/platform.schema.js";
import { PLATFORM_TENANT_ID } from "../services/platform-tenant.service.js";
import { HTTP_STATUS } from "../utils/http-status.js";
import { currentTenantId } from "../utils/tenant-context.js";

/**
 * Koqpit firma yönetimi (Firmalar ekranı). Yalnız platform firmasında (Akkaş)
 * "Firmaları yönet" yetkisi olanlar. Yetki zaten yalnız o firmada açık olan
 * "platform" modülüne bağlı; firma kontrolü ikinci bir güvence.
 */
export const platformRouter = Router();

function onlyPlatformTenant(
  _req: Request,
  _res: Response,
  next: NextFunction,
): void {
  if (currentTenantId() !== PLATFORM_TENANT_ID) {
    next(
      new AppError("Bu işlem için yetkiniz bulunmuyor.", {
        statusCode: HTTP_STATUS.FORBIDDEN,
        code: "FORBIDDEN",
      }),
    );
    return;
  }
  next();
}

platformRouter.use(
  authenticate,
  requirePasswordChanged,
  requirePermission("tenants:manage"),
  onlyPlatformTenant,
);

platformRouter.get("/tenants", platformController.listTenants);
platformRouter.post(
  "/tenants",
  validate(createTenantSchema),
  platformController.createTenant,
);
platformRouter.get(
  "/tenants/:id",
  validate(tenantIdSchema),
  platformController.getTenant,
);
platformRouter.patch(
  "/tenants/:id",
  validate(updateTenantSchema),
  platformController.updateTenant,
);
platformRouter.put(
  "/tenants/:id/modules",
  validate(updateTenantModulesSchema),
  platformController.updateModules,
);
platformRouter.get(
  "/tenants/:id/admins",
  validate(tenantIdSchema),
  platformController.listAdmins,
);
platformRouter.post(
  "/tenants/:id/admins",
  validate(addTenantAdminSchema),
  platformController.addAdmin,
);
platformRouter.post(
  "/tenants/:id/admins/:userId/reset-password",
  validate(tenantAdminSchema),
  platformController.resetAdminPassword,
);
platformRouter.put(
  "/tenants/:id/logo",
  validate(tenantIdSchema),
  tenantLogoUpload,
  platformController.uploadLogo,
);
platformRouter.delete(
  "/tenants/:id/logo",
  validate(tenantIdSchema),
  platformController.removeLogo,
);
platformRouter.get(
  "/tenants/:id/kvkk",
  validate(tenantIdSchema),
  platformController.getKvkk,
);
platformRouter.put(
  "/tenants/:id/kvkk",
  validate(updateTenantKvkkSchema),
  platformController.updateKvkk,
);
platformRouter.post(
  "/tenants/:id/kvkk/metin",
  validate(publishDisclosureSchema),
  platformController.publishDisclosure,
);
platformRouter.get(
  "/tenants/:id/mail",
  validate(tenantIdSchema),
  platformController.getMail,
);
platformRouter.put(
  "/tenants/:id/mail",
  validate(saveTenantMailSchema),
  platformController.saveMail,
);
platformRouter.delete(
  "/tenants/:id/mail",
  validate(tenantIdSchema),
  platformController.removeMail,
);
platformRouter.post(
  "/tenants/:id/mail/test",
  validate(testTenantMailSchema),
  platformController.testMail,
);
platformRouter.get(
  "/tenants/:id/qr",
  validate(tenantIdSchema),
  platformController.getQr,
);
platformRouter.post(
  "/tenants/:id/qr/renew",
  validate(tenantIdSchema),
  platformController.renewQr,
);

// ÇSYS QR lokasyonları: firma beceremezse biz onun yerine gireriz
platformRouter.get(
  "/tenants/:id/locations",
  validate(tenantIdSchema),
  platformController.listLocations,
);
platformRouter.post(
  "/tenants/:id/locations",
  validate(tenantIdSchema),
  platformController.createLocation,
);
platformRouter.post(
  "/tenants/:id/locations/import-env",
  validate(tenantIdSchema),
  platformController.importEnvOffices,
);
platformRouter.patch(
  "/tenants/:id/locations/:locationId",
  validate(tenantLocationSchema),
  platformController.updateLocation,
);
platformRouter.delete(
  "/tenants/:id/locations/:locationId",
  validate(tenantLocationSchema),
  platformController.removeLocation,
);
