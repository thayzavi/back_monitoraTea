import { ValidationError } from "../utils/errors.js";

const unsafeKey = (key) => key.startsWith("$") || key.includes(".");

function sanitizeValue(value) {
  if (Array.isArray(value)) return value.map(sanitizeValue);
  if (!value || typeof value !== "object") return value;

  return Object.entries(value).reduce((clean, [key, item]) => {
    if (!unsafeKey(key)) clean[key] = sanitizeValue(item);
    return clean;
  }, {});
}

function containsUnsafeKey(value) {
  if (Array.isArray(value)) return value.some(containsUnsafeKey);
  if (!value || typeof value !== "object") return false;
  return Object.entries(value).some(
    ([key, item]) => unsafeKey(key) || containsUnsafeKey(item),
  );
}

export function sanitizeRequest(req, res, next) {
  try {
    if (req.body) req.body = sanitizeValue(req.body);
    if (req.params) req.params = sanitizeValue(req.params);

    // No Express 5, req.query possui apenas getter e não pode ser reatribuído.
    if (containsUnsafeKey(req.query)) {
      throw new ValidationError("Parâmetros de consulta inválidos.");
    }

    next();
  } catch (error) {
    next(error);
  }
}
