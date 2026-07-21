import bcrypt from "bcryptjs";
import { connectDatabase, disconnectDatabase } from "../config/database.js";
import {
  User,
  DoctorProfile,
  GuardianProfile,
  Patient,
  PatientProfessionalLink,
  PatientGuardianLink,
  BehavioralEvent,
  Appointment,
  ClinicalNote,
  Notification,
  Insight,
} from "../models/index.js";
const names = [
  "Lucas Almeida",
  "Sofia Martins",
  "Miguel Costa",
  "Helena Rocha",
  "Arthur Lima",
];
const types = [
  "crise",
  "ansiedade",
  "irritabilidade",
  "sobrecarga_sensorial",
  "comportamento_positivo",
];
await connectDatabase();
for (const M of [
  User,
  DoctorProfile,
  GuardianProfile,
  Patient,
  PatientProfessionalLink,
  PatientGuardianLink,
  BehavioralEvent,
  Appointment,
  ClinicalNote,
  Notification,
  Insight,
])
  await M.deleteMany({});
const hash = await bcrypt.hash("Demo@123", 12);
const doctors = await User.insertMany([
  {
    name: "Dra. Ana Demo",
    email: "medico1@demo.local",
    passwordHash: hash,
    role: "medico",
    status: "ativo",
    emailVerified: true,
  },
  {
    name: "Dr. Bruno Demo",
    email: "medico2@demo.local",
    passwordHash: hash,
    role: "medico",
    status: "ativo",
    emailVerified: true,
  },
]);
await DoctorProfile.insertMany(
  doctors.map((d, i) => ({
    userId: d.id,
    crm: `1000${i + 1}`,
    crmState: "SP",
    specialty: i ? "Neurologia" : "Pediatria",
    linkCode: `MT-DEMO${i + 1}`,
  })),
);
const guardians = await User.insertMany(
  [0, 1, 2].map((i) => ({
    name: `Responsável Demo ${i + 1}`,
    email: `responsavel${i + 1}@demo.local`,
    passwordHash: hash,
    role: "responsavel",
    status: "ativo",
    emailVerified: true,
  })),
);
await GuardianProfile.insertMany(
  guardians.map((g) => ({ userId: g.id, kinship: "Responsável legal" })),
);
const patients = await Patient.insertMany(
  names.map((fullName, i) => ({
    fullName,
    birthDate: new Date(2014 + i, 2, 10),
    supportLevel: String((i % 3) + 1),
    status: "ativo",
    createdByDoctorId: doctors[i % 2].id,
    knownTriggers: ["barulho", "mudanca_de_rotina"],
  })),
);
for (let i = 0; i < 5; i++) {
  await PatientProfessionalLink.create({
    patientId: patients[i].id,
    professionalId: doctors[i % 2].id,
    role: "principal",
    status: "ativo",
  });
  await PatientGuardianLink.create({
    patientId: patients[i].id,
    guardianId: guardians[i % 3].id,
    kinship: "Responsável legal",
    isPrimary: true,
    status: "ativo",
  });
}
for (let i = 0; i < 30; i++) {
  const p = patients[i % 5],
    g = guardians[(i % 5) % 3];
  await BehavioralEvent.create({
    patientId: p.id,
    createdBy: g.id,
    eventType: types[i % 5],
    intensity: ["leve", "media", "alta", "muito_alta"][i % 4],
    startDateTime: new Date(Date.now() - i * 22 * 3600000),
    durationMinutes: 10 + (i % 40),
    environment: ["casa", "escola", "rua"][i % 3],
    triggers: i % 2 ? ["barulho"] : ["mudanca_de_rotina"],
    strategiesUsed: ["ambiente_silencioso"],
    strategyEffectiveness: i % 3 ? "ajudou" : "pouco",
    notes: "Dado fictício para demonstração.",
  });
}
for (let i = 0; i < 8; i++) {
  const p = patients[i % 5],
    d = doctors[(i % 5) % 2],
    g = guardians[(i % 5) % 3];
  await Appointment.create({
    patientId: p.id,
    doctorId: d.id,
    guardianIds: [g.id],
    title: "Acompanhamento",
    dateTime: new Date(Date.now() + (i + 1) * 864e5),
    durationMinutes: 45,
    modality: i % 2 ? "online" : "presencial",
    meetingUrl: i % 2 ? "https://meet.example/demo" : undefined,
    location: i % 2 ? undefined : "Clínica demonstrativa",
  });
}
await ClinicalNote.create({
  patientId: patients[0].id,
  doctorId: doctors[0].id,
  title: "Evolução inicial",
  content: "Observação fictícia, sem valor clínico.",
  category: "evolucao",
});
await Notification.create({
  userId: guardians[0].id,
  patientId: patients[0].id,
  type: "sistema",
  title: "Bem-vindo",
  message: "Ambiente demonstrativo pronto.",
});
console.log("Seed concluído. Senha de todas as contas: Demo@123");
await disconnectDatabase();
