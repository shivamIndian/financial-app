import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '@nemo/shared';

const ALL_CATEGORIES = [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES];

export class ConfirmedStatementRowDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  tempId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  confidence?: number;

  @ApiProperty()
  @IsDateString()
  date!: string;

  @ApiProperty()
  @IsString()
  @MaxLength(160)
  description!: string;

  @ApiProperty()
  @IsNumber()
  @IsPositive()
  amount!: number;

  @ApiProperty({ enum: ['INCOME', 'EXPENSE'] })
  @IsIn(['INCOME', 'EXPENSE'])
  type!: 'INCOME' | 'EXPENSE';

  @ApiProperty()
  @IsIn(ALL_CATEGORIES)
  category!: string;

  @ApiProperty({ default: true })
  @IsBoolean()
  selected!: boolean;
}

export class ConfirmStatementDto {
  @ApiProperty({ type: [ConfirmedStatementRowDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ConfirmedStatementRowDto)
  transactions!: ConfirmedStatementRowDto[];
}
