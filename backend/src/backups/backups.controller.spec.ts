jest.mock('@nestjs/config', () => ({ ConfigService: class ConfigService {} }));
jest.mock('../auth/jwt-auth.guard', () => ({ JwtAuthGuard: class JwtAuthGuard {} }));
jest.mock('../auth/super-admin.guard', () => ({ SuperAdminGuard: class SuperAdminGuard {} }));

import type { Response } from 'express';
import { BackupsController } from './backups.controller';
import { BackupsService } from './backups.service';

describe('BackupsController download', () => {
  it('allows Express to serve archives from the hidden temporary directory', async () => {
    const artifact = {
      path: '/tmp/.agroclaw-backup-test/backup.tar.gz',
      filename: 'agroclaw-backup-test.tar.gz',
      cleanup: jest.fn().mockResolvedValue(undefined),
    };
    const backups = {
      createBackup: jest.fn().mockResolvedValue(artifact),
    } as unknown as BackupsService;
    const response = {
      setHeader: jest.fn(),
      download: jest.fn(),
      headersSent: false,
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
      destroy: jest.fn(),
    } as unknown as Response;
    const controller = new BackupsController(backups);

    await controller.download(response);

    expect(response.download).toHaveBeenCalledWith(
      artifact.path,
      artifact.filename,
      { dotfiles: 'allow' },
      expect.any(Function),
    );
  });
});
