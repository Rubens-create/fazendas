jest.mock('@nestjs/config', () => ({ ConfigService: class ConfigService {} }));

import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { BackupsService } from './backups.service';

describe('BackupsService database restore', () => {
  it('passes the target database to pg_restore', async () => {
    const temporaryDirectory = await mkdtemp(join(tmpdir(), 'agroclaw-restore-spec-'));
    const storageRoot = join(temporaryDirectory, 'storage');
    const workingDirectory = join(temporaryDirectory, 'working');
    const backupStoragePath = join(temporaryDirectory, 'extracted', 'storage');
    const databaseDumpPath = join(temporaryDirectory, 'extracted', 'database.dump');

    try {
      await mkdir(storageRoot, { recursive: true });
      await mkdir(workingDirectory, { recursive: true });
      await mkdir(backupStoragePath, { recursive: true });
      await writeFile(join(storageRoot, 'old.txt'), 'old');
      await writeFile(join(backupStoragePath, 'restored.txt'), 'restored');
      await writeFile(databaseDumpPath, 'synthetic dump');

      const restoreService = new BackupsService({
        getOrThrow: () => 'postgresql://test-user:test-password@localhost:5432/agroclaw?schema=public',
        get: (key: string, fallback: string) => key === 'STORAGE_ROOT' ? storageRoot : fallback,
      } as never);
      const runCommand = jest.spyOn(restoreService as any, 'runCommand').mockResolvedValue('');

      await (restoreService as any).replaceStorageAndDatabase(
        workingDirectory,
        backupStoragePath,
        databaseDumpPath,
      );

      const restoreCall = runCommand.mock.calls.find(([command]) => command === 'pg_restore');
      expect(restoreCall?.[1]).toEqual(expect.arrayContaining(['--dbname', 'agroclaw']));
      expect(restoreCall?.[2]?.PGDATABASE).toBe('agroclaw');
    } finally {
      await rm(temporaryDirectory, { recursive: true, force: true });
    }
  });
});
