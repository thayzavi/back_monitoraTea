import crypto from "crypto";

export const randomToken = () => crypto.randomBytes(48).toString("hex");
export const hashToken = (token) =>
  crypto.createHash("sha256").update(token).digest("hex");
export const normalizeEmail = (email) => email.trim().toLowerCase();
