import { ApiProperty } from '@nestjs/swagger';

// AC-018/AC-019: resposta das rotas de disponibilidade do wizard (CNPJ/e-mail).
export class AvailabilityResponseDto {
  @ApiProperty()
  available!: boolean;
}
