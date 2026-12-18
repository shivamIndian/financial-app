import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as fs from 'fs/promises';
import * as path from 'path';
import { randomUUID } from 'crypto';

export interface StoredFileResult {
  storageKey: string;
  sizeBytes: number;
}

export interface FileStorageAdapter {
  save(userId: string, originalFilename: string, buffer: Buffer): Promise<StoredFileResult>;
  read(storageKey: string): Promise<Buffer>;
  delete(storageKey: string): Promise<void>;
}

@Injectable()
export class StorageService implements FileStorageAdapter {
  private readonly logger = new Logger(StorageService.name);
  private readonly baseDir: string;

  constructor(private readonly configService: ConfigService) {
    const dir = this.configService.get<string>('LOCAL_UPLOAD_DIR', './uploads');
    this.baseDir = path.resolve(process.cwd(), dir);
  }

  private resolveSafePath(storageKey: string): string {
    const sanitized = storageKey.replace(/^(\.\.[/\\])+/, '');
    const resolved = path.resolve(this.baseDir, sanitized);
    if (!resolved.startsWith(this.baseDir)) {
      throw new Error('Invalid storage path');
    }
    return resolved;
  }

  async save(userId: string, originalFilename: string, buffer: Buffer): Promise<StoredFileResult> {
    const safeExt = path.extname(originalFilename).toLowerCase() === '.pdf' ? '.pdf' : '.bin';
    const userFolder = userId.replace(/[^a-zA-Z0-9_-]/g, '');
    const storageKey = path.join(userFolder, `${randomUUID()}${safeExt}`);
    const fullPath = this.resolveSafePath(storageKey);

    await fs.mkdir(path.dirname(fullPath), { recursive: true });
    await fs.writeFile(fullPath, buffer);
    this.logger.debug(`Saved uploaded file to ${storageKey} (${buffer.length} bytes)`);

    return {
      storageKey,
      sizeBytes: buffer.length,
    };
  }

  async read(storageKey: string): Promise<Buffer> {
    const fullPath = this.resolveSafePath(storageKey);
    return fs.readFile(fullPath);
  }

  async delete(storageKey: string): Promise<void> {
    const fullPath = this.resolveSafePath(storageKey);
    try {
      await fs.unlink(fullPath);
    } catch {
      // File may already be deleted
    }
  }
}
