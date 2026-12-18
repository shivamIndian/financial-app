import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, type AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { BudgetsService } from './budgets.service';
import { UpdateBudgetDto, UpsertBudgetDto } from './dto/budget.dto';

@ApiTags('Budgets')
@ApiBearerAuth()
@Controller('budgets')
export class BudgetsController {
  constructor(private readonly budgetsService: BudgetsService) {}

  @Get()
  @ApiOperation({ summary: 'List monthly budgets with deterministic utilization from recorded expenses' })
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query('month') month?: number,
    @Query('year') year?: number,
  ) {
    return this.budgetsService.listWithUtilization(user.id, month, year);
  }

  @Post()
  @ApiOperation({ summary: 'Create or update a category budget for a month' })
  upsert(@CurrentUser() user: AuthenticatedUser, @Body() dto: UpsertBudgetDto) {
    return this.budgetsService.upsert(user.id, dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Edit a budget limit or alert threshold' })
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateBudgetDto,
  ) {
    return this.budgetsService.update(user.id, id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a budget' })
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.budgetsService.remove(user.id, id);
  }
}
