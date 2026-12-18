import { Body, Controller, Get, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiProperty, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { CurrentUser, type AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { AiProviderService } from './ai-provider.service';
import { NemoAiService } from './nemo-ai.service';

export class AskNemoDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  conversationId?: string;

  @ApiProperty({ example: 'How much money have I spent this month?' })
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  message!: string;
}

@ApiTags('Nemo AI')
@ApiBearerAuth()
@Controller('nemo-ai')
export class NemoAiController {
  constructor(
    private readonly nemoAiService: NemoAiService,
    private readonly aiProvider: AiProviderService,
  ) {}

  @Get('status')
  @ApiOperation({ summary: 'Check configured AI provider mode (demo vs external LLM)' })
  getStatus() {
    const mode = this.aiProvider.getActiveProviderMode();
    return {
      mode,
      isDemoMode: mode === 'demo',
    };
  }

  @Post('chat')
  @ApiOperation({ summary: 'Ask Nemo a financial question grounded in verified user data' })
  chat(@CurrentUser() user: AuthenticatedUser, @Body() dto: AskNemoDto) {
    return this.nemoAiService.sendMessage(user.id, dto);
  }
}
