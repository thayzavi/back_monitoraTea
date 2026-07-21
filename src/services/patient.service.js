import bcrypt from "bcryptjs";
import {
  User,
  GuardianProfile,
  Patient,
  PatientGuardianLink,
  PatientProfessionalLink,
  Invitation,
  Notification,
  AuditLog,
} from "../models/index.js";
import { randomToken, hashToken, normalizeEmail } from "../utils/security.js";
import { sendMail } from "./mail.service.js";
import { env } from "../config/env.js";
export async function createPatient(doctor, input, meta = {}) {
  const session = await Patient.startSession();
  let invitationToken;
  let result;
  const createAccess = input.guardian.createAccess;
  await session.withTransaction(async () => {
    let guardian = await User.findOne({
      email: normalizeEmail(input.guardian.email),
    }).session(session);
    if (guardian && guardian.role !== "responsavel")
      throw new Error("E-mail pertence a outro perfil.");
    if (!guardian) {
      const passwordHash = createAccess
        ? await bcrypt.hash(input.guardian.password, 12)
        : undefined;
      [guardian] = await User.create(
        [
          {
            name: input.guardian.name,
            email: normalizeEmail(input.guardian.email),
            phone: input.guardian.phone,
            passwordHash,
            role: "responsavel",
            status: createAccess ? "ativo" : "pendente",
            emailVerified: createAccess,
          },
        ],
        { session },
      );
      await GuardianProfile.create(
        [{ userId: guardian.id, kinship: input.guardian.kinship }],
        { session },
      );
    } else if (createAccess && guardian.status === "pendente") {
      guardian.passwordHash = await bcrypt.hash(input.guardian.password, 12);
      guardian.status = "ativo";
      guardian.emailVerified = true;
      await guardian.save({ session });
    }
    const data = { ...input };
    delete data.guardian;
    const [patient] = await Patient.create(
      [
        {
          ...data,
          createdByDoctorId: doctor.id,
          status: guardian.status === "ativo" ? "ativo" : "aguardando_ativacao",
        },
      ],
      { session },
    );
    await PatientProfessionalLink.create(
      [
        {
          patientId: patient.id,
          professionalId: doctor.id,
          role: "principal",
          status: "ativo",
        },
      ],
      { session },
    );
    await PatientGuardianLink.updateOne(
      { patientId: patient.id, guardianId: guardian.id },
      {
        $set: {
          kinship: input.guardian.kinship,
          isPrimary: input.guardian.isPrimary,
          status: guardian.status === "ativo" ? "ativo" : "pendente",
        },
      },
      { upsert: true, session },
    );
    if (!createAccess && guardian.status !== "ativo") {
      invitationToken = randomToken();
      await Invitation.create(
        [
          {
            guardianId: guardian.id,
            patientId: patient.id,
            doctorId: doctor.id,
            tokenHash: hashToken(invitationToken),
            expiresAt: new Date(Date.now() + 72 * 3600000),
          },
        ],
        { session },
      );
    }
    await Notification.create(
      [
        {
          userId: guardian.id,
          patientId: patient.id,
          type: createAccess ? "sistema" : "convite",
          title: createAccess ? "Acesso criado" : "Convite para o MonitoraTEA",
          message: `Você foi vinculado(a) a ${patient.fullName}.`,
        },
      ],
      { session },
    );
    await AuditLog.create(
      [
        {
          userId: doctor.id,
          action: "cadastro_paciente",
          entityType: "Patient",
          entityId: patient.id,
          metadata: { guardianAccessCreated: createAccess },
          ...meta,
        },
      ],
      { session },
    );
    result = { patient, guardian };
  });
  session.endSession();
  if (invitationToken)
    sendMail({
      to: result.guardian.email,
      subject: "Ative seu acesso ao MonitoraTEA",
      text: `Acesse ${env.FRONTEND_URL}/convite?token=${invitationToken}. O link expira em 72 horas.`,
    }).catch(console.error);
  return {
    ...result,
    accessCreated: createAccess || result.guardian.status === "ativo",
    invitationSent: Boolean(invitationToken),
    ...(env.NODE_ENV === "development" && invitationToken
      ? { developmentInvitationToken: invitationToken }
      : {}),
  };
}
