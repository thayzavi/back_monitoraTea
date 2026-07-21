import { z } from "zod";
export const registerDoctorSchema = z.object({
  name: z.string().min(3),
  email: z.string().email(),
  phone: z.string().optional(),
  password: z
    .string()
    .min(8)
    .regex(/[A-Z]/, "Inclua uma letra maiúscula")
    .regex(/[0-9]/, "Inclua um número"),
  crm: z.string().min(3),
  crmState: z.string().length(2),
  specialty: z.string().min(2),
  institution: z.string().optional(),
  professionalEmail: z.string().email().optional(),
});
export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});
export const patientSchema = z.object({
  fullName: z.string().min(3),
  birthDate: z.coerce.date().max(new Date()),
  gender: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  diagnosis: z.string().optional(),
  cid: z.string().optional(),
  diagnosisDate: z.coerce.date().optional(),
  supportLevel: z.string().optional(),
  generalNotes: z.string().optional(),
  knownTriggers: z.array(z.string()).optional(),
  sensorySensitivities: z.array(z.string()).optional(),
  guardian: z
    .object({
      name: z.string().min(3),
      email: z.string().email(),
      phone: z.string().optional(),
      kinship: z.string().min(2),
      isPrimary: z.boolean().default(true),
      createAccess: z.boolean().default(false),
      password: z
        .string()
        .min(8)
        .regex(/[A-Z]/, "Inclua uma letra maiúscula")
        .regex(/[0-9]/, "Inclua um número")
        .optional(),
    })
    .superRefine((guardian, context) => {
      if (guardian.createAccess && !guardian.password)
        context.addIssue({
          code: "custom",
          path: ["password"],
          message: "Informe a senha para criar o acesso.",
        });
    }),
});
export const eventSchema = z
  .object({
    eventType: z.enum([
      "crise",
      "ansiedade",
      "irritabilidade",
      "sobrecarga_sensorial",
      "comportamento_positivo",
      "outro",
    ]),
    customEventType: z.string().trim().min(2).max(80).optional(),
    intensity: z.enum(["leve", "media", "alta", "muito_alta"]),
    startDateTime: z.coerce.date(),
    durationMinutes: z.coerce.number().min(0).max(1440).optional(),
    environment: z.string().optional(),
    peoplePresent: z.array(z.string()).default([]),
    emotionalStateBefore: z.string().optional(),
    triggers: z.array(z.string()).default([]),
    strategiesUsed: z.array(z.string()).default([]),
    strategyEffectiveness: z
      .enum(["nao_ajudou", "pouco", "ajudou", "muito"])
      .optional(),
    notes: z.string().max(5000).optional(),
    favorite: z.boolean().default(false),
  })
  .superRefine((event, context) => {
    if (event.eventType === "outro" && !event.customEventType)
      context.addIssue({
        code: "custom",
        path: ["customEventType"],
        message: "Dê um nome ao evento personalizado.",
      });
  });
export const appointmentSchema = z
  .object({
    patientId: z.string(),
    title: z.string().min(3),
    dateTime: z.coerce
      .date()
      .refine((d) => d > new Date(), "A data deve estar no futuro."),
    durationMinutes: z.coerce.number().min(15).max(480).default(60),
    modality: z.enum(["presencial", "online"]),
    location: z.string().optional(),
    meetingUrl: z.string().url().optional(),
    notes: z.string().optional(),
  })
  .superRefine((v, c) => {
    if (v.modality === "online" && !v.meetingUrl)
      c.addIssue({
        code: "custom",
        path: ["meetingUrl"],
        message: "Link obrigatório para consulta online.",
      });
    if (v.modality === "presencial" && !v.location)
      c.addIssue({
        code: "custom",
        path: ["location"],
        message: "Local obrigatório.",
      });
  });
export const validate = (schema) => (req, res, next) => {
  try {
    req.validated = schema.parse(req.body);
    next();
  } catch (e) {
    next(e);
  }
};
