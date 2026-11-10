import {
  BadRequestException,
  ConflictException,
  HttpException,
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { promises as fs } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { setBackupRestoreInProgress } from './backup-maintenance';

const BACKUP_FORMAT = 'agroclaw-full-backup';
const BACKUP_VERSION = 1;
const MAX_ARCHIVE_LISTING_BYTES = 32 * 1024 * 1024;
const INTERNAL_STORAGE_PREFIX = '.agroclaw-';

type BackupManifest = {
  format: typeof BACKUP_FORMAT;
  version: typeof BACKUP_VERSION;
  createdAt: string;
  includes: ['database', 'storage'];
};

export type BackupArtifact = {
  path: string;
  filename: string;
  cleanup: () => Promise<void>;
};

@Injectable()
export class BackupsService {
  private readonly logger = new Logger(BackupsService.name);
  private readonly databaseUrl: string;
  private readonly storageRoot: string;
  private operationInProgress = false;

  constructor(config: ConfigService) {
    this.databaseUrl = config.getOrThrow<string>('DATABASE_URL');
    this.storageRoot = resolve(config.get<string>('STORAGE_ROOT', './storage'));
  }

  async createBackup(): Promise<BackupArtifact> {
    this.acquireOperation();
    let workingDirectory: string | undefined;

    try {
      await fs.mkdir(this.storageRoot, { recursive: true });
      workingDirectory = await fs.mkdtemp(
        join(this.storageRoot, `${INTERNAL_STORAGE_PREFIX}backup-`),
      );
      const bundleDirectory = join(workingDirectory, 'bundle');
      await fs.mkdir(bundleDirectory);

      const manifest: BackupManifest = {
        format: BACKUP_FORMAT,
        version: BACKUP_VERSION,
        createdAt: new Date().toISOString(),
        includes: ['database', 'storage'],
      };
      const manifestPath = join(bundleDirectory, 'manifest.json');
      const databaseDumpPath = join(bundleDirectory, 'database.dump');
      const filename = `agroclaw-backup-${new Date().toISOString().replace(/[:.]/g, '-')}.tar.gz`;
      const archivePath = join(workingDirectory, filename);
      const storageDirectoryName = basename(this.storageRoot);
      const storageDirectoryPattern = storageDirectoryName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

      await fs.writeFile(manifestPath, JSON.stringify(manifest, null, 2), {
        encoding: 'utf8',
        mode: 0o600,
      });
      await this.runCommand(
        'pg_dump',
        ['--format=custom', '--no-owner', '--no-acl', '--file', databaseDumpPath],
        this.databaseEnvironment(),
      );
      await this.runCommand('tar', [
        '--create',
        '--gzip',
        '--file',
        archivePath,
        '--directory',
        bundleDirectory,
        'manifest.json',
        'database.dump',
        '--directory',
        dirname(this.storageRoot),
        `--exclude=${storageDirectoryName}/${INTERNAL_STORAGE_PREFIX}*`,
        `--transform=s,^${storageDirectoryPattern}$,storage/,`,
        `--transform=s,^${storageDirectoryPattern}/,storage/,`,
        storageDirectoryName,
      ]);

      const directoryForCleanup = workingDirectory;
      return {
        path: archivePath,
        filename,
        cleanup: () => fs.rm(directoryForCleanup, { recursive: true, force: true }),
      };
    } catch {
      if (workingDirectory)
        await fs.rm(workingDirectory, { recursive: true, force: true }).catch(() => undefined);
      throw new InternalServerErrorException('Não foi possível criar o backup completo.');
    } finally {
      this.operationInProgress = false;
    }
  }

  async restoreBackup(uploadPath: string) {
    this.acquireOperation();
    setBackupRestoreInProgress(true);
    let workingDirectory: string | undefined;
    let databaseRestoreStarted = false;

    try {
      await fs.mkdir(this.storageRoot, { recursive: true });
      workingDirectory = await fs.mkdtemp(
        join(this.storageRoot, `${INTERNAL_STORAGE_PREFIX}restore-`),
      );
      const listing = await this.runCommand(
        'tar',
        ['--list', '--gzip', '--file', uploadPath],
        undefined,
        true,
      );
      const verboseListing = await this.runCommand(
        'tar',
        ['--list', '--verbose', '--gzip', '--file', uploadPath],
        undefined,
        true,
      );
      this.validateArchiveMembers(listing, verboseListing);

      const extractedDirectory = join(workingDirectory, 'extracted');
      await fs.mkdir(extractedDirectory);
      await this.runCommand('tar', [
        '--extract',
        '--gzip',
        '--file',
        uploadPath,
        '--directory',
        extractedDirectory,
        '--no-same-owner',
        '--no-same-permissions',
      ]);

      const manifestPath = join(extractedDirectory, 'manifest.json');
      const databaseDumpPath = join(extractedDirectory, 'database.dump');
      const backupStoragePath = join(extractedDirectory, 'storage');
      await this.validateExtractedBackup(manifestPath, databaseDumpPath, backupStoragePath);
      await this.runCommand('pg_restore', ['--list', databaseDumpPath]);

      databaseRestoreStarted = true;
      await this.replaceStorageAndDatabase(
        workingDirectory,
        backupStoragePath,
        databaseDumpPath,
      );
      return { restored: true, message: 'Backup completo restaurado.' };
    } catch (error) {
      if (error instanceof HttpException) throw error;
      if (!databaseRestoreStarted)
        throw new BadRequestException('O arquivo não é um backup completo válido do AgroClaw.');
      throw new InternalServerErrorException(
        'Não foi possível restaurar o backup. Os dados anteriores foram preservados.',
      );
    } finally {
      if (workingDirectory)
        await fs.rm(workingDirectory, { recursive: true, force: true }).catch(() => undefined);
      setBackupRestoreInProgress(false);
      this.operationInProgress = false;
    }
  }

  private acquireOperation() {
    if (this.operationInProgress)
      throw new ConflictException('Já existe uma operação de backup em andamento.');
    this.operationInProgress = true;
  }

  private databaseEnvironment(): NodeJS.ProcessEnv {
    const url = new URL(this.databaseUrl);
    if (url.protocol !== 'postgres:' && url.protocol !== 'postgresql:')
      throw new Error('Unsupported database protocol');
    const databaseName = decodeURIComponent(url.pathname.replace(/^\//, ''));
    if (!databaseName) throw new Error('Database name is missing');

    const environment: NodeJS.ProcessEnv = {
      ...process.env,
      PGHOST: url.hostname.replace(/^\[|\]$/g, ''),
      PGPORT: url.port || '5432',
      PGUSER: decodeURIComponent(url.username),
      PGPASSWORD: decodeURIComponent(url.password),
      PGDATABASE: databaseName,
      PGAPPNAME: 'agroclaw-backup',
    };
    const sslMode = url.searchParams.get('sslmode');
    const sslRootCertificate = url.searchParams.get('sslrootcert');
    if (sslMode) environment.PGSSLMODE = sslMode;
    if (sslRootCertificate) environment.PGSSLROOTCERT = sslRootCertificate;
    return environment;
  }

  private async validateArchiveMembers(listing: string, verboseListing: string) {
    const members = listing.split(/\r?\n/).filter(Boolean);
    if (!members.length || members.length > 1_000_000)
      throw new BadRequestException('O arquivo de backup está vazio ou excede os limites.');

    const seen = new Set<string>();
    let hasManifest = false;
    let hasDatabase = false;
    let hasStorage = false;

    for (const member of members) {
      const normalized = member.replace(/\/+$/, '');
      const parts = normalized.split('/');
      if (
        !normalized ||
        normalized.startsWith('/') ||
        normalized.includes('\\') ||
        parts.some(part => !part || part === '..' || part === '.')
      ) {
        throw new BadRequestException('O arquivo contém um caminho inválido.');
      }
      if (seen.has(normalized))
        throw new BadRequestException('O arquivo contém entradas duplicadas.');
      seen.add(normalized);

      if (normalized === 'manifest.json') hasManifest = true;
      else if (normalized === 'database.dump') hasDatabase = true;
      else if (normalized === 'storage') hasStorage = true;
      else if (normalized.startsWith('storage/')) {
        hasStorage = true;
        if (normalized.split('/').some(part => part.startsWith(INTERNAL_STORAGE_PREFIX)))
          throw new BadRequestException('O arquivo contém diretórios internos inválidos.');
      } else {
        throw new BadRequestException('O arquivo contém itens fora do formato de backup.');
      }
    }

    if (!hasManifest || !hasDatabase || !hasStorage)
      throw new BadRequestException('O backup não contém o banco e os arquivos necessários.');

    for (const entry of verboseListing.split(/\r?\n/).filter(Boolean)) {
      if (entry[0] !== '-' && entry[0] !== 'd')
        throw new BadRequestException('O backup contém arquivos especiais ou links.');
    }
  }

  private async validateExtractedBackup(
    manifestPath: string,
    databaseDumpPath: string,
    backupStoragePath: string,
  ) {
    const manifestStats = await fs.stat(manifestPath);
    if (manifestStats.size > 64 * 1024)
      throw new BadRequestException('O manifesto do backup é inválido.');
    const manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8')) as Partial<BackupManifest>;
    if (
      manifest.format !== BACKUP_FORMAT ||
      manifest.version !== BACKUP_VERSION ||
      typeof manifest.createdAt !== 'string' ||
      !Array.isArray(manifest.includes) ||
      !manifest.includes.includes('database') ||
      !manifest.includes.includes('storage')
    ) {
      throw new BadRequestException('A versão deste backup não é compatível.');
    }

    const dumpStats = await fs.stat(databaseDumpPath);
    if (!dumpStats.isFile() || dumpStats.size === 0)
      throw new BadRequestException('O backup do banco está vazio.');
    await this.validateStorageTree(backupStoragePath);
  }

  private async validateStorageTree(directory: string): Promise<void> {
    const directoryStats = await fs.lstat(directory);
    if (!directoryStats.isDirectory() || directoryStats.isSymbolicLink())
      throw new BadRequestException('A área de arquivos do backup é inválida.');

    for (const entry of await fs.readdir(directory, { withFileTypes: true })) {
      if (entry.name.startsWith(INTERNAL_STORAGE_PREFIX))
        throw new BadRequestException('O backup contém diretórios internos inválidos.');
      const entryPath = join(directory, entry.name);
      const entryStats = await fs.lstat(entryPath);
      if (entryStats.isSymbolicLink())
        throw new BadRequestException('O backup não pode conter links simbólicos.');
      if (entryStats.isDirectory()) await this.validateStorageTree(entryPath);
      else if (!entryStats.isFile())
        throw new BadRequestException('O backup contém um tipo de arquivo inválido.');
    }
  }

  private async replaceStorageAndDatabase(
    workingDirectory: string,
    backupStoragePath: string,
    databaseDumpPath: string,
  ) {
    const previousStoragePath = join(workingDirectory, 'previous-storage');
    await fs.mkdir(previousStoragePath);
    const movedEntries: string[] = [];
    const installedEntries: string[] = [];
    let phase = 'staging-existing-storage';

    try {
      for (const entry of await fs.readdir(this.storageRoot)) {
        if (entry.startsWith(INTERNAL_STORAGE_PREFIX)) continue;
        await fs.rename(join(this.storageRoot, entry), join(previousStoragePath, entry));
        movedEntries.push(entry);
      }

      phase = 'installing-backup-storage';
      for (const entry of await fs.readdir(backupStoragePath)) {
        await fs.rename(join(backupStoragePath, entry), join(this.storageRoot, entry));
        installedEntries.push(entry);
      }

      phase = 'pg_restore';
      const databaseEnvironment = this.databaseEnvironment();
      const databaseName = databaseEnvironment.PGDATABASE;
      if (!databaseName) throw new Error('Database name is missing');
      await this.runCommand(
        'pg_restore',
        [
          '--dbname',
          databaseName,
          '--clean',
          '--if-exists',
          '--no-owner',
          '--no-acl',
          '--single-transaction',
          '--exit-on-error',
          databaseDumpPath,
        ],
        databaseEnvironment,
      );
    } catch (error) {
      const errorCode = (error as NodeJS.ErrnoException)?.code ?? 'none';
      const commandExit = error instanceof Error
        ? /Command failed \((\d+)\):/.exec(error.message)?.[1] ?? 'none'
        : 'none';
      const firstLine = error instanceof Error ? error.message.split(/\r?\n/, 1)[0] : '';
      const safeSummary = firstLine
        .replace(/postgres(?:ql)?:\/\/[^@\s]+@/gi, 'postgresql://[redacted]@')
        .replace(/"[^"]*"/g, '"[redacted]"')
        .replace(/'[^']*'/g, "'[redacted]'")
        .slice(0, 240);
      this.logger.error(
        `Restore failed during ${phase}; command_exit=${commandExit}; error_code=${errorCode}; detail=${safeSummary || 'unknown'}`,
      );
      try {
        for (const entry of installedEntries.reverse())
          await fs.rm(join(this.storageRoot, entry), { recursive: true, force: true });
        for (const entry of movedEntries.reverse())
          await fs.rename(join(previousStoragePath, entry), join(this.storageRoot, entry));
      } catch {
        throw new InternalServerErrorException(
          'A restauração falhou e os arquivos anteriores não puderam ser recuperados automaticamente.',
        );
      }
      throw new InternalServerErrorException(
        'A restauração falhou. Os dados anteriores foram mantidos.',
      );
    }
  }

  private runCommand(
    command: string,
    args: string[],
    env: NodeJS.ProcessEnv = process.env,
    captureStdout = false,
  ): Promise<string> {
    return new Promise((resolveCommand, rejectCommand) => {
      const child = spawn(command, args, {
        env,
        stdio: ['ignore', captureStdout ? 'pipe' : 'ignore', 'pipe'],
      });
      let stdout = '';
      let stderr = '';
      let stdoutTooLarge = false;

      child.stdout?.on('data', (chunk: Buffer) => {
        if (stdout.length + chunk.length > MAX_ARCHIVE_LISTING_BYTES) {
          stdoutTooLarge = true;
          child.kill('SIGKILL');
          return;
        }
        stdout += chunk.toString('utf8');
      });
      child.stderr?.on('data', (chunk: Buffer) => {
        if (stderr.length < 4096) stderr += chunk.toString('utf8');
      });
      child.once('error', rejectCommand);
      child.once('close', code => {
        if (stdoutTooLarge) {
          rejectCommand(new Error('Command output exceeds the allowed size.'));
        } else if (code !== 0) {
          rejectCommand(new Error(`Command failed (${code}): ${stderr}`));
        } else {
          resolveCommand(stdout);
        }
      });
    });
  }
}
