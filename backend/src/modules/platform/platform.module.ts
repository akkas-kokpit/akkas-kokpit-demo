import { PlatformController } from "../../controllers/platform.controller.js";
import * as platformTenantService from "../../services/platform-tenant.service.js";

export const platformController = new PlatformController(platformTenantService);
