import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import {
  User,
  PatientProfessionalLink,
  PatientGuardianLink,
} from "../models/index.js";
import { ForbiddenError, UnauthorizedError } from "../utils/errors.js";
export async function authenticate(req, res, next) {
  try {
    const token = req.headers.authorization?.replace(/^Bearer\s+/i, "");
    if (!token) throw new UnauthorizedError();
    const payload = jwt.verify(token, env.JWT_SECRET);
    const user = await User.findById(payload.sub);
    if (!user || user.status !== "ativo") throw new UnauthorizedError();
    req.user = user;
    next();
  } catch (e) {
    next(
      e instanceof UnauthorizedError
        ? e
        : new UnauthorizedError("Token inválido ou expirado."),
    );
  }
}
export const authorize =
  (...roles) =>
  (req, res, next) =>
    roles.includes(req.user.role) ? next() : next(new ForbiddenError());
export async function requirePatientAccess(req, res, next) {
  try {
    const patientId = req.params.patientId || req.body.patientId;
    const query =
      req.user.role === "medico"
        ? { patientId, professionalId: req.user.id, status: "ativo" }
        : { patientId, guardianId: req.user.id, status: "ativo" };
    const Model =
      req.user.role === "medico"
        ? PatientProfessionalLink
        : PatientGuardianLink;
    if (!patientId || !(await Model.exists(query)))
      throw new ForbiddenError(
        "Você não possui vínculo ativo com este paciente.",
      );
    next();
  } catch (e) {
    next(e);
  }
}
