import type { UserRoleValue } from "../utils/user-role.js";
import type { Permission } from "../constants/permissions.js";

export type LoginInput = {
  email: string;
  password: string;
};

export type ChangePasswordInput = {
  currentPassword: string;
  newPassword: string;
};

export type AuthUser = {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  role: UserRoleValue;
  isActive: boolean;
  mustChangePassword: boolean;
  createdAt: string;
  updatedAt: string;
  /** Kullanıcının aktif modül kodları (örn. ["SATIS"]) */
  modules: string[];
  /** Üyesi ya da yöneticisi olduğu ekiplerin adları (örn. ["OSGB", "KVK"]) */
  teams: string[];
  /** Rollerinden ve kişiye özel izinlerinden gelen geçerli izinler */
  permissions: Permission[];
  /** Kişi kartındaki cinsiyet (MALE / FEMALE); kart yoksa null. Avatar için */
  gender?: string | null;
  /** Profil fotoğrafının adresi (/auth/photos/...); yoksa null */
  /** Profil fotoğrafının adresi (/auth/photos/...); yoksa null */
  photoUrl?: string | null;
  /** Kişinin firması: ekranın üstünde firma adı gösterilir; modules = firmada açık modüller */
  tenant: AuthTenant;
};

export type AuthTenant = {
  id: number;
  slug: string;
  name: string;
  /** Firma logosunun adresi (/tenant-logos/...; API adresinin arkasına eklenir); yoksa null */
  logoUrl: string | null;
  /** Logonun menüdeki boyutu, yüzde (100: olağan) */
  logoScale: number;
  modules: string[];
  /** Firmanın açık modüllerine göre verilebilecek yetkiler (Yetkilendirme ekranı bunları gösterir) */
  allowedPermissions: string[];
};

export type AuthResponse = {
  user: AuthUser;
  accessToken: string;
};

export type AuthProfileResponse = {
  user: AuthUser;
};