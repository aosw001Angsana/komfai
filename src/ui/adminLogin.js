import { t } from './i18n.js';

export async function showLogin(shell, db, onLogin) {
  shell.classList.add('login-shell');
  shell.innerHTML = '<p role="status">…</p>';
  let info;
  try {
    info = await db.adminInfo();
  } catch (error) {
    shell.innerHTML = `<p>${t(error.message === 'admin_blocked' ? error.message : 'admin_storage')}</p>
      <button id="adm-close" class="btn-ghost">${t('publish_close')}</button>`;
    return;
  }
  if (!shell.isConnected) return;
  const first = !info.registered;
  shell.innerHTML = `
    <form id="admin-login" autocomplete="off">
      <div class="login-title">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6">
          <rect x="4" y="10" width="16" height="12" rx="3"/><path d="M7 10V7a5 5 0 0 1 10 0v3m-5 4v4"/>
        </svg>
        <h2>${t(first ? 'admin_setup' : 'admin_login')}</h2>
      </div>
      <p>${t(first ? 'admin_setup_help' : 'admin_login_help')}</p>
      <label>${t('admin_password')}
        <input type="password" id="admin-password" autocomplete="${first ? 'new-password' : 'current-password'}" required minlength="12">
      </label>
      ${first ? `<label>${t('admin_repeat')}
        <input type="password" id="admin-repeat" autocomplete="new-password" required minlength="12">
      </label>` : ''}
      <details ${info.remember ? '' : 'open'}>
        <summary>GitHub · aosw001Angsana/komfai</summary>
        <p>${t('publish_help')}<br>
          <a href="https://github.com/settings/personal-access-tokens/new?name=Komfai%20catalog&amp;target_name=aosw001Angsana&amp;contents=write&amp;expires_in=30" target="_blank" rel="noopener noreferrer">${t('publish_token')}</a>
        </p>
        <input type="password" id="admin-token" placeholder="github_pat_…" aria-label="GitHub fine-grained token" autocomplete="off" spellcheck="false" ${info.remember ? '' : 'required'}>
        <label class="remember"><input type="checkbox" id="admin-remember" ${info.remember ? 'checked' : ''}>${t('admin_remember')}</label>
      </details>
      <p class="error" role="status"></p>
      <footer>
        <button type="button" id="adm-close" class="btn-ghost">${t('publish_close')}</button>
        <button type="submit" class="btn-primary">${t(first ? 'admin_setup_btn' : 'admin_login')}</button>
      </footer>
    </form>`;
  const form = shell.querySelector('form');
  const password = form.querySelector('#admin-password');
  password.focus();
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const error = form.querySelector('[role=status]');
    if (first && password.value !== form.querySelector('#admin-repeat').value) {
      error.textContent = t('admin_mismatch');
      return;
    }
    const token = form.querySelector('#admin-token');
    const credentials = {
      password: password.value, token: token.value.trim(),
      remember: form.querySelector('#admin-remember').checked,
    };
    token.value = password.value = '';
    if (first) form.querySelector('#admin-repeat').value = '';
    form.inert = true;
    error.textContent = t('admin_checking');
    try {
      await db.login(credentials);
      form.inert = false;
      if (form.isConnected) onLogin();
      else db.lock();
    } catch (err) {
      form.inert = false;
      const known = ['publish_auth', 'admin_bad_password', 'admin_not_owner', 'admin_password_min'];
      error.textContent = t(known.includes(err.message) ? err.message : 'admin_login_failed');
      if (err.message !== 'admin_bad_password') form.querySelector('details').open = true;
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
