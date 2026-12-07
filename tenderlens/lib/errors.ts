export class InputError extends Error {
  constructor(message: string, public field?: string) { super(message); }
}
