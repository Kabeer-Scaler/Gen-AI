export class AppError extends Error {
  constructor(statusCode, message, code = "APP_ERROR") {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

export class ProviderError extends AppError {
  constructor(message = "AI provider failed to return a valid draft review.") {
    super(502, message, "PROVIDER_ERROR");
    this.name = "ProviderError";
  }
}
