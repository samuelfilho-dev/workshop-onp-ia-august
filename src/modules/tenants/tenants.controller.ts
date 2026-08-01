import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  Post,
} from '@nestjs/common';
import { DomainError } from '../../shared/errors/domain.error';
import { isValidCnpj } from '../../shared/validation/cnpj.validator';
import { AvailabilityResponseDto } from './dto/availability-response.dto';
import { CreateTenantDto } from './dto/create-tenant.dto';
import { TenantResponseDto } from './dto/tenant-response.dto';
import { TenantsService } from './tenants.service';

@Controller('tenants')
export class TenantsController {
  constructor(private readonly tenantsService: TenantsService) {}

  // AC-007/AC-008/AC-011/AC-012/AC-015: cadastro atômico; conflitos de unicidade viram 409.
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(@Body() dto: CreateTenantDto): Promise<TenantResponseDto> {
    try {
      return await this.tenantsService.create(dto);
    } catch (error) {
      if (error instanceof DomainError) {
        throw new ConflictException(error.message);
      }
      throw error;
    }
  }

  // AC-018: wizard etapa 2 — CNPJ malformado responde 400 antes de consultar disponibilidade.
  @Get('availability/cnpj/:cnpj')
  async availabilityByCnpj(@Param('cnpj') cnpj: string): Promise<AvailabilityResponseDto> {
    if (!isValidCnpj(cnpj)) {
      throw new BadRequestException('CNPJ inválido');
    }

    return { available: await this.tenantsService.isCnpjDisponivel(cnpj) };
  }

  // AC-019: wizard etapa 1 — disponibilidade do e-mail de login.
  @Get('availability/email/:email')
  async availabilityByEmail(@Param('email') email: string): Promise<AvailabilityResponseDto> {
    return { available: await this.tenantsService.isEmailDisponivel(email) };
  }

  // AC-016/AC-017: busca do cadastro; 404 quando o tenant não existe.
  @Get(':id')
  async findById(@Param('id') id: string): Promise<TenantResponseDto> {
    const tenant = await this.tenantsService.findById(id);
    if (!tenant) {
      throw new NotFoundException('tenant não encontrado');
    }

    return tenant;
  }
}
