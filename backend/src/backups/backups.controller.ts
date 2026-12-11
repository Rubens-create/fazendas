import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Logger,
  Post,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import type { Request, Response } from 'express';
import { randomUUID } from 'node:crypto';
import { promises as fs } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { SuperAdminGuard } from '../auth/super-admin.guard';
import { BackupsService } from './backups.service';

function backupUploadStorage() {
  return diskStorage({
    destination: (request: Request, _file, callback) => {
      const storageRoot = resolve(process.env.STORAGE_ROOT ?? './storage');
      const directory = join(storageRoot, `.agroclaw-upload-${randomUUID()}`);
      void fs.mkdir(directory, { recursive: true })
        .then(() => callback(null, directory))
        .catch(error => callback(error as Error, directory));
    },
    filename: (_request, _file, callback) => callback(null, 'backup.tar.gz'),
  });
}

@UseGuards(JwtAuthGuard, SuperAdminGuard)
@Controller('backups')
export class BackupsController {
  private readonly logger = new Logger(BackupsController.name);

  constructor(private readonly backups: BackupsService) {}

  @Get('download')
  async download(@Res() response: Response) {
    const artifact = await this.backups.createBackup();
    response.setHeader('Content-Type', 'application/gzip');
    response.setHeader('Cache-Control', 'no-store');
    response.download(artifact.path, artifact.filename, { dotfiles: 'allow' }, error => {
      void artifact.cleanup().catch(() => undefined);
      if (error) {
        const code = (error as NodeJS.ErrnoException).code ?? 'unknown';
        this.logger.error(`Backup download failed (${code}): ${error.message}`);
        if (!response.headersSent)
          response.status(500).json({ message: 'Não foi possível enviar o arquivo de backup.' });
        else response.destroy();
      }
    });
  }

  @Post('restore')
  @UseInterceptors(
    FileInterceptor('backup', {
      storage: backupUploadStorage(),
      limits: { files: 1 },
    }),
  )
  async restore(
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body('confirmReplace') confirmReplace: string | undefined,
  ) {
    if (!file) throw new BadRequestException('Selecione um arquivo de backup.');
    try {
      if (confirmReplace !== 'true')
        throw new BadRequestException('Confirme a substituição dos dados atuais.');
      return await this.backups.restoreBackup(file.path);
    } finally {
      await fs.rm(dirname(file.path), { recursive: true, force: true }).catch(() => undefined);
    }
  }
}
