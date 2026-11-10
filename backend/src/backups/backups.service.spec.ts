jest.mock('@nestjs/config', () => ({ ConfigService: class ConfigService {} }));

import { BadRequestException } from '@nestjs/common';
import { BackupsService } from './backups.service';

describe('BackupsService archive validation', () => {
  let service: BackupsService;

  beforeEach(() => {
    service = new BackupsService({
      getOrThrow: () => 'postgresql://agroclaw:unused@db:5432/agroclaw?schema=public',
      get: (_key: string, fallback: string) => fallback,
    } as never);
  });

  it('accepts a complete archive with regular files only', async () => {
    await expect((service as any).validateArchiveMembers(
      'manifest.json\ndatabase.dump\nstorage/\nstorage/farm-covers/\nstorage/farm-covers/cover.webp',
      '-rw-r--r-- owner/group 120 manifest.json\n-rw-r--r-- owner/group 400 database.dump\ndrwxr-xr-x owner/group 0 storage/\n-rw-r--r-- owner/group 800 storage/farm-covers/cover.webp',
    )).resolves.toBeUndefined();
  });

  it('rejects paths that could escape the extraction directory', async () => {
    await expect((service as any).validateArchiveMembers(
      'manifest.json\ndatabase.dump\nstorage/\nstorage/../../outside',
      '-rw-r--r-- owner/group 120 manifest.json\n-rw-r--r-- owner/group 400 database.dump\ndrwxr-xr-x owner/group 0 storage/\n-rw-r--r-- owner/group 800 storage/../../outside',
    )).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects symbolic links in uploaded archives', async () => {
    await expect((service as any).validateArchiveMembers(
      'manifest.json\ndatabase.dump\nstorage/\nstorage/link',
      '-rw-r--r-- owner/group 120 manifest.json\n-rw-r--r-- owner/group 400 database.dump\ndrwxr-xr-x owner/group 0 storage/\nlrwxrwxrwx owner/group 0 storage/link -> /etc/passwd',
    )).rejects.toBeInstanceOf(BadRequestException);
  });
});
