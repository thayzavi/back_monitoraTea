import { Router } from "express";
import {
  authenticate,
  authorize,
  requirePatientAccess,
} from "../middlewares/auth.js";
import { asyncHandler, ok } from "../utils/http.js";
import {
  validate,
  patientSchema,
  eventSchema,
  appointmentSchema,
} from "../validators/index.js";
import { createPatient } from "../services/patient.service.js";
import {
  Patient,
  PatientProfessionalLink,
  PatientGuardianLink,
  BehavioralEvent,
  ClinicalNote,
  Appointment,
  Notification,
  DoctorProfile,
  GuardianProfile,
  AuditLog,
  Insight,
} from "../models/index.js";
import {
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "../utils/errors.js";
import { insightProvider } from "../services/insight.service.js";
const r = Router();
r.use(authenticate);
const patientIds = async (user) =>
  user.role === "medico"
    ? await PatientProfessionalLink.find({
        professionalId: user.id,
        status: "ativo",
      }).distinct("patientId")
    : await PatientGuardianLink.find({
        guardianId: user.id,
        status: "ativo",
      }).distinct("patientId");
const filters = (q) => {
  const f = {};
  if (q.eventType) f.eventType = q.eventType;
  if (q.intensity) f.intensity = q.intensity;
  if (q.environment) f.environment = q.environment;
  if (q.trigger) f.triggers = q.trigger;
  if (q.favorite === "true") f.favorite = true;
  if (q.search) f.$text = { $search: q.search };
  const start = q.startDate
    ? new Date(q.startDate)
    : q.range === "today"
      ? new Date(new Date().setHours(0, 0, 0, 0))
      : q.range === "7d"
        ? new Date(Date.now() - 7 * 864e5)
        : q.range === "30d"
          ? new Date(Date.now() - 30 * 864e5)
          : null;
  if (start || q.endDate)
    f.startDateTime = {
      ...(start ? { $gte: start } : {}),
      ...(q.endDate ? { $lte: new Date(q.endDate) } : {}),
    };
  return f;
};
const eventList = async (req, res) => {
  const page = Math.max(1, +req.query.page || 1),
    limit = Math.min(100, Math.max(1, +req.query.limit || 20));
  const f = { patientId: req.params.patientId, ...filters(req.query) };
  const [items, total] = await Promise.all([
    BehavioralEvent.find(f)
      .sort(req.query.sort || "-startDateTime")
      .skip((page - 1) * limit)
      .limit(limit),
    BehavioralEvent.countDocuments(f),
  ]);
  ok(res, {
    items,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    appliedFilterCount: Object.keys(filters(req.query)).length,
  });
};
r.get(
  "/doctors/me",
  authorize("medico"),
  asyncHandler(async (req, res) =>
    ok(res, await DoctorProfile.findOne({ userId: req.user.id })),
  ),
);
r.put(
  "/doctors/me",
  authorize("medico"),
  asyncHandler(async (req, res) =>
    ok(
      res,
      await DoctorProfile.findOneAndUpdate(
        { userId: req.user.id },
        { $set: req.body },
        { new: true, runValidators: true },
      ),
    ),
  ),
);
r.post(
  "/doctors/patients",
  authorize("medico"),
  validate(patientSchema),
  asyncHandler(async (req, res) =>
    ok(
      res,
      await createPatient(req.user, req.validated, {
        ip: req.ip,
        userAgent: req.get("user-agent"),
      }),
      "Paciente cadastrado e convite criado.",
      201,
    ),
  ),
);
r.get(
  "/doctors/patients",
  authorize("medico"),
  asyncHandler(async (req, res) =>
    ok(
      res,
      await Patient.find({ _id: { $in: await patientIds(req.user) } }).sort(
        "fullName",
      ),
    ),
  ),
);
r.get(
  "/doctors/patients/:patientId",
  authorize("medico"),
  requirePatientAccess,
  asyncHandler(async (req, res) => {
    const p = await Patient.findById(req.params.patientId);
    if (!p) throw new NotFoundError();
    ok(res, p);
  }),
);
r.put(
  "/doctors/patients/:patientId",
  authorize("medico"),
  requirePatientAccess,
  asyncHandler(async (req, res) =>
    ok(
      res,
      await Patient.findByIdAndUpdate(
        req.params.patientId,
        { $set: req.body },
        { new: true, runValidators: true },
      ),
    ),
  ),
);
r.patch(
  "/doctors/patients/:patientId/status",
  authorize("medico"),
  requirePatientAccess,
  asyncHandler(async (req, res) =>
    ok(
      res,
      await Patient.findByIdAndUpdate(
        req.params.patientId,
        { $set: { status: req.body.status } },
        { new: true, runValidators: true },
      ),
    ),
  ),
);
r.get(
  "/doctors/patients/:patientId/events",
  authorize("medico"),
  requirePatientAccess,
  asyncHandler(eventList),
);
r.get(
  "/doctors/patients/:patientId/events/:eventId",
  authorize("medico"),
  requirePatientAccess,
  asyncHandler(async (req, res) =>
    ok(
      res,
      await BehavioralEvent.findOne({
        _id: req.params.eventId,
        patientId: req.params.patientId,
      }),
    ),
  ),
);
r.post(
  "/doctors/patients/:patientId/clinical-notes",
  authorize("medico"),
  requirePatientAccess,
  asyncHandler(async (req, res) =>
    ok(
      res,
      await ClinicalNote.create({
        ...req.body,
        patientId: req.params.patientId,
        doctorId: req.user.id,
      }),
      "Observação criada.",
      201,
    ),
  ),
);
r.get(
  "/doctors/patients/:patientId/clinical-notes",
  authorize("medico"),
  requirePatientAccess,
  asyncHandler(async (req, res) =>
    ok(
      res,
      await ClinicalNote.find({ patientId: req.params.patientId }).sort(
        "-createdAt",
      ),
    ),
  ),
);
r.put(
  "/doctors/patients/:patientId/clinical-notes/:noteId",
  authorize("medico"),
  requirePatientAccess,
  asyncHandler(async (req, res) => {
    const n = await ClinicalNote.findOneAndUpdate(
      {
        _id: req.params.noteId,
        patientId: req.params.patientId,
        doctorId: req.user.id,
      },
      { $set: req.body },
      { new: true },
    );
    if (!n) throw new ForbiddenError("Somente o autor pode editar.");
    ok(res, n);
  }),
);
r.delete(
  "/doctors/patients/:patientId/clinical-notes/:noteId",
  authorize("medico"),
  requirePatientAccess,
  asyncHandler(async (req, res) => {
    const n = await ClinicalNote.findOneAndDelete({
      _id: req.params.noteId,
      patientId: req.params.patientId,
      doctorId: req.user.id,
    });
    if (!n) throw new ForbiddenError("Somente o autor pode excluir.");
    ok(res, null, "Observação excluída.");
  }),
);
r.post(
  "/doctors/appointments",
  authorize("medico"),
  validate(appointmentSchema),
  requirePatientAccess,
  asyncHandler(async (req, res) => {
    const guardians = await PatientGuardianLink.find({
      patientId: req.validated.patientId,
      status: "ativo",
    }).distinct("guardianId");
    const a = await Appointment.create({
      ...req.validated,
      doctorId: req.user.id,
      guardianIds: guardians,
    });
    await Notification.insertMany(
      guardians.map((userId) => ({
        userId,
        patientId: a.patientId,
        type: "consulta_criada",
        title: "Nova consulta",
        message: `Consulta agendada para ${a.dateTime.toLocaleString("pt-BR")}.`,
        relatedEntityType: "Appointment",
        relatedEntityId: a.id,
      })),
    );
    await AuditLog.create({
      userId: req.user.id,
      action: "criacao_consulta",
      entityType: "Appointment",
      entityId: a.id,
      ip: req.ip,
    });
    ok(res, a, "Consulta criada.", 201);
  }),
);
r.get(
  "/doctors/appointments",
  authorize("medico"),
  asyncHandler(async (req, res) =>
    ok(
      res,
      await Appointment.find({
        doctorId: req.user.id,
        patientId: { $in: await patientIds(req.user) },
      })
        .populate("patientId", "fullName")
        .sort("dateTime"),
    ),
  ),
);
r.get(
  "/doctors/appointments/:appointmentId",
  authorize("medico"),
  asyncHandler(async (req, res) => {
    const appointment = await Appointment.findOne({
      _id: req.params.appointmentId,
      doctorId: req.user.id,
      patientId: { $in: await patientIds(req.user) },
    }).populate("patientId", "fullName");
    if (!appointment) throw new NotFoundError();
    ok(res, appointment);
  }),
);
r.put(
  "/doctors/appointments/:appointmentId",
  authorize("medico"),
  validate(appointmentSchema),
  requirePatientAccess,
  asyncHandler(async (req, res) => {
    const current = await Appointment.findOne({
      _id: req.params.appointmentId,
      doctorId: req.user.id,
      status: { $nin: ["concluida", "cancelada"] },
    });
    if (!current) throw new NotFoundError();

    const guardians = await PatientGuardianLink.find({
      patientId: req.validated.patientId,
      status: "ativo",
    }).distinct("guardianId");
    const previousDateTime = current.dateTime;
    Object.assign(current, req.validated, {
      guardianIds: guardians,
      previousDateTime,
      rescheduledAt: new Date(),
      status: "agendada",
      confirmationStatus: "pendente",
      cancellationReason: undefined,
    });
    await current.save();

    await Notification.insertMany(
      guardians.map((userId) => ({
        userId,
        patientId: current.patientId,
        type: "consulta_reagendada",
        title: "Consulta reagendada",
        message: `A consulta foi atualizada para ${current.dateTime.toLocaleString("pt-BR")}.`,
        relatedEntityType: "Appointment",
        relatedEntityId: current.id,
      })),
    );
    await AuditLog.create({
      userId: req.user.id,
      action: "reagendamento_consulta",
      entityType: "Appointment",
      entityId: current.id,
      metadata: { previousDateTime, newDateTime: current.dateTime },
      ip: req.ip,
    });
    ok(res, current, "Consulta atualizada e responsáveis avisados.");
  }),
);
r.delete(
  "/doctors/appointments/:appointmentId",
  authorize("medico"),
  asyncHandler(async (req, res) => {
    const appointment = await Appointment.findOneAndDelete({
      _id: req.params.appointmentId,
      doctorId: req.user.id,
      status: { $nin: ["concluida"] },
    });
    if (!appointment) throw new NotFoundError();
    await Notification.insertMany(
      appointment.guardianIds.map((userId) => ({
        userId,
        patientId: appointment.patientId,
        type: "consulta_excluida",
        title: "Consulta cancelada",
        message: `A consulta de ${appointment.dateTime.toLocaleString("pt-BR")} foi cancelada pelo médico.`,
        relatedEntityType: "Appointment",
        relatedEntityId: appointment.id,
      })),
    );
    await AuditLog.create({
      userId: req.user.id,
      action: "exclusao_consulta",
      entityType: "Appointment",
      entityId: appointment.id,
      ip: req.ip,
    });
    ok(res, null, "Consulta excluída e responsáveis avisados.");
  }),
);
r.patch(
  "/doctors/appointments/:appointmentId/cancel",
  authorize("medico"),
  asyncHandler(async (req, res) => {
    if (!req.body.reason) throw new ValidationError("Informe o motivo.");
    const a = await Appointment.findOneAndUpdate(
      {
        _id: req.params.appointmentId,
        doctorId: req.user.id,
        status: { $nin: ["concluida", "cancelada"] },
      },
      { $set: { status: "cancelada", cancellationReason: req.body.reason } },
      { new: true },
    );
    if (!a) throw new NotFoundError();
    ok(res, a, "Consulta cancelada.");
  }),
);
r.patch(
  "/doctors/appointments/:appointmentId/complete",
  authorize("medico"),
  asyncHandler(async (req, res) =>
    ok(
      res,
      await Appointment.findOneAndUpdate(
        {
          _id: req.params.appointmentId,
          doctorId: req.user.id,
          status: { $ne: "cancelada" },
        },
        { $set: { status: "concluida" } },
        { new: true },
      ),
    ),
  ),
);
r.get(
  "/guardians/me",
  authorize("responsavel"),
  asyncHandler(async (req, res) =>
    ok(res, await GuardianProfile.findOne({ userId: req.user.id })),
  ),
);
r.get(
  "/guardians/patients",
  authorize("responsavel"),
  asyncHandler(async (req, res) =>
    ok(res, await Patient.find({ _id: { $in: await patientIds(req.user) } })),
  ),
);
r.get(
  "/guardians/patients/:patientId",
  authorize("responsavel"),
  requirePatientAccess,
  asyncHandler(async (req, res) =>
    ok(res, await Patient.findById(req.params.patientId)),
  ),
);
r.post(
  "/guardians/patients/:patientId/events",
  authorize("responsavel"),
  requirePatientAccess,
  validate(eventSchema),
  asyncHandler(async (req, res) =>
    ok(
      res,
      await BehavioralEvent.create({
        ...req.validated,
        patientId: req.params.patientId,
        createdBy: req.user.id,
      }),
      "Evento registrado.",
      201,
    ),
  ),
);
r.get(
  "/guardians/patients/:patientId/events",
  authorize("responsavel"),
  requirePatientAccess,
  asyncHandler(eventList),
);
r.put(
  "/guardians/patients/:patientId/events/:eventId",
  authorize("responsavel"),
  requirePatientAccess,
  validate(eventSchema),
  asyncHandler(async (req, res) => {
    const e = await BehavioralEvent.findOneAndUpdate(
      {
        _id: req.params.eventId,
        patientId: req.params.patientId,
        createdBy: req.user.id,
      },
      { $set: req.validated },
      { new: true },
    );
    if (!e) throw new ForbiddenError();
    ok(res, e);
  }),
);
r.delete(
  "/guardians/patients/:patientId/events/:eventId",
  authorize("responsavel"),
  requirePatientAccess,
  asyncHandler(async (req, res) => {
    const e = await BehavioralEvent.findOneAndDelete({
      _id: req.params.eventId,
      patientId: req.params.patientId,
      createdBy: req.user.id,
    });
    if (!e) throw new ForbiddenError();
    ok(res, null, "Evento excluído.");
  }),
);
r.patch(
  "/guardians/patients/:patientId/events/:eventId/favorite",
  authorize("responsavel"),
  requirePatientAccess,
  asyncHandler(async (req, res) => {
    const e = await BehavioralEvent.findOne({
      _id: req.params.eventId,
      patientId: req.params.patientId,
      createdBy: req.user.id,
    });
    if (!e) throw new ForbiddenError();
    e.favorite = !e.favorite;
    await e.save();
    ok(res, e);
  }),
);
r.get(
  "/guardians/appointments",
  authorize("responsavel"),
  asyncHandler(async (req, res) =>
    ok(
      res,
      await Appointment.find({
        guardianIds: req.user.id,
        patientId: { $in: await patientIds(req.user) },
      })
        .populate("patientId", "fullName")
        .sort("dateTime"),
    ),
  ),
);
r.patch(
  "/guardians/appointments/:appointmentId/confirm",
  authorize("responsavel"),
  asyncHandler(async (req, res) => {
    const a = await Appointment.findOneAndUpdate(
      {
        _id: req.params.appointmentId,
        guardianIds: req.user.id,
        status: "agendada",
      },
      { $set: { status: "confirmada", confirmationStatus: "confirmada" } },
      { new: true },
    );
    if (!a) throw new NotFoundError();
    ok(res, a, "Consulta confirmada.");
  }),
);
r.patch(
  "/guardians/appointments/:appointmentId/request-cancellation",
  authorize("responsavel"),
  asyncHandler(async (req, res) => {
    if (!req.body.reason) throw new ValidationError("Informe o motivo.");
    const a = await Appointment.findOneAndUpdate(
      {
        _id: req.params.appointmentId,
        guardianIds: req.user.id,
        status: { $nin: ["concluida", "cancelada"] },
      },
      {
        $set: {
          confirmationStatus: "cancelamento_solicitado",
          cancellationReason: req.body.reason,
        },
      },
      { new: true },
    );
    if (!a) throw new NotFoundError();
    ok(res, a, "Solicitação enviada.");
  }),
);
r.get(
  "/notifications",
  asyncHandler(async (req, res) =>
    ok(
      res,
      await Notification.find({ userId: req.user.id })
        .sort("-createdAt")
        .limit(100),
    ),
  ),
);
r.patch(
  "/notifications/read-all",
  asyncHandler(async (req, res) => {
    await Notification.updateMany(
      { userId: req.user.id, readAt: null },
      { $set: { readAt: new Date() } },
    );
    ok(res, null);
  }),
);
r.patch(
  "/notifications/:notificationId/read",
  asyncHandler(async (req, res) =>
    ok(
      res,
      await Notification.findOneAndUpdate(
        { _id: req.params.notificationId, userId: req.user.id },
        { $set: { readAt: new Date() } },
        { new: true },
      ),
    ),
  ),
);
r.get(
  "/insights/patients/:patientId",
  requirePatientAccess,
  asyncHandler(async (req, res) =>
    ok(
      res,
      await Insight.find({
        patientId: req.params.patientId,
        status: "ativo",
      }).sort("-createdAt"),
    ),
  ),
);
r.post(
  "/insights/patients/:patientId/recalculate",
  requirePatientAccess,
  asyncHandler(async (req, res) =>
    ok(
      res,
      await insightProvider.generate(req.params.patientId, req.body || {}),
      "Análise recalculada.",
    ),
  ),
);
r.get(
  "/reports/patients/:patientId",
  requirePatientAccess,
  asyncHandler(async (req, res) => {
    const start = req.query.startDate
        ? new Date(req.query.startDate)
        : new Date(Date.now() - 30 * 864e5),
      end = req.query.endDate ? new Date(req.query.endDate) : new Date();
    const events = await BehavioralEvent.find({
      patientId: req.params.patientId,
      startDateTime: { $gte: start, $lte: end },
    }).lean();
    const countBy = (k) =>
      events.reduce((a, e) => ((a[e[k]] = (a[e[k]] || 0) + 1), a), {});
    const triggers = {};
    events
      .flatMap((e) => e.triggers || [])
      .forEach((t) => (triggers[t] = (triggers[t] || 0) + 1));
    ok(res, {
      period: { start, end },
      totalEvents: events.length,
      eventsByType: countBy("eventType"),
      eventsByIntensity: countBy("intensity"),
      averageDuration: events.length
        ? events.reduce((s, e) => s + (e.durationMinutes || 0), 0) /
          events.length
        : 0,
      topTriggers: Object.entries(triggers)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5),
      informativeNotice:
        "Resumo informativo baseado nos registros; não substitui avaliação profissional.",
    });
  }),
);
r.get(
  "/doctors/dashboard",
  authorize("medico"),
  asyncHandler(async (req, res) => {
    const ids = await patientIds(req.user);
    ok(res, {
      activePatients: await Patient.countDocuments({
        _id: { $in: ids },
        status: "ativo",
      }),
      events30Days: await BehavioralEvent.countDocuments({
        patientId: { $in: ids },
        startDateTime: { $gte: new Date(Date.now() - 30 * 864e5) },
      }),
      appointmentsToday: await Appointment.countDocuments({
        doctorId: req.user.id,
        dateTime: {
          $gte: new Date(new Date().setHours(0, 0, 0, 0)),
          $lt: new Date(new Date().setHours(24, 0, 0, 0)),
        },
      }),
    });
  }),
);
r.get(
  "/guardians/dashboard",
  authorize("responsavel"),
  asyncHandler(async (req, res) => {
    const ids = await patientIds(req.user);
    ok(res, {
      patients: await Patient.find({ _id: { $in: ids } }).select(
        "fullName status",
      ),
      eventsToday: await BehavioralEvent.countDocuments({
        patientId: { $in: ids },
        startDateTime: { $gte: new Date(new Date().setHours(0, 0, 0, 0)) },
      }),
      nextAppointment: await Appointment.findOne({
        guardianIds: req.user.id,
        dateTime: { $gt: new Date() },
        status: { $nin: ["cancelada", "concluida"] },
      }).sort("dateTime"),
    });
  }),
);
export const apiRoutes = r;
