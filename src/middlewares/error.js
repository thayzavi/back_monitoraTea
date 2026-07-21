import { AppError } from "../utils/errors.js";
export const notFound = (req, res) =>
  res.status(404).json({
    success: false,
    error: {
      code: "ROUTE_NOT_FOUND",
      message: "Rota não encontrada.",
      fields: [],
    },
  });
export const errorHandler = (err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err?.name === "ZodError")
    return res.status(422).json({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Dados inválidos.",
        fields: err.issues.map((i) => ({
          field: i.path.join("."),
          message: i.message,
        })),
      },
    });
  if (err?.code === 11000)
    return res.status(409).json({
      success: false,
      error: {
        code: "CONFLICT",
        message: "Registro já existente.",
        fields: Object.keys(err.keyPattern || {}),
      },
    });
  const e = err instanceof AppError ? err : new AppError();
  if (process.env.NODE_ENV !== "test" && e.status === 500) console.error(err);
  res.status(e.status).json({
    success: false,
    error: { code: e.code, message: e.message, fields: e.fields || [] },
  });
};
