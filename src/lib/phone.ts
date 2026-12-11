// Egyptian mobile numbers, written any way a customer might type them:
// Arabic digits (٠١٠…), spaces, dashes, +20 / 0020 → always stored as 01xxxxxxxxx.
export function normalizePhone(raw: string) {
  const western = raw.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
  return western.replace(/[\s\-()]/g, "").replace(/^(\+20|0020)/, "0");
}

export const EGYPT_MOBILE = /^01[0125]\d{8}$/;
