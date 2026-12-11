"use client";

import { useRef, useState } from "react";
import { AlertTriangle, Database, Download, FileArchive, Upload } from "lucide-react";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001/api";

async function responseError(response: Response) {
  const data = await response.json().catch(() => ({}));
  const message = Array.isArray(data.message) ? data.message.join(" ") : data.message;
  return message ?? "Não foi possível concluir a operação.";
}

export default function BackupsPage({
  token,
  onLogout,
}: {
  token: string;
  onLogout: () => void;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [backupFile, setBackupFile] = useState<File | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function downloadBackup() {
    setError("");
    setNotice("");
    setDownloading(true);
    try {
      const response = await fetch(`${API_URL}/backups/download`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error(await responseError(response));
      const file = await response.blob();
      const contentDisposition = response.headers.get("Content-Disposition") ?? "";
      const filename = /filename="?([^";]+)"?/i.exec(contentDisposition)?.[1] ?? "agroclaw-backup.tar.gz";
      const objectUrl = URL.createObjectURL(file);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      setNotice("Backup completo baixado.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Não foi possível baixar o backup.");
    } finally {
      setDownloading(false);
    }
  }

  async function restoreBackup() {
    if (!backupFile || restoring) return;
    const confirmed = window.confirm(
      "A restauração substituirá todo o banco e os documentos/capas atuais pelo conteúdo deste backup. As alterações feitas depois do backup serão perdidas. Deseja continuar?",
    );
    if (!confirmed) return;

    setError("");
    setNotice("");
    setRestoring(true);
    try {
      const body = new FormData();
      body.append("backup", backupFile);
      body.append("confirmReplace", "true");
      const response = await fetch(`${API_URL}/backups/restore`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body,
      });
      if (!response.ok) throw new Error(await responseError(response));
      setBackupFile(null);
      if (fileInput.current) fileInput.current.value = "";
      setNotice("Backup restaurado. Você será desconectado para entrar com os dados do backup.");
      window.setTimeout(onLogout, 1800);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Não foi possível restaurar o backup.");
    } finally {
      setRestoring(false);
    }
  }

  return (
    <section className="backups-page">
      <header className="backups-page-header">
        <div className="backups-heading-icon"><Database size={22} /></div>
        <div>
          <h2>Backup e restauração</h2>
          <p>Salve e recupere os dados e arquivos do AgroClaw.</p>
        </div>
      </header>

      {notice && <div className="backup-notice" role="status">{notice}</div>}
      {error && <div className="backup-error" role="alert">{error}</div>}

      <div className="backup-card-grid">
        <article className="backup-card">
          <div className="backup-card-heading">
            <div className="backup-card-icon"><Download size={19} /></div>
            <div>
              <h3>Baixar backup completo</h3>
              <p>Inclui o banco de dados, documentos e capas enviados.</p>
            </div>
          </div>
          <div className="backup-card-content">
            <div className="backup-includes">
              <span><Database size={15} /> Dados do sistema</span>
              <span><FileArchive size={15} /> Documentos e capas</span>
            </div>
            <button type="button" className="backup-primary-button" onClick={() => void downloadBackup()} disabled={downloading || restoring}>
              <Download size={17} />
              {downloading ? "Preparando backup..." : "Baixar backup"}
            </button>
          </div>
        </article>

        <article className="backup-card backup-restore-card">
          <div className="backup-card-heading">
            <div className="backup-card-icon restore"><Upload size={19} /></div>
            <div>
              <h3>Importar backup salvo</h3>
              <p>Restaura o banco e os documentos/capas contidos no arquivo.</p>
            </div>
          </div>
          <div className="backup-card-content">
            <div className="backup-warning">
              <AlertTriangle size={17} />
              <span>Substitui todos os dados atuais pelos dados do backup.</span>
            </div>
            <input
              ref={fileInput}
              className="sr-only"
              type="file"
              accept=".tar.gz,application/gzip"
              aria-label="Selecionar arquivo de backup"
              onChange={(event) => {
                setError("");
                setBackupFile(event.target.files?.[0] ?? null);
              }}
            />
            <div className="backup-file-row">
              <button type="button" className="backup-secondary-button" onClick={() => fileInput.current?.click()} disabled={restoring || downloading}>
                <FileArchive size={16} /> Selecionar arquivo
              </button>
              <span className="backup-file-name" title={backupFile?.name}>{backupFile?.name ?? "Nenhum arquivo selecionado"}</span>
            </div>
            <button type="button" className="backup-danger-button" onClick={() => void restoreBackup()} disabled={!backupFile || restoring || downloading}>
              <Upload size={17} />
              {restoring ? "Restaurando backup..." : "Importar e substituir"}
            </button>
          </div>
        </article>
      </div>
      <p className="backup-session-note">Após a restauração, você será desconectado e deverá entrar com a conta e a senha salvas no backup.</p>
    </section>
  );
}
