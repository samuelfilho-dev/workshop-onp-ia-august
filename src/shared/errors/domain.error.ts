// Base para erros de negócio lançados por services; exception filters os traduzem para HTTP
export abstract class DomainError extends Error {
  constructor(
    message: string,
    readonly code: string,
  ) {
    super(message);
    this.name = new.target.name;
  }
}
