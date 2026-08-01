import { registerDecorator, ValidationArguments, ValidationOptions } from 'class-validator';
import { onlyDigits } from './cpf.validator';

const CNPJ_LENGTH = 14;
const CNPJ_INVALID_SEQUENCES = new Set(
  Array.from({ length: 10 }, (_, digit) => String(digit).repeat(CNPJ_LENGTH)),
);

export function normalizeCnpj(value: string): string {
  return onlyDigits(value);
}

function calcCnpjCheckDigit(digits: number[], weights: number[]): number {
  const sum = digits.reduce((acc, digit, index) => acc + digit * weights[index], 0);
  const rest = sum % 11;
  return rest < 2 ? 0 : 11 - rest;
}

// ASM-007: aceita com ou sem máscara; algoritmo de dígito verificador padrão da Receita Federal.
export function isValidCnpj(value: unknown): boolean {
  if (typeof value !== 'string') return false;

  const cnpj = onlyDigits(value);
  if (cnpj.length !== CNPJ_LENGTH) return false;
  if (CNPJ_INVALID_SEQUENCES.has(cnpj)) return false;

  const digits = cnpj.split('').map(Number);
  const firstCheckDigit = calcCnpjCheckDigit(
    digits.slice(0, 12),
    [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2],
  );
  const secondCheckDigit = calcCnpjCheckDigit(
    digits.slice(0, 13),
    [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2],
  );

  return firstCheckDigit === digits[12] && secondCheckDigit === digits[13];
}

export function IsCnpj(validationOptions?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isCnpj',
      target: object.constructor,
      propertyName,
      options: validationOptions,
      validator: {
        validate(value: unknown, _args: ValidationArguments) {
          return isValidCnpj(value);
        },
        defaultMessage(_args: ValidationArguments) {
          return 'CNPJ inválido';
        },
      },
    });
  };
}
