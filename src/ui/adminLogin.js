import { t } from './i18n.js';

export async function showLogin(shell, db, onLogin) {
  shell.classList.add('login-shell');
  shell.innerHTML = '<p role="status">…</p>';
  try {
    await db.adminInfo();
  } catch (error) {
    shell.innerHTML = `<p>${t(error.message === 'admin_blocked' ? error.message : 'admin_storage')}</p>
      <button id="adm-close" class="btn-ghost">${t('publish_close')}</button>`;
    return;
  }
  if (!shell.isConnected) return;
  shell.innerHTML = `
    <form id="admin-login" autocomplete="off">
      <div class="login-title">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6">
          <rect x="4" y="10" width="16" height="12" rx="3"/><path d="M7 10V7a5 5 0 0 1 10 0v3m-5 4v4"/>
        </svg>
        <h2>${t('admin_login')}</h2>
      </div>
      <p>${t('admin_login_help')}</p>
      <label>${t('admin_username')}
        <input type="text" id="admin-username" autocomplete="username" spellcheck="false" required>
      </label>
      <label>${t('admin_password')}
        <input type="password" id="admin-password" autocomplete="current-password" required>
      </label>
      <p class="error" role="status"></p>
      <footer>
        <button type="button" id="adm-close" class="btn-ghost">${t('publish_close')}</button>
        <button type="submit" class="btn-primary">${t('admin_login')}</button>
      </footer>
    </form>`;
  const form = shell.querySelector('form');
  const username = form.querySelector('#admin-username');
  const password = form.querySelector('#admin-password');
  username.focus();
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const error = form.querySelector('[role=status]');
    const credentials = {
      username: username.value.trim(),
      password: password.value,
    };
    password.value = '';
    form.inert = true;
    error.textContent = t('admin_checking');
    try {
      await db.login(credentials);
      if (form.isConnected) onLogin();
      else db.lock();
    } catch (err) {
      form.inert = false;
      const known = ['admin_bad_credentials', 'admin_bad_password'];
      error.textContent = t(known.includes(err.message) ? err.message : 'admin_login_failed');
      password.focus();
    }
  });
}

export function backupPassword() {
  return new Promise(resolve => {
    const dialog = document.createElement('dialog');
    dialog.className = 'publish-dialog';
    dialog.innerHTML = `<form method="dialog">
      <label>${t('backup_password')}<input type="password" autocomplete="off" required></label>
      <footer><button class="btn-ghost" formnovalidate>${t('publish_close')}</button>
      <button class="btn-primary" value="ok">${t('admin_import')}</button></footer></form>`;
    dialog.onclose = () => {
      const input = dialog.querySelector('input');
      resolve(dialog.returnValue === 'ok' ? input.value : '');
      input.value = '';
      dialog.remove();
    };
    document.body.append(dialog);
    dialog.showModal();
  });
}
