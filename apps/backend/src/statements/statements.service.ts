import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { PDFParse } from 'pdf-parse';
import type { ExtractedStatementTransactionDto, StatementUploadResultDto } from '@nemo/shared';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';
import { ConfirmStatementDto } from './dto/confirm-statement.dto';
import { StatementParserService } from './statement-parser.service';

@Injectable()
export class StatementsService {
  private readonly logger = new Logger(StatementsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storageService: StorageService,
    private readonly parserService: StatementParserService,
  ) {}

  private validatePdfBuffer(file: Express.Multer.File) {
    if (!file || !file.buffer || file.buffer.length === 0) {
      throw new BadRequestException('Please select a PDF bank statement to upload.');
    }

    const isPdfExt = file.originalname.toLowerCase().endsWith('.pdf');
    const isPdfMime =
      file.mimetype === 'application/pdf' || file.mimetype === 'application/octet-stream';
    const hasPdfMagic = file.buffer.subarray(0, 5).toString('ascii') === '%PDF-';

    if (!isPdfExt || !isPdfMime || !hasPdfMagic) {
      throw new BadRequestException(
        'Invalid file format. Only genuine text-based PDF bank statements are supported.',
      );
    }
  }

  async uploadAndParse(
    userId: string,
    file: Express.Multer.File,
  ): Promise<StatementUploadResultDto> {
    this.validatePdfBuffer(file);

    const stored = await this.storageService.save(userId, file.originalname, file.buffer);

    const record = await this.prisma.statementUpload.create({
      data: {
        userId,
        filename: file.originalname,
        storageKey: stored.storageKey,
        mimeType: file.mimetype,
        sizeBytes: stored.sizeBytes,
        status: 'PROCESSING',
      },
    });

    const parser = new PDFParse({ data: new Uint8Array(file.buffer) });
    try {
      const pdfData = await parser.getText();
      const rawText = pdfData.text ?? '';
      const pageCount = pdfData.total ?? 0;

      if (rawText.trim().length < 25) {
        const errorMessage =
          'This PDF appears to be scanned or image-based with no selectable text. Nemo cannot extract transactions from image-only PDFs — please upload a digital text statement or add entries manually.';
        await this.prisma.statementUpload.update({
          where: { id: record.id },
          data: {
            status: 'FAILED',
            pageCount,
            errorMessage,
          },
        });

        return {
          statementId: record.id,
          filename: record.filename,
          status: 'FAILED',
          pageCount,
          extractedCount: 0,
          errorMessage,
          summary: null,
          transactions: [],
        };
      }

      const parsed = this.parserService.parseText(rawText);

      if (parsed.length === 0) {
        const errorMessage =
          'Text was extracted from the PDF, but no standard transaction lines (date, description, amount) were recognized. Please verify the statement layout or enter transactions manually.';
        await this.prisma.statementUpload.update({
          where: { id: record.id },
          data: {
            status: 'FAILED',
            pageCount,
            errorMessage,
          },
        });

        return {
          statementId: record.id,
          filename: record.filename,
          status: 'FAILED',
          pageCount,
          extractedCount: 0,
          errorMessage,
          summary: null,
          transactions: [],
        };
      }

      const totalCredits = Math.round(
        parsed.filter((t) => t.type === 'INCOME').reduce((sum, t) => sum + t.amount, 0) * 100,
      ) / 100;
      const totalDebits = Math.round(
        parsed.filter((t) => t.type === 'EXPENSE').reduce((sum, t) => sum + t.amount, 0) * 100,
      ) / 100;

      const summary = {
        totalCredits,
        totalDebits,
        detectedIncomeCount: parsed.filter((t) => t.type === 'INCOME').length,
        detectedExpenseCount: parsed.filter((t) => t.type === 'EXPENSE').length,
      };

      await this.prisma.statementUpload.update({
        where: { id: record.id },
        data: {
          status: 'REVIEW_PENDING',
          pageCount,
          extractedSummary: summary as never,
          parsedItems: parsed as never,
        },
      });

      return {
        statementId: record.id,
        filename: record.filename,
        status: 'REVIEW_PENDING',
        pageCount,
        extractedCount: parsed.length,
        errorMessage: null,
        summary,
        transactions: parsed,
      };
    } catch (err) {
      this.logger.warn(`PDF parsing failed for ${record.id}: ${(err as Error).message}`);
      const errorMessage =
        'Unable to read this PDF document. It may be encrypted, corrupted, or password-protected.';
      await this.prisma.statementUpload.update({
        where: { id: record.id },
        data: {
          status: 'FAILED',
          errorMessage,
        },
      });

      return {
        statementId: record.id,
        filename: record.filename,
        status: 'FAILED',
        pageCount: 0,
        extractedCount: 0,
        errorMessage,
        summary: null,
        transactions: [],
      };
    } finally {
      await parser.destroy().catch(() => undefined);
    }
  }

  async listStatements(userId: string) {
    return this.prisma.statementUpload.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        filename: true,
        status: true,
        pageCount: true,
        errorMessage: true,
        extractedSummary: true,
        createdAt: true,
      },
    });
  }

  async getStatement(userId: string, statementId: string): Promise<StatementUploadResultDto> {
    const record = await this.prisma.statementUpload.findFirst({
      where: { id: statementId, userId },
    });
    if (!record) {
      throw new NotFoundException('Statement upload not found');
    }

    const parsed = Array.isArray(record.parsedItems)
      ? (record.parsedItems as unknown as ExtractedStatementTransactionDto[])
      : [];

    return {
      statementId: record.id,
      filename: record.filename,
      status: record.status,
      pageCount: record.pageCount,
      extractedCount: parsed.length,
      errorMessage: record.errorMessage,
      summary: (record.extractedSummary as StatementUploadResultDto['summary']) ?? null,
      transactions: parsed,
    };
  }

  async confirmTransactions(userId: string, statementId: string, dto: ConfirmStatementDto) {
    const statement = await this.prisma.statementUpload.findFirst({
      where: { id: statementId, userId },
    });
    if (!statement) {
      throw new NotFoundException('Statement upload not found');
    }
    if (statement.status === 'COMPLETED') {
      throw new BadRequestException('This statement has already been confirmed and saved.');
    }

    const selectedRows = dto.transactions.filter((t) => t.selected);
    if (selectedRows.length === 0) {
      throw new BadRequestException('Please select at least one transaction to save.');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.transaction.createMany({
        data: selectedRows.map((row) => ({
          userId,
          type: row.type,
          category: row.category,
          description: row.description.trim(),
          amount: row.amount,
          date: new Date(row.date),
          source: 'STATEMENT_PDF',
          isRecurring: row.category === 'SUBSCRIPTIONS' || row.category === 'RENT',
          statementId: statement.id,
        })),
      });

      await tx.statementUpload.update({
        where: { id: statement.id },
        data: { status: 'COMPLETED' },
      });
    });

    return {
      statementId: statement.id,
      savedCount: selectedRows.length,
      status: 'COMPLETED',
    };
  }
}
