export class AppError extends Error {
  constructor(message, status = 500, code = "INTERNAL_ERROR", fields = []) {
    super(message);
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

export class ValidationError extends AppError {
  constructor(message = "Dados inválidos.", fields = []) {
    super(message, 422, "VALIDATION_ERROR", fields);
  }
}
export class NotFoundError extends AppError {
  constructor(message = "Recurso não encontrado.") {
    super(message, 404, "RESOURCE_NOT_FOUND");
  }
}
export class UnauthorizedError extends AppError {
  constructor(message = "Autenticação necessária.") {
    super(message, 401, "UNAUTHORIZED");
  }
}
export class ForbiddenError extends AppError {
  constructor(message = "Acesso não permitido.") {
    super(message, 403, "FORBIDDEN");
  }
}
export class ConflictError extends AppError {
  constructor(message = "Recurso já existente.") {
    super(message, 409, "CONFLICT");
  }
}
