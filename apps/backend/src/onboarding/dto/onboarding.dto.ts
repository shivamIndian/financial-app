import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsInt, IsObject, IsOptional, Max, Min } from 'class-validator';

export class SaveOnboardingDto {
  @ApiProperty({ example: 2 })
  @IsInt()
  @Min(0)
  @Max(6)
  currentStep!: number;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  completed?: boolean;

  @ApiProperty({ type: Object })
  @IsObject()
  payload!: Record<string, unknown>;
}
