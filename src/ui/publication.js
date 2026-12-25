import { t } from './i18n.js';

export function productLink(id) {
  const url = new URL(location.pathname, location.origin);
  url.searchParams.set('product', id);
  return url.href;
}

export function openPublication(db, publish, onPublished) {
  const changes = db.changes();
  const dialog = document.createElement('dialog');
  dialog.className = 'publish-dialog';
  dialog.setAttribute('aria-labelledby', 'publish-title');
  dialog.innerHTML = `
    <h2 id="publish-title">${t('publish_btn')}</h2>
    <form autocomplete="off" ${changes.length ? '' : 'hidden'}>
      <p>${t('publish_notice')}</p>
      <h3>${t('publish_select')}</h3>
      <div class="publish-items"></div>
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
  dialog.addEventListener('close', () => { dialog.remove(); });
  confirm.addEventListener('click', () => form.requestSubmit());
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (confirm.disabled || form.hidden) return;
    const ids = selection();
    confirm.disabled = close.disabled = true;
    form.inert = true;
    status.textContent = t('publish_wait');
    status.className = '';
    try {
      await publish(ids);
      status.textContent = t('publish_done');
      status.className = 'success';
      confirm.hidden = form.hidden = true;
      onPublished();
    } catch (err) {
      status.textContent = t(/^(preview_|publish_)/.test(err.message) ? err.message : 'publish_failed');
      status.className = 'error';
      form.inert = false;
      update();
    } finally {
      close.disabled = false;
    }
  });
  document.body.append(dialog);
  dialog.showModal();
}
