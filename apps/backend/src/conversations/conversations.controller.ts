import { Body, Controller, Delete, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, type AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { ConversationsService } from './conversations.service';

@ApiTags('Conversations')
@ApiBearerAuth()
@Controller('conversations')
export class ConversationsController {
  constructor(private readonly conversationsService: ConversationsService) {}

  @Get()
  @ApiOperation({ summary: 'List user chat conversations' })
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.conversationsService.list(user.id);
  }

  @Post()
  @ApiOperation({ summary: 'Start a new conversation' })
  create(@CurrentUser() user: AuthenticatedUser, @Body() body: { title?: string }) {
    return this.conversationsService.create(user.id, body?.title);
  }

  @Get(':id/messages')
  @ApiOperation({ summary: 'Get persisted messages in a conversation' })
  getMessages(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.conversationsService.getMessages(user.id, id);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a conversation and its messages' })
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.conversationsService.remove(user.id, id);
  }
}
