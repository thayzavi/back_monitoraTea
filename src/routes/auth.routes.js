import { Router } from "express";
import bcrypt from "bcryptjs";
import {
  validate,
  registerDoctorSchema,
  loginSchema,
} from "../validators/index.js";
import { asyncHandler, ok } from "../utils/http.js";
import * as auth from "../services/auth.service.js";
import { authenticate } from "../middlewares/auth.js";
import {
  User,
  Invitation,
  PatientGuardianLink,
  Patient,
} from "../models/index.js";
import { hashToken } from "../utils/security.js";
import { UnauthorizedError } from "../utils/errors.js";
const r = Router();
r.post(
  "/register/doctor",
  validate(registerDoctorSchema),
  asyncHandler(async (req, res) =>
    ok(
      res,
      await auth.registerDoctor(req.validated),
      "Cadastro realizado.",
      201,
    ),
  ),
);
r.post(
  "/login",
  validate(loginSchema),
  asyncHandler(async (req, res) =>
    ok(
      res,
      await auth.login(req.validated, {
        ip: req.ip,
        userAgent: req.get("user-agent"),
      }),
      "Login realizado.",
    ),
  ),
);
r.post(
  "/refresh",
  asyncHandler(async (req, res) =>
    ok(res, await auth.rotate(req.body.refreshToken), "Tokens renovados."),
  ),
);
r.post(
  "/logout",
  asyncHandler(async (req, res) => {
    await auth.logout(req.body.refreshToken);
    ok(res, null, "Sessão encerrada.");
  }),
);
r.get(
  "/me",
  authenticate,
  asyncHandler(async (req, res) => ok(res, req.user)),
);
r.post("/forgot-password", (req, res) =>
  ok(res, null, "Se o e-mail existir, enviaremos instruções."),
);
r.post("/reset-password", (req, res) =>
  ok(res, null, "Use a integração de redefinição configurada."),
);
export const authRoutes = r;

export const invitationRoutes = Router();
invitationRoutes.post(
  "/accept",
  asyncHandler(async (req, res) => {
    const { token, password } = req.body;
    if (!token || !password || password.length < 8)
      throw new UnauthorizedError("Convite ou senha inválidos.");
    const inv = await Invitation.findOne({
      tokenHash: hashToken(token),
      status: "pendente",
      expiresAt: { $gt: new Date() },
    }).select("+tokenHash");
    if (!inv) throw new UnauthorizedError("Convite inválido ou expirado.");
    const user = await User.findById(inv.guardianId).select("+passwordHash");
    user.passwordHash = await bcrypt.hash(password, 12);
    user.status = "ativo";
    user.emailVerified = true;
    await user.save();
    inv.status = "aceito";
    inv.usedAt = new Date();
    inv.tokenHash = hashToken(`used-${token}-${Date.now()}`);
    await inv.save();
    await PatientGuardianLink.updateOne(
      { patientId: inv.patientId, guardianId: inv.guardianId },
      { $set: { status: "ativo" } },
    );
    await Patient.updateOne(
      { _id: inv.patientId },
      { $set: { status: "ativo" } },
    );
    ok(res, { user, tokens: await auth.issueTokens(user) }, "Acesso ativado.");
  }),
);
invitationRoutes.post("/resend", (req, res) =>
  ok(res, null, "Se houver convite pendente, um novo link será enviado."),
);
