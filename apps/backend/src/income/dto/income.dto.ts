import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsIn, IsNumber, IsOptional, IsString, MaxLength, MinLength, IsPositive } from 'class-validator';
import { INCOME_CATEGORIES, PAYMENT_FREQUENCIES } from '@nemo/shared';

export class CreateIncomeDto {
  @ApiProperty({ enum: INCOME_CATEGORIES })
  @IsIn(INCOME_CATEGORIES)
  category!: string;

  @ApiProperty({ example: 'Acme Corp Payroll' })
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  source!: string;

  @ApiProperty({ example: 5200 })
  @IsNumber()
  @IsPositive()
  amount!: number;

  @ApiPropertyOptional({ enum: PAYMENT_FREQUENCIES, default: 'MONTHLY' })
  @IsOptional()
  @IsIn(PAYMENT_FREQUENCIES)
  frequency?: string;

  @ApiProperty({ example: '2026-12-01' })
  @IsDateString()
  date!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(300)
  notes?: string;
}

export class UpdateIncomeDto {
  @ApiPropertyOptional({ enum: INCOME_CATEGORIES })
  @IsOptional()
  @IsIn(INCOME_CATEGORIES)
  category?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  source?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @IsPositive()
  amount?: number;

  @ApiPropertyOptional({ enum: PAYMENT_FREQUENCIES })
  @IsOptional()
  @IsIn(PAYMENT_FREQUENCIES)
  frequency?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  date?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(300)
  notes?: string;
}
