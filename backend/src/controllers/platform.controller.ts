import type { NextFunction, Request, Response } from "express";

import type {
  AddTenantAdminBody,
  CreateTenantBody,
  PublishDisclosureBody,
  SaveTenantMailBody,
  UpdateTenantKvkkBody,
  UpdateTenantBody,
  UpdateTenantModulesBody,
} from "../schemas/platform.schema.js";
import type * as PlatformTenantService from "../services/platform-tenant.service.js";
import { HTTP_STATUS } from "../utils/http-status.js";

type Handler = (req: Request, res: Response) => Promise<void>;

/** Hataları Express'e ileten ortak sarmalayıcı */
function handle(handler: Handler) {
  return async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      await handler(req, res);
    } catch (error) {
      next(error);
    }
  };
}

const idOf = (req: Request) => Number(req.params.id);

/** Koqpit firma yönetimi (Firmalar ekranı) */
export class PlatformController {
  constructor(private readonly service: typeof PlatformTenantService) {}

  /** Bütün firmalar ve firma formundaki modül seçenekleri */
  listTenants = handle(async (_req, res) => {
    res.status(HTTP_STATUS.OK).json({
      tenants: await this.service.listTenants(),
      modules: this.service.sellableModules(),
    });
  });

  getTenant = handle(async (req, res) => {
    res.status(HTTP_STATUS.OK).json({
      tenant: await this.service.getTenant(idOf(req)),
      modules: this.service.moduleOptions(idOf(req)),
    });
  });

  /** Firma adı, aktif / pasif */
  updateTenant = handle(async (req, res) => {
    res.status(HTTP_STATUS.OK).json({
      tenant: await this.service.updateTenant(
        idOf(req),
        req.body as UpdateTenantBody,
      ),
      modules: this.service.moduleOptions(idOf(req)),
    });
  });

  updateModules = handle(async (req, res) => {
    const { modules } = req.body as UpdateTenantModulesBody;
    res.status(HTTP_STATUS.OK).json({
      tenant: await this.service.updateTenantModules(idOf(req), modules),
      modules: this.service.moduleOptions(idOf(req)),
    });
  });

  createTenant = handle(async (req, res) => {
    const result = await this.service.createTenant(
      req.body as CreateTenantBody,
    );
    res.status(HTTP_STATUS.CREATED).json({
      tenant: await this.service.getTenant(result.tenant.id),
      admin: result.admin,
    });
  });

  /* ---------- Yöneticiler ---------- */

  listAdmins = handle(async (req, res) => {
    res
      .status(HTTP_STATUS.OK)
      .json({ admins: await this.service.listTenantAdmins(idOf(req)) });
  });

  addAdmin = handle(async (req, res) => {
    const admins = await this.service.addTenantAdmin(
      idOf(req),
      req.body as AddTenantAdminBody,
    );
    res
      .status(HTTP_STATUS.CREATED)
      .json({ admins, tenant: await this.service.getTenant(idOf(req)) });
  });

  resetAdminPassword = handle(async (req, res) => {
    if (!req.user)
      throw new Error("Authenticated user information is missing.");
    const admins = await this.service.resetTenantAdminPassword(
      idOf(req),
      Number(req.params.userId),
      req.user.id,
    );
    res.status(HTTP_STATUS.OK).json({ admins });
  });

  /* ---------- Logo ---------- */

  uploadLogo = handle(async (req, res) => {
    const { scale } = req.body as { scale?: string };
    const result = await this.service.setTenantLogo(
      idOf(req),
      req.file!.buffer,
      scale === undefined ? undefined : Number(scale),
    );
    res
      .status(HTTP_STATUS.OK)
      .json({ ...result, modules: this.service.moduleOptions(idOf(req)) });
  });

  removeLogo = handle(async (req, res) => {
    res.status(HTTP_STATUS.OK).json({
      tenant: await this.service.removeTenantLogo(idOf(req)),
      modules: this.service.moduleOptions(idOf(req)),
    });
  });

  /* ---------- KVKK ---------- */

  getKvkk = handle(async (req, res) => {
    res
      .status(HTTP_STATUS.OK)
      .json({ kvkk: await this.service.getTenantKvkk(idOf(req)) });
  });

  updateKvkk = handle(async (req, res) => {
    const kvkk = await this.service.updateTenantKvkkInfo(
      idOf(req),
      req.body as UpdateTenantKvkkBody,
    );
    res
      .status(HTTP_STATUS.OK)
      .json({ kvkk, tenant: await this.service.getTenant(idOf(req)) });
  });

  publishDisclosure = handle(async (req, res) => {
    const kvkk = await this.service.publishTenantDisclosure(
      idOf(req),
      req.body as PublishDisclosureBody,
    );
    res
      .status(HTTP_STATUS.CREATED)
      .json({ kvkk, tenant: await this.service.getTenant(idOf(req)) });
  });

  /* ---------- E-posta ---------- */

  getMail = handle(async (req, res) => {
    res
      .status(HTTP_STATUS.OK)
      .json({ mail: await this.service.getTenantMail(idOf(req)) });
  });

  saveMail = handle(async (req, res) => {
    const mail = await this.service.saveTenantMail(
      idOf(req),
      req.body as SaveTenantMailBody,
    );
    res
      .status(HTTP_STATUS.OK)
      .json({ mail, tenant: await this.service.getTenant(idOf(req)) });
  });

  removeMail = handle(async (req, res) => {
    const mail = await this.service.removeTenantMail(idOf(req));
    res
      .status(HTTP_STATUS.OK)
      .json({ mail, tenant: await this.service.getTenant(idOf(req)) });
  });

  testMail = handle(async (req, res) => {
    await this.service.sendTenantTestMail(
      idOf(req),
      String((req.body as { to: string }).to),
    );
    res.status(HTTP_STATUS.NO_CONTENT).end();
  });

  /* ---------- ÇSYS QR ---------- */

  getQr = handle(async (req, res) => {
    res
      .status(HTTP_STATUS.OK)
      .json({ qr: await this.service.getTenantQr(idOf(req)) });
  });

  renewQr = handle(async (req, res) => {
    const qr = await this.service.renewTenantQr(idOf(req));
    res
      .status(HTTP_STATUS.OK)
      .json({ qr, tenant: await this.service.getTenant(idOf(req)) });
  });

  // ÇSYS QR lokasyonları: yanıtlar firmanın kendi sayfasıyla aynı biçimde ({ data })
  listLocations = handle(async (req, res) => {
    res
      .status(HTTP_STATUS.OK)
      .json({ data: await this.service.listTenantLocations(idOf(req)) });
  });

  createLocation = handle(async (req, res) => {
    res.status(HTTP_STATUS.CREATED).json({
      data: await this.service.createTenantLocation(idOf(req), req.body),
    });
  });

  updateLocation = handle(async (req, res) => {
    res.status(HTTP_STATUS.OK).json({
      data: await this.service.updateTenantLocation(
        idOf(req),
        req.params.locationId,
        req.body,
      ),
    });
  });

  removeLocation = handle(async (req, res) => {
    await this.service.deleteTenantLocation(idOf(req), req.params.locationId);
    res.status(HTTP_STATUS.NO_CONTENT).send();
  });

  importEnvOffices = handle(async (req, res) => {
    res
      .status(HTTP_STATUS.OK)
      .json({ data: await this.service.importTenantEnvOffices(idOf(req)) });
  });
}
