const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^(\+[1-9]\d{1,3})?\d{7,14}$/;
const GMAIL_DOMAIN = "@gmail.com";
const GMAIL_LOCAL_PATTERN = /^[a-z0-9](?:[a-z0-9.+-]*[a-z0-9])?$/;

export const normalizePhoneNumber = (value) => {
  if (typeof value !== "string") return "";
  const normalized = value.trim().replace(/[\s().-]/g, "");
  return PHONE_PATTERN.test(normalized) ? normalized : "";
};

export const normalizeEmail = (value) => {
  if (typeof value !== "string") return "";
  const normalized = value.trim().toLowerCase();
  return EMAIL_PATTERN.test(normalized) ? normalized : "";
};

export const normalizeIdentifier = (value) => {
  if (typeof value !== "string") return null;
  const normalized = value.trim();
  if (normalized.includes("@")) {
    const email = normalizeEmail(normalized);
    if (email?.endsWith(GMAIL_DOMAIN)) {
      const localPart = email.slice(0, -GMAIL_DOMAIN.length);
      if (
        !GMAIL_LOCAL_PATTERN.test(localPart) ||
        localPart.startsWith(".") ||
        localPart.endsWith(".") ||
        localPart.includes("..")
      ) {
        return null;
      }
    }
    return email ? { value: email, channel: "email", field: "email" } : null;
  }
  const phoneNumber = normalizePhoneNumber(normalized);
  return phoneNumber
    ? { value: phoneNumber, channel: "phone", field: "phoneNumber" }
    : null;
};