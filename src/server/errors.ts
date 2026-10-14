import "server-only";

export class DependencyUnavailableError extends Error {
  readonly code = "DEPENDENCY_UNAVAILABLE";

  constructor() {
    super("The service is temporarily unavailable. Please try again later.");
    this.name = "DependencyUnavailableError";
  }
}
