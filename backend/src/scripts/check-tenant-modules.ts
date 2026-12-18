/**
 * Kontrol: permissions.ts'teki her yetki tenant-modules.ts'te tam bir yere
 * (çekirdek ya da tek bir modül) bağlı mı?
 * Kullanım: npm run check:tenant-modules
 */
import { findTenantModuleProblems } from "../constants/tenant-modules.js";

const problems = findTenantModuleProblems();

if (problems.length > 0) {
    console.error("Modül eşlemesinde sorun var (src/constants/tenant-modules.ts):");
    for (const problem of problems) console.error(`  - ${problem}`);
    process.exit(1);
}

console.log("Modül eşlemesi tamam: her yetki tek bir yere bağlı.");