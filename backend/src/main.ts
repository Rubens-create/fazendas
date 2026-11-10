import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { json, urlencoded } from 'express';
import type { NextFunction, Request, Response } from 'express';
import { AppModule } from './app.module';
import { ensureGlobalApiPrefix } from './api-prefix';
import { isBackupRestoreInProgress } from './backups/backup-maintenance';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('api');
  app.use((request: Request, _response: Response, next: NextFunction) => {
    request.url = ensureGlobalApiPrefix(request.url);
    if (isBackupRestoreInProgress() && !request.url.startsWith('/api/health')) {
      _response.status(503).json({ message: 'Restauração de backup em andamento. Tente novamente em instantes.' });
      return;
    }
    next();
  });
  app.use(json({ limit: '10mb' }));
  app.use(urlencoded({ limit: '10mb', extended: true }));
  app.enableCors({ origin: true, credentials: true });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  await app.listen(process.env.PORT ?? 3001);
}

void bootstrap();
