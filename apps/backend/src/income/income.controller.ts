import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, type AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { CreateIncomeDto, UpdateIncomeDto } from './dto/income.dto';
import { IncomeService } from './income.service';

@ApiTags('Income')
@ApiBearerAuth()
@Controller('income')
export class IncomeController {
  constructor(private readonly incomeService: IncomeService) {}

  @Get()
  @ApiOperation({ summary: 'List all income transactions for current user' })
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.incomeService.list(user.id);
  }

  @Post()
  @ApiOperation({ summary: 'Add a new income entry' })
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateIncomeDto) {
    return this.incomeService.create(user.id, dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Edit an existing income entry' })
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateIncomeDto,
  ) {
    return this.incomeService.update(user.id, id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete an income entry' })
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.incomeService.remove(user.id, id);
  }
}
