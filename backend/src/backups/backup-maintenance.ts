let backupRestoreInProgress = false;

export function isBackupRestoreInProgress() {
  return backupRestoreInProgress;
}

export function setBackupRestoreInProgress(value: boolean) {
  backupRestoreInProgress = value;
}
