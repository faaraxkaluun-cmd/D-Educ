export const LOGIN_DOMAIN = "comptes.djibouti-ai.app";

/** Turns an identifier (or e-mail) typed at login into the e-mail used by auth. */
export function loginEmail(id: string) {
  const v = id.trim().toLowerCase();
  return v.includes("@") ? v : `${v}@${LOGIN_DOMAIN}`;
}

export function slugName(name: string) {
  return name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, ".").replace(/^\.|\.$/g, "").slice(0, 20) || "user";
}
