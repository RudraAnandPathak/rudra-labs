/** Base class for every "your input is not usable" error raised by the calculation engines. Routes map it to HTTP 422. */
export class InputError extends Error {
  constructor(message: string, public field?: string) {
    super(message);
  }
}
