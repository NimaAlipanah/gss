export class DomainError extends Error {
  constructor(
    message: string,
    readonly status = 400,
    readonly code = "DOMAIN",
    readonly extra?: Record<string, unknown>,
  ) {
    super(message);
  }
}
