import { registerDecorator, ValidationArguments, ValidationOptions } from 'class-validator';

const CPF_LENGTH = 11;
const CPF_INVALID_SEQUENCES = new Set(
  Array.from({ length: 10 }, (_, digit) => String(digit).repeat(CPF_LENGTH)),
);

export function onlyDigits(value: string): string {
  return value.replace(/\D/g, '');
}

export function normalizeCpf(value: string): string {
  return onlyDigits(value);
}

function calcCpfCheckDigit(digits: number[], weights: number[]): number {
  const sum = digits.reduce((acc, digit, index) => acc + digit * weights[index], 0);
  const rest = sum % 11;
  return rest < 2 ? 0 : 11 - rest;
}

// ASM-007: aceita com ou sem máscara; algoritmo de dígito verificador padrão da Receita Federal.
export function isValidCpf(value: unknown): boolean {
  if (typeof value !== 'string') return false;

  const cpf = onlyDigits(value);
  if (cpf.length !== CPF_LENGTH) return false;
  if (CPF_INVALID_SEQUENCES.has(cpf)) return false;

  const digits = cpf.split('').map(Number);
  const firstCheckDigit = calcCpfCheckDigit(digits.slice(0, 9), [10, 9, 8, 7, 6, 5, 4, 3, 2]);
  const secondCheckDigit = calcCpfCheckDigit(
    digits.slice(0, 10),
    [11, 10, 9, 8, 7, 6, 5, 4, 3, 2],
  );

  return firstCheckDigit === digits[9] && secondCheckDigit === digits[10];
}

export function IsCpf(validationOptions?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isCpf',
      target: object.constructor,
      propertyName,
      options: validationOptions,
      validator: {
        validate(value: unknown, _args: ValidationArguments) {
          return isValidCpf(value);
        },
        defaultMessage(_args: ValidationArguments) {
          return 'CPF inválido';
        },
      },
    });
  };
}
