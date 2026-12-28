import { t } from './i18n.js';
import { DRIVE_BACKUP_NAME, DRIVE_FOLDER_URL, DRIVE_OWNER_EMAIL } from '../storage/driveBackup.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));

function fmtSize(bytes) {
  if (!bytes) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function fmtDate(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
  } catch {
    return iso;
  }
}

function mapDriveError(err) {
  const code = err?.message || '';
  if (/^(drive_|publish_size|admin_bad_password|backup_password)/.test(code)) return t(code);
  return t('drive_failed');
}

export function openDriveBackup(drive, { onBackup, onRestore, onStateChange }) {
  const dialog = document.createElement('dialog');
  dialog.className = 'publish-dialog drive-dialog';
  dialog.setAttribute('aria-labelledby', 'drive-title');

  let busy = false;
  let files = [];
  let statusText = '';
  let statusKind = '';

  const setStatus = (text, kind = '') => {
    statusText = text;
    statusKind = kind;
    const el = dialog.querySelector('[data-drive-status]');
    if (el) {
      el.textContent = text;
      el.className = kind;
    }
  };

  const render = () => {
    const connected = drive.connected;
    const savedClient = drive.savedClientId;
    const origin = typeof location !== 'undefined' ? location.origin : 'https://aosw001angsana.github.io';
    dialog.innerHTML = `
      <h1 id="drive-title">${t('drive_title')}</h1>
      <p class="drive-lead">
        ${t('drive_folder_label')}:
        <a href="${DRIVE_FOLDER_URL}" target="_blank" rel="noopener noreferrer">${esc(drive.folderName)} ↗</a>
        · ${esc(DRIVE_OWNER_EMAIL)}
      </p>
      <p class="drive-security">${t('drive_security_note')}</p>

      ${connected ? `
        <div class="drive-connected">
          <div>
            <strong>${t('drive_connected')}</strong>
            <small>${esc(drive.email)} · ${esc(drive.folderName)}</small>
          </div>
          <button type="button" class="btn-ghost" data-act="disconnect">${t('drive_disconnect')}</button>
        </div>

        <label class="drive-autosync">
          <input type="checkbox" id="drive-autosync" ${drive.autoSync ? 'checked' : ''}>
          <span>${t('drive_autosync')}</span>
        </label>

        <div class="drive-actions">
          <button type="button" class="btn-primary" data-act="backup" autofocus>${t('drive_backup_now')}</button>
          <button type="button" class="btn-ghost" data-act="refresh">${t('drive_refresh')}</button>
        </div>

        <h3>${t('drive_files_title')} (${files.length})</h3>
        <div class="publish-items drive-files">
          ${files.length ? files.map(f => `
            <div class="drive-file-row">
              <div class="drive-file-meta">
                <strong>${esc(f.name)}</strong>
                <small>${fmtSize(f.size)}${f.modifiedTime ? ` · ${esc(fmtDate(f.modifiedTime))}` : ''}</small>
              </div>
              <button type="button" class="btn-ghost" data-restore="${esc(f.id)}">${t('drive_restore_btn')}</button>
            </div>
          `).join('') : `<p class="drive-empty">${t('drive_empty')} (${esc(DRIVE_BACKUP_NAME)})</p>`}
        </div>
      ` : `
        <form data-form="oauth" autocomplete="off">
          <label class="drive-field">
            <span>${t('drive_client_id_label')}</span>
            <input type="text" id="drive-client-id" value="${esc(savedClient)}" placeholder="1234567890-xxxx.apps.googleusercontent.com" spellcheck="false" autocomplete="off" autofocus>
          </label>
          <details class="drive-help">
            <summary>${t('drive_setup_summary')}</summary>
            <p>${t('drive_setup_help').replace('{origin}', esc(origin)).replace('{email}', esc(DRIVE_OWNER_EMAIL))}</p>
          </details>
          <div class="drive-actions">
            <button type="submit" class="btn-primary">${t('drive_connect_btn')}</button>
          </div>
        </form>

        <details class="drive-token-box">
          <summary>${t('drive_token_summary')}</summary>
          <form data-form="token" autocomplete="off">
            <label class="drive-field">
              <span>${t('drive_token_label')}</span>
              <input type="password" id="drive-access-token" placeholder="ya29.…" autocomplete="off" spellcheck="false" required>
            </label>
            <button type="submit" class="btn-ghost">${t('drive_token_connect')}</button>
          </form>
        </details>
      `}

      <p data-drive-status class="${statusKind}" role="status">${esc(statusText)}</p>
      <footer>
        <button type="button" class="btn-ghost" data-act="close">${t('publish_close')}</button>
      </footer>
    `;

    dialog.querySelectorAll('button, input').forEach(el => {
      el.disabled = busy;
    });
  };

  const runTask = async (waitKey, fn) => {
    if (busy) return;
    busy = true;
    statusText = waitKey ? t(waitKey) : '';
    statusKind = '';
    render();
    try {
      await fn();
    } catch (err) {
      statusText = mapDriveError(err);
      statusKind = 'error';
    } finally {
      busy = false;
      render();
      onStateChange?.();
    }
  };

  const refreshFiles = async () => {
    files = await drive.listBackups();
  };

  dialog.addEventListener('cancel', (e) => {
    if (busy) e.preventDefault();
  });
  dialog.addEventListener('close', () => {
    dialog.returnValue = '';
    dialog.remove();
  });

  dialog.addEventListener('change', (e) => {
    if (e.target.id === 'drive-autosync') {
      drive.autoSync = e.target.checked;
      onStateChange?.();
    }
  });

  dialog.addEventListener('submit', (e) => {
    e.preventDefault();
    if (busy) return;
    const kind = e.target.dataset.form;
    if (kind === 'oauth') {
      const clientId = dialog.querySelector('#drive-client-id')?.value.trim() || '';
      runTask('drive_connecting', async () => {
        await drive.connectWithClientId(clientId);
        await refreshFiles();
        statusText = t('drive_connected_ok');
        statusKind = 'success';
      });
    } else if (kind === 'token') {
      const input = dialog.querySelector('#drive-access-token');
      const token = input?.value.trim() || '';
      if (input) input.value = '';
      runTask('drive_connecting', async () => {
        await drive.connectWithToken(token);
        await refreshFiles();
        statusText = t('drive_connected_ok');
        statusKind = 'success';
      });
    }
  });

  dialog.addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn || busy) return;
    const act = btn.dataset.act;
    if (act === 'close') {
      dialog.close();
    } else if (act === 'disconnect') {
      drive.disconnect();
      files = [];
      setStatus(t('drive_disconnected'));
      render();
      onStateChange?.();
    } else if (act === 'refresh') {
      runTask('drive_loading_files', async () => {
        await refreshFiles();
        statusText = '';
      });
    } else if (act === 'backup') {
      runTask('drive_uploading', async () => {
        const saved = await onBackup();
        await refreshFiles();
        statusText = `${t('drive_backup_ok')} (${saved.name})`;
        statusKind = 'success';
      });
    } else if (btn.dataset.restore) {
      const fileId = btn.dataset.restore;
      runTask('drive_restoring', async () => {
        const res = await onRestore(fileId);
        statusText = `${t('import_ok')} · ${res.modelsCount} 3D`;
        statusKind = 'success';
      });
    }
  });

  render();
  document.body.append(dialog);
  dialog.showModal();

  if (drive.connected) {
    runTask('drive_loading_files', async () => {
      await refreshFiles();
      statusText = '';
    });
  }
}
