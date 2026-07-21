import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import {
  User,
  DoctorProfile,
  RefreshToken,
  AuditLog,
} from "../models/index.js";
import { env } from "../config/env.js";
import { ConflictError, UnauthorizedError } from "../utils/errors.js";
import { hashToken, normalizeEmail, randomToken } from "../utils/security.js";

const access = (user) =>
  jwt.sign({ sub: user.id, role: user.role }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN,
  });
const refreshExpiry = () => new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
export async function issueTokens(user, oldToken = null) {
  const refreshToken = randomToken(),
    tokenHash = hashToken(refreshToken);
  await RefreshToken.create({
    userId: user.id,
    tokenHash,
    expiresAt: refreshExpiry(),
  });
  if (oldToken)
    await RefreshToken.updateOne(
      { tokenHash: hashToken(oldToken), revokedAt: null },
      { $set: { revokedAt: new Date(), replacedByHash: tokenHash } },
    );
  return {
    accessToken: access(user),
    refreshToken,
    expiresIn: env.JWT_EXPIRES_IN,
  };
}
export async function registerDoctor(input) {
  const email = normalizeEmail(input.email);
  if (await User.exists({ email }))
    throw new ConflictError("E-mail já cadastrado.");
  const passwordHash = await bcrypt.hash(input.password, 12);
  const user = await User.create({
    name: input.name,
    email,
    passwordHash,
    phone: input.phone,
    role: "medico",
    status: "ativo",
    emailVerified: false,
  });
  try {
    await DoctorProfile.create({
      userId: user.id,
      crm: input.crm,
      crmState: input.crmState,
      specialty: input.specialty,
      institution: input.institution,
      professionalEmail: input.professionalEmail,
      linkCode: `MT-${randomToken().slice(0, 8).toUpperCase()}`,
    });
  } catch (e) {
    await User.deleteOne({ _id: user.id });
    throw e;
  }
  return { user, tokens: await issueTokens(user) };
}
export async function login(input, meta = {}) {
  const user = await User.findOne({
    email: normalizeEmail(input.email),
  }).select("+passwordHash");
  if (
    !user?.passwordHash ||
    !(await bcrypt.compare(input.password, user.passwordHash))
  )
    throw new UnauthorizedError("E-mail ou senha inválidos.");
  if (user.status !== "ativo")
    throw new UnauthorizedError("Conta indisponível para acesso.");
  user.lastLoginAt = new Date();
  await user.save();
  await AuditLog.create({
    userId: user.id,
    action: "login",
    entityType: "User",
    entityId: user.id,
    ...meta,
  });
  user.passwordHash = undefined;
  return { user, tokens: await issueTokens(user) };
}
export async function rotate(token) {
  const record = await RefreshToken.findOne({
    tokenHash: hashToken(token),
    revokedAt: null,
    expiresAt: { $gt: new Date() },
  });
  if (!record)
    throw new UnauthorizedError("Refresh token inválido ou expirado.");
  const user = await User.findById(record.userId);
  if (!user || user.status !== "ativo") throw new UnauthorizedError();
  return issueTokens(user, token);
}
export async function logout(token) {
  if (token)
    await RefreshToken.updateOne(
      { tokenHash: hashToken(token) },
      { $set: { revokedAt: new Date() } },
    );
}
