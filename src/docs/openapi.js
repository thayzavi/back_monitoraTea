export const openapi = {
  openapi: "3.0.3",
  info: {
    title: "MonitoraTEA API",
    version: "1.0.0",
    description:
      "API de acompanhamento informativo. Não substitui avaliação profissional.",
  },
  servers: [{ url: "http://localhost:4000/api" }],
  components: {
    securitySchemes: {
      bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
    },
    schemas: {
      Error: {
        type: "object",
        properties: { success: { type: "boolean" }, error: { type: "object" } },
      },
    },
  },
  paths: {
    "/auth/login": {
      post: {
        summary: "Autenticar",
        responses: { 200: { description: "OK" } },
      },
    },
    "/auth/register/doctor": {
      post: {
        summary: "Cadastrar médico",
        responses: { 201: { description: "Criado" } },
      },
    },
    "/doctors/patients": {
      get: {
        summary: "Listar pacientes vinculados",
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: "OK" } },
      },
      post: {
        summary: "Cadastrar paciente e convidar responsável",
        security: [{ bearerAuth: [] }],
        responses: { 201: { description: "Criado" } },
      },
    },
    "/guardians/patients/{patientId}/events": {
      get: {
        summary: "Histórico filtrável",
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: "OK" } },
      },
      post: {
        summary: "Registrar evento",
        security: [{ bearerAuth: [] }],
        responses: { 201: { description: "Criado" } },
      },
    },
    "/reports/patients/{patientId}": {
      get: {
        summary: "Relatório estruturado",
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: "OK" } },
      },
    },
  },
};
