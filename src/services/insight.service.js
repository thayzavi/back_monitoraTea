import { BehavioralEvent, Insight } from "../models/index.js";
export class RuleBasedInsightProvider {
  async generate(
    patientId,
    { start = new Date(Date.now() - 30 * 864e5), end = new Date() } = {},
  ) {
    const events = await BehavioralEvent.find({
      patientId,
      startDateTime: { $gte: start, $lte: end },
    }).lean();
    if (events.length < 5)
      return {
        minimumDataMet: false,
        minimumRequired: 5,
        total: events.length,
        insights: [],
      };
    const intense = events.filter((e) =>
      ["alta", "muito_alta"].includes(e.intensity),
    );
    const counts = {};
    intense
      .flatMap((e) => e.triggers || [])
      .forEach((t) => (counts[t] = (counts[t] || 0) + 1));
    const [trigger, count] =
      Object.entries(counts).sort((a, b) => b[1] - a[1])[0] || [];
    const docs = [];
    if (trigger) {
      const pct = Math.round((count / intense.length) * 100);
      docs.push({
        patientId,
        periodStart: start,
        periodEnd: end,
        type: "gatilho_frequente",
        title: "Gatilho recorrente em eventos intensos",
        description: `${trigger.replaceAll("_", " ")} apareceu em ${pct}% dos eventos de alta intensidade no período.`,
        confidence: Math.min(0.9, events.length / 30),
        evidence: {
          totalEvents: events.length,
          intenseEvents: intense.length,
          occurrences: count,
          percentage: pct,
        },
        importance: pct >= 60 ? "alta" : "media",
        generatedBy: "regra",
      });
    }
    await Insight.deleteMany({
      patientId,
      periodStart: { $gte: start },
      generatedBy: "regra",
    });
    return {
      minimumDataMet: true,
      total: events.length,
      insights: docs.length ? await Insight.insertMany(docs) : [],
    };
  }
}
export class ExternalAIInsightProvider {
  async generate() {
    throw new Error("Provedor externo não configurado.");
  }
}
export const insightProvider = new RuleBasedInsightProvider();
