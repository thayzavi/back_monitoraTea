import mongoose from "mongoose";
const { Schema, model } = mongoose;
const opts = { timestamps: true };
const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: { type: String, select: false },
    phone: String,
    avatarUrl: String,
    role: { type: String, enum: ["medico", "responsavel"], required: true },
    status: {
      type: String,
      enum: ["pendente", "ativo", "bloqueado", "inativo"],
      default: "pendente",
    },
    emailVerified: { type: Boolean, default: false },
    lastLoginAt: Date,
  },
  opts,
);
userSchema.set("toJSON", {
  transform: (_, r) => {
    delete r.passwordHash;
    delete r.__v;
    return r;
  },
});
export const User = model("User", userSchema);
export const DoctorProfile = model(
  "DoctorProfile",
  new Schema(
    {
      userId: {
        type: Schema.Types.ObjectId,
        ref: "User",
        unique: true,
        required: true,
      },
      crm: { type: String, required: true },
      crmState: { type: String, required: true, uppercase: true },
      professionalRegistry: String,
      specialty: { type: String, required: true },
      otherSpecialties: [String],
      institution: String,
      graduationYear: Number,
      bio: String,
      professionalEmail: String,
      linkCode: { type: String, unique: true, required: true },
      verificationStatus: {
        type: String,
        enum: ["nao_verificado", "pendente", "verificado"],
        default: "nao_verificado",
      },
    },
    opts,
  ).index({ crm: 1, crmState: 1 }, { unique: true }),
);
export const GuardianProfile = model(
  "GuardianProfile",
  new Schema(
    {
      userId: {
        type: Schema.Types.ObjectId,
        ref: "User",
        unique: true,
        required: true,
      },
      kinship: String,
      secondaryPhone: String,
      notificationPreferences: {
        email: { type: Boolean, default: true },
        inApp: { type: Boolean, default: true },
      },
    },
    opts,
  ),
);
export const Patient = model(
  "Patient",
  new Schema(
    {
      fullName: { type: String, required: true },
      avatarUrl: String,
      birthDate: { type: Date, required: true },
      gender: String,
      city: String,
      state: String,
      diagnosis: String,
      cid: String,
      diagnosisDate: Date,
      supportLevel: String,
      communicationType: String,
      socializationProfile: String,
      routineAdaptation: String,
      specialInterests: [String],
      knownTriggers: [String],
      sensorySensitivities: [String],
      strategiesThatHelp: [String],
      allergies: [String],
      foodRestrictions: [String],
      healthInsurance: String,
      generalNotes: String,
      status: {
        type: String,
        enum: ["aguardando_ativacao", "ativo", "inativo", "arquivado"],
        default: "aguardando_ativacao",
      },
      createdByDoctorId: {
        type: Schema.Types.ObjectId,
        ref: "User",
        required: true,
      },
    },
    opts,
  ),
);
export const PatientGuardianLink = model(
  "PatientGuardianLink",
  new Schema(
    {
      patientId: {
        type: Schema.Types.ObjectId,
        ref: "Patient",
        required: true,
      },
      guardianId: { type: Schema.Types.ObjectId, ref: "User", required: true },
      kinship: String,
      isPrimary: { type: Boolean, default: false },
      status: {
        type: String,
        enum: ["ativo", "pendente", "removido"],
        default: "pendente",
      },
    },
    opts,
  ).index({ patientId: 1, guardianId: 1 }, { unique: true }),
);
export const PatientProfessionalLink = model(
  "PatientProfessionalLink",
  new Schema(
    {
      patientId: {
        type: Schema.Types.ObjectId,
        ref: "Patient",
        required: true,
      },
      professionalId: {
        type: Schema.Types.ObjectId,
        ref: "User",
        required: true,
      },
      role: {
        type: String,
        enum: ["principal", "secundario"],
        default: "principal",
      },
      status: {
        type: String,
        enum: ["ativo", "pendente", "removido"],
        default: "ativo",
      },
      permissions: {
        type: [String],
        default: [
          "visualizar",
          "editar_paciente",
          "notas",
          "consultas",
          "relatorios",
        ],
      },
    },
    opts,
  ).index({ patientId: 1, professionalId: 1 }, { unique: true }),
);
export const BehavioralEvent = model(
  "BehavioralEvent",
  new Schema(
    {
      patientId: {
        type: Schema.Types.ObjectId,
        ref: "Patient",
        required: true,
        index: true,
      },
      createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
      eventType: {
        type: String,
        enum: [
          "crise",
          "ansiedade",
          "irritabilidade",
          "sobrecarga_sensorial",
          "comportamento_positivo",
          "outro",
        ],
        required: true,
      },
      customEventType: { type: String, trim: true, maxlength: 80 },
      intensity: {
        type: String,
        enum: ["leve", "media", "alta", "muito_alta"],
        required: true,
      },
      startDateTime: { type: Date, required: true, index: true },
      durationMinutes: { type: Number, min: 0 },
      environment: String,
      peoplePresent: [String],
      emotionalStateBefore: String,
      triggers: [String],
      strategiesUsed: [String],
      strategyEffectiveness: {
        type: String,
        enum: ["nao_ajudou", "pouco", "ajudou", "muito"],
      },
      notes: String,
      favorite: { type: Boolean, default: false },
      attachments: [
        { url: String, name: String, mimeType: String, size: Number },
      ],
    },
    opts,
  ),
);
export const ClinicalNote = model(
  "ClinicalNote",
  new Schema(
    {
      patientId: {
        type: Schema.Types.ObjectId,
        ref: "Patient",
        required: true,
      },
      doctorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
      title: { type: String, required: true },
      content: { type: String, required: true },
      category: {
        type: String,
        enum: ["observacao", "recomendacao", "evolucao", "encaminhamento"],
        required: true,
      },
      visibility: {
        type: String,
        enum: ["medicos", "responsaveis"],
        default: "medicos",
      },
    },
    opts,
  ),
);
export const Appointment = model(
  "Appointment",
  new Schema(
    {
      patientId: {
        type: Schema.Types.ObjectId,
        ref: "Patient",
        required: true,
      },
      doctorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
      guardianIds: [{ type: Schema.Types.ObjectId, ref: "User" }],
      title: { type: String, required: true },
      dateTime: { type: Date, required: true },
      durationMinutes: { type: Number, default: 60 },
      modality: {
        type: String,
        enum: ["presencial", "online"],
        required: true,
      },
      location: String,
      meetingUrl: String,
      notes: String,
      status: {
        type: String,
        enum: [
          "agendada",
          "confirmada",
          "cancelada",
          "concluida",
          "nao_compareceu",
        ],
        default: "agendada",
      },
      confirmationStatus: {
        type: String,
        enum: ["pendente", "confirmada", "cancelamento_solicitado"],
        default: "pendente",
      },
      cancellationReason: String,
      rescheduledAt: Date,
      previousDateTime: Date,
    },
    opts,
  ),
);
export const Notification = model(
  "Notification",
  new Schema(
    {
      userId: {
        type: Schema.Types.ObjectId,
        ref: "User",
        required: true,
        index: true,
      },
      patientId: { type: Schema.Types.ObjectId, ref: "Patient" },
      type: String,
      title: String,
      message: String,
      relatedEntityType: String,
      relatedEntityId: Schema.Types.ObjectId,
      readAt: Date,
    },
    opts,
  ),
);
export const Invitation = model(
  "Invitation",
  new Schema(
    {
      guardianId: { type: Schema.Types.ObjectId, ref: "User", required: true },
      patientId: {
        type: Schema.Types.ObjectId,
        ref: "Patient",
        required: true,
      },
      doctorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
      tokenHash: { type: String, required: true, select: false },
      expiresAt: { type: Date, required: true },
      usedAt: Date,
      status: {
        type: String,
        enum: ["pendente", "aceito", "expirado", "cancelado"],
        default: "pendente",
      },
    },
    opts,
  ),
);
export const RefreshToken = model(
  "RefreshToken",
  new Schema(
    {
      userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
      tokenHash: { type: String, required: true, unique: true },
      expiresAt: { type: Date, required: true },
      revokedAt: Date,
      replacedByHash: String,
    },
    opts,
  ),
);
export const Insight = model(
  "Insight",
  new Schema(
    {
      patientId: {
        type: Schema.Types.ObjectId,
        ref: "Patient",
        required: true,
      },
      periodStart: Date,
      periodEnd: Date,
      type: String,
      title: String,
      description: String,
      confidence: Number,
      evidence: Schema.Types.Mixed,
      importance: String,
      status: { type: String, default: "ativo" },
      generatedBy: {
        type: String,
        enum: ["regra", "ia", "mock"],
        default: "regra",
      },
    },
    opts,
  ),
);
export const AuditLog = model(
  "AuditLog",
  new Schema(
    {
      userId: { type: Schema.Types.ObjectId, ref: "User" },
      action: String,
      entityType: String,
      entityId: Schema.Types.ObjectId,
      metadata: Schema.Types.Mixed,
      ip: String,
      userAgent: String,
      createdAt: { type: Date, default: Date.now },
    },
    { versionKey: false },
  ),
);
