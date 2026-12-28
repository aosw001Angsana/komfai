import { t } from './i18n.js';

export function productLink(id) {
  const url = new URL(location.pathname, location.origin);
  url.searchParams.set('product', id);
  return url.href;
}

export function openPublication(db, publish, onPublished) {
  const changes = db.changes();
  const hasToken = db.hasPublishToken;
  const dialog = document.createElement('dialog');
  dialog.className = 'publish-dialog';
  dialog.setAttribute('aria-labelledby', 'publish-title');
  dialog.innerHTML = `
    <h1 id="publish-title">${t('publish_btn')}</h1>
    <form autocomplete="off" ${changes.length ? '' : 'hidden'}>
      <p>${t('publish_notice')}</p>
      <h3>${t('publish_select')}</h3>
      <div class="publish-items"></div>
      <details class="publish-auth-box" ${hasToken ? '' : 'open'}>
        <summary>GitHub · aosw001Angsana/komfai</summary>
        <p>${t('publish_help')}<br>
          <a href="https://github.com/settings/personal-access-tokens/new?name=Komfai%20catalog&amp;target_name=aosw001Angsana&amp;contents=write&amp;expires_in=30" target="_blank" rel="noopener noreferrer">${t('publish_token')}</a>
        </p>
        <input type="password" id="publish-token" placeholder="github_pat_…" aria-label="GitHub fine-grained token" autocomplete="off" spellcheck="false" ${hasToken ? '' : 'required'}>
        <label class="remember"><input type="checkbox" id="publish-remember" ${db.rememberPublishToken ? 'checked' : ''}>${t('admin_remember')}</label>
      </details>
    </form>
    <p role="status">${changes.length ? '' : t('publish_empty')}</p>
    <footer>
      <button class="btn-ghost" type="button" id="publish-close">${t('publish_close')}</button>
      <button class="btn-primary" type="button" id="publish-confirm" ${changes.length ? '' : 'hidden'}>${t('publish_confirm')}</button>
    </footer>`;
  const form = dialog.querySelector('form');
  const status = dialog.querySelector('[role=status]');
  const list = dialog.querySelector('.publish-items');
  const confirm = dialog.querySelector('#publish-confirm');
  const close = dialog.querySelector('#publish-close');
  const tokenInput = dialog.querySelector('#publish-token');
  const rememberInput = dialog.querySelector('#publish-remember');
  const authDetails = dialog.querySelector('.publish-auth-box');
  for (const change of changes) {
    const label = document.createElement('label');
    const check = document.createElement('input');
    check.type = 'checkbox';
    check.value = change.id;
    // Removals always require an explicit selection.
    check.checked = change.action.startsWith('publish_');
    const filename = change.product?.modelMeta?.fileName;
    label.append(check, t(change.action) + ' · ' + change.name + (filename ? ' · ' + filename : ''));
    list.append(label);
  }
  const selection = () => new Set(Array.from(list.querySelectorAll(':checked'), el => el.value));
  const update = () => {
    const count = selection().size;
    confirm.disabled = !count;
    confirm.textContent = t('publish_confirm') + ' (' + count + ')';
  };
  update();
  list.addEventListener('change', update);
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('cancel', e => { if (close.disabled) e.preventDefault(); });
  dialog.addEventListener('close', () => {
    dialog.returnValue = '';
    dialog.remove();
  });
  confirm.addEventListener('click', () => form.requestSubmit());
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (confirm.disabled || form.hidden) return;
    const ids = selection();
    const token = tokenInput?.value.trim() || '';
    const remember = Boolean(rememberInput?.checked);
    if (!db.hasPublishToken && !token) {
      authDetails.open = true;
      status.textContent = t('publish_auth');
      status.className = 'error';
      tokenInput?.focus();
      return;
    }
    if (tokenInput) tokenInput.value = '';
    confirm.disabled = close.disabled = true;
    form.inert = true;
    status.textContent = t('publish_wait');
    status.className = '';
    try {
      await publish(ids, { token, remember });
      status.textContent = t('publish_done');
      status.className = 'success';
      confirm.hidden = form.hidden = true;
      onPublished();
    } catch (err) {
      const code = err?.message || '';
      status.textContent = t(/^(preview_|publish_|admin_not_owner)/.test(code) ? code : 'publish_failed');
      status.className = 'error';
      if (code === 'publish_auth' || code === 'admin_not_owner') authDetails.open = true;
      form.inert = false;
      update();
    } finally {
      close.disabled = false;
    }
  });
  document.body.append(dialog);
  dialog.showModal();
}
