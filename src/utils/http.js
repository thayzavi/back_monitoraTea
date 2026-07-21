export const ok = (
  res,
  data,
  message = "Operação realizada com sucesso.",
  status = 200,
) => res.status(status).json({ success: true, data, message });

export const asyncHandler = (handler) => (req, res, next) =>
  Promise.resolve(handler(req, res, next)).catch(next);
