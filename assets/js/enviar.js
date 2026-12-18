// Tela "Enviar música": envia os arquivos em pedaços para o servidor
(function () {
  const form = document.getElementById('sendForm');
  if (!form) return;

  const TYPES = {
    single: { label: 'Single', min: 1, max: 1 },
    album:  { label: 'Álbum',  min: 2, max: 25 }
  };
  const ALLOWED = /\.(wav|mp3|flac)$/i;

  const tracksEl = document.getElementById('tracks');
  const tpl = document.getElementById('trackTpl');
  const addBtn = document.getElementById('addTrack');
  const hint = document.getElementById('tracksHint');
  const titleField = document.getElementById('titleField');
  const releaseTitle = document.getElementById('releaseTitle');
  const countField = document.getElementById('countField');
  const songCount = document.getElementById('songCount');
  // músicas tiradas pela troca de tipo ou de quantidade: voltam preenchidas se o número subir
  const stash = [];
  const doneEl = document.getElementById('sendDone');
  const pairBody = document.getElementById('pairBody');

  const $ = (sel, el) => (el || document).querySelector(sel);
  const type = () => form.querySelector('input[name="tipo"]:checked').value;

  const fmtSize = (b) => b >= 1048576 ? (b / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';

  /* ---------- Músicas ---------- */
  function renumber() {
    const items = [...tracksEl.querySelectorAll('.track')];
    items.forEach((t, i) => {
      $('.track-num', t).textContent = i + 1;
      $('.js-up', t).disabled = i === 0;
      $('.js-down', t).disabled = i === items.length - 1;
      $('.js-remove', t).disabled = items.length <= TYPES[type()].min;
      const name = $('.t-name', t);
      name.id = 'tn' + (i + 1);
      $('.t-name-label', t).setAttribute('for', name.id);
    });
    const cfg = TYPES[type()];
    const isAlbum = type() === 'album';
    addBtn.disabled = items.length >= cfg.max;
    addBtn.style.display = isAlbum && items.length ? '' : 'none';
    if (isAlbum && items.length) songCount.value = items.length;
    hint.textContent = !isAlbum ? ''
      : items.length ? 'Use as setas para definir a ordem em que as músicas aparecem.'
      : 'Escolha quantas músicas o álbum tem para abrir os campos.';
    updateSummary();
  }

  function addTrack() {
    const node = tpl.content.firstElementChild.cloneNode(true);
    tracksEl.appendChild(node);
    bindTrack(node);
    renumber();
    return node;
  }

  function setFile(track, file) {
    const drop = $('.file-drop', track);
    const field = drop.closest('.field');
    if (file && !ALLOWED.test(file.name)) {
      $('input[type=file]', drop).value = '';
      drop.classList.remove('has-file');
      $('.fd-text b', drop).textContent = 'Arraste o arquivo ou clique para escolher';
      $('.fd-text span', drop).textContent = 'WAV (recomendado), MP3 ou FLAC';
      field.classList.add('has-error');
      $('.field-error', field).textContent = 'Formato não aceito. Envie WAV, MP3 ou FLAC.';
      updateSummary();
      return;
    }
    field.classList.remove('has-error');
    const input = $('input[type=file]', drop);
    if (file) {
      const dt = new DataTransfer();
      dt.items.add(file);
      input.files = dt.files;
      drop.classList.add('has-file');
      $('.fd-text b', drop).textContent = file.name;
      $('.fd-text span', drop).textContent = fmtSize(file.size);
    } else {
      input.value = '';
      drop.classList.remove('has-file');
      $('.fd-text b', drop).textContent = 'Arraste o arquivo ou clique para escolher';
      $('.fd-text span', drop).textContent = 'WAV (recomendado), MP3 ou FLAC';
    }
    updateSummary();
  }

  function bindTrack(t) {
    const drop = $('.file-drop', t);
    const input = $('input[type=file]', drop);
    input.addEventListener('change', () => setFile(t, input.files[0] || null));
    ['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('is-over'); }));
    ['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('is-over'); }));
    drop.addEventListener('drop', e => { if (e.dataTransfer.files[0]) setFile(t, e.dataTransfer.files[0]); });
    $('.file-clear', drop).addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); setFile(t, null); });
    $('.t-name', t).addEventListener('input', () => { $('.t-name', t).closest('.field').classList.remove('has-error'); updateSummary(); });

    $('.js-up', t).addEventListener('click', () => { const p = t.previousElementSibling; if (p) { tracksEl.insertBefore(t, p); renumber(); } });
    $('.js-down', t).addEventListener('click', () => { const n = t.nextElementSibling; if (n) { tracksEl.insertBefore(n, t); renumber(); } });
    $('.js-remove', t).addEventListener('click', () => {
      if (tracksEl.children.length <= TYPES[type()].min) return;
      t.remove();
      renumber();
    });
  }

  /* ---------- Tipo de lançamento ---------- */
  function setCount(n) {
    while (tracksEl.children.length > n) {
      const last = tracksEl.lastElementChild;
      stash.unshift(last);
      last.remove();
    }
    while (tracksEl.children.length < n) {
      if (stash.length) tracksEl.appendChild(stash.shift());
      else addTrack();
    }
    renumber();
  }

  function applyType() {
    const isAlbum = type() === 'album';
    countField.style.display = isAlbum ? '' : 'none';
    countField.classList.remove('has-error');
    songCount.required = isAlbum;
    document.getElementById('titleStack').style.display = isAlbum ? '' : 'none';
    releaseTitle.required = isAlbum;
    setCount(isAlbum ? Number(songCount.value) || 0 : 1);
  }

  for (let n = TYPES.album.min; n <= TYPES.album.max; n++) songCount.add(new Option(n + ' músicas', n));
  songCount.addEventListener('change', () => { countField.classList.remove('has-error'); setCount(Number(songCount.value)); });
  form.querySelectorAll('input[name="tipo"]').forEach(r => r.addEventListener('change', applyType));
  addBtn.addEventListener('click', () => { setCount(tracksEl.children.length + 1); $('.t-name', tracksEl.lastElementChild).focus(); });

  /* ---------- Capa ---------- */
  const coverOwn = document.getElementById('coverOwn');
  const coverNew = document.getElementById('coverNew');
  const coverBrief = document.getElementById('coverBrief');
  const wantPhoto = document.getElementById('wantPhoto');
  const photoField = document.getElementById('photoField');

  function bindImage(dropEl) {
    const input = $('input', dropEl);
    const field = dropEl.closest('.field');
    const missing = $('.field-error', field).textContent;
    input.addEventListener('change', () => {
      const f = input.files[0];
      field.classList.remove('has-error');
      $('.field-error', field).textContent = missing;
      if (f && /^image\/(jpeg|png)$/.test(f.type)) {
        $('img', dropEl).src = URL.createObjectURL(f);
        dropEl.classList.add('has-file');
      } else {
        input.value = '';
        dropEl.classList.remove('has-file');
        if (f) mark(field, 'Formato não aceito. Envie JPG ou PNG.');
      }
      updateSummary();
    });
    ['dragenter', 'dragover'].forEach(ev => dropEl.addEventListener(ev, e => { e.preventDefault(); dropEl.classList.add('is-over'); }));
    ['dragleave', 'drop'].forEach(ev => dropEl.addEventListener(ev, e => { e.preventDefault(); dropEl.classList.remove('is-over'); }));
    return input;
  }
  const coverInput = bindImage(document.getElementById('coverDrop'));
  const photoInput = bindImage(document.getElementById('photoDrop'));
  const wantsNewCover = () => form.querySelector('input[name="capa"]:checked').value === 'criar';

  function applyCover() {
    coverOwn.style.display = wantsNewCover() ? 'none' : '';
    coverNew.style.display = wantsNewCover() ? '' : 'none';
    photoField.style.display = wantPhoto.checked ? '' : 'none';
    updateSummary();
  }
  form.querySelectorAll('input[name="capa"]').forEach(r => r.addEventListener('change', applyCover));
  wantPhoto.addEventListener('change', applyCover);
  coverBrief.addEventListener('input', () => coverBrief.closest('.field').classList.remove('has-error'));

  /* ---------- Resumo ---------- */
  function updateSummary() {
    const items = [...tracksEl.querySelectorAll('.track')];
    let done = 0;
    const list = document.getElementById('sumList');
    list.innerHTML = '';
    items.forEach((t, i) => {
      const name = $('.t-name', t).value.trim();
      const file = $('input[type=file]', t).files[0];
      const ok = !!(name && file);
      t.classList.toggle('is-done', ok);
      if (ok) done++;
      const li = document.createElement('li');
      if (ok) li.className = 'is-done';
      li.innerHTML = '<span class="dot">✓</span><span><span class="nm"></span><span class="fl"></span></span>';
      $('.nm', li).textContent = (i + 1) + '. ' + (name || 'Sem nome ainda');
      $('.fl', li).textContent = file ? file.name : 'Arquivo pendente';
      list.appendChild(li);
    });
    const cfg = TYPES[type()];
    $('#sumType').textContent = cfg.label;
    $('#sumCover').textContent = wantsNewCover()
      ? (wantPhoto.checked ? 'Criar com sua foto' : 'Criar para você')
      : (coverInput.files[0] ? 'Enviada' : 'Pendente');
    $('#sumTitle').textContent = cfg.max === 1 ? ($('.t-name', items[0] || document.body)?.value.trim() || '—') : (releaseTitle.value.trim() || '—');
    $('#sumCount').textContent = !items.length ? '—' : items.length + (items.length === 1 ? ' música' : ' músicas');
    $('#sumDone').textContent = done + ' de ' + items.length;
    $('#sumBar').style.width = (items.length ? (done / items.length) * 100 : 0) + '%';
  }
  releaseTitle.addEventListener('input', updateSummary);

  /* ---------- Envio (demonstração) ---------- */
  function mark(field, msg) {
    field.classList.add('has-error');
    const err = $('.field-error', field);
    if (err && msg) err.textContent = msg;
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    form.querySelectorAll('.has-error').forEach(f => f.classList.remove('has-error'));
    let firstBad = null;
    const flag = (field, msg) => { mark(field, msg); if (!firstBad) firstBad = field; };

    form.querySelectorAll('.field input[required], .field select[required]').forEach(inp => {
      if (inp.type === 'file' || inp.closest('.template')) return;
      if (!inp.checkValidity() || !String(inp.value).trim()) flag(inp.closest('.field'), inp.type === 'email' ? 'Informe um e-mail válido.' : 'Campo obrigatório.');
    });

    if (!wantsNewCover()) {
      if (!coverInput.files[0]) flag(coverOwn, 'Envie a imagem da capa.');
    } else {
      if (!coverBrief.value.trim()) flag(coverBrief.closest('.field'));
      if (wantPhoto.checked && !photoInput.files[0]) flag(photoField, 'Envie a sua foto.');
    }

    const items = [...tracksEl.querySelectorAll('.track')];
    const cfg = TYPES[type()];
    items.forEach(t => {
      const nameField = $('.t-name', t).closest('.field');
      if (!$('.t-name', t).value.trim()) flag(nameField, 'Dê um nome para esta música.');
      const fileField = $('.file-drop', t).closest('.field');
      if (!$('input[type=file]', t).files[0]) flag(fileField, 'Anexe o arquivo desta música.');
    });

    if (firstBad) { firstBad.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }

    if (API) { upload(items, cfg); return; }
    // sem servidor configurado, nunca mostrar como enviado
    errorEl.textContent = 'O envio ainda não está disponível neste endereço. Nada foi enviado.';
    errorEl.hidden = false;
  });

  // Confirmação depois que o servidor recebeu tudo: cada nome com o seu arquivo
  function showDone(items, cfg, codigo) {
    pairBody.innerHTML = '';
    $('#doneText').textContent = 'Recebemos os seus arquivos. Anote o código ' + codigo + '. A nossa equipe fala com você pelo e-mail informado.';
    items.forEach((t, i) => {
      const tr = document.createElement('tr');
      const file = $('input[type=file]', t).files[0];
      const extra = [$('.t-feat', t).value.trim() && 'feat. ' + $('.t-feat', t).value.trim(), $('.t-explicit', t).checked && 'Explícita'].filter(Boolean).join(' · ');
      tr.innerHTML = '<td></td><td><b></b><div class="field-hint"></div></td><td></td>';
      tr.children[0].textContent = String(i + 1).padStart(2, '0');
      $('b', tr).textContent = $('.t-name', t).value.trim();
      $('.field-hint', tr).textContent = extra;
      tr.children[2].textContent = file.name + ' (' + fmtSize(file.size) + ')';
      pairBody.appendChild(tr);
    });
    $('#doneTitle').textContent = (cfg.max === 1 ? $('.t-name', items[0]).value.trim() : releaseTitle.value.trim()) + ' · ' + cfg.label;
    $('#doneArtist').textContent = $('#artistName').value.trim();
    $('#doneCover').textContent = !wantsNewCover()
      ? 'Capa enviada: ' + coverInput.files[0].name
      : 'Capa para criar: ' + coverBrief.value.trim() + (wantPhoto.checked ? '\nFoto do artista: ' + photoInput.files[0].name : '\nSem foto do artista.');
    document.querySelector('.send-layout').style.display = 'none';
    doneEl.classList.add('is-visible');
    doneEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /* ---------- Envio para o servidor ---------- */
  const local = ['localhost', '127.0.0.1'].includes(location.hostname);
  const API = local ? 'http://' + location.hostname + '/ariusic-envio/api.php' : form.dataset.api;
  const CHUNK = 1.5 * 1048576;
  const submitBtn = $('button[type=submit]', form);
  const progress = document.getElementById('sendProgress');
  const errorEl = document.getElementById('sendError');
  let pending = null; // envio interrompido: tentar de novo continua de onde parou
  let sending = false;

  class ServerError extends Error {}

  async function call(action, body) {
    const isForm = body instanceof FormData;
    const res = await fetch(API + '?a=' + action, {
      method: 'POST',
      body: isForm ? body : JSON.stringify(body),
      headers: isForm ? {} : { 'Content-Type': 'application/json' }
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 409 && typeof data.recebido === 'number') return data;
    if (!res.ok) throw new (res.status >= 500 ? Error : ServerError)(data.erro || 'O servidor não respondeu como esperado.');
    return data;
  }

  async function sendFile(token, id, file, onProgress) {
    let start = 0;
    let failures = 0;
    while (start < file.size) {
      const fd = new FormData();
      fd.append('token', token);
      fd.append('arquivo', id);
      fd.append('inicio', start);
      fd.append('parte', file.slice(start, start + CHUNK), 'parte');
      try {
        start = (await call('parte', fd)).recebido;
        failures = 0;
        onProgress(start);
      } catch (err) {
        if (err instanceof ServerError || ++failures > 4) throw err;
        await new Promise(r => setTimeout(r, 1000 * failures));
      }
    }
  }

  function collect(items) {
    const meta = f => ({ nome: f.name, tamanho: f.size });
    const files = {};
    const data = {
      site: $('#hp').value,
      nome_artistico: $('#artistName').value.trim(),
      nome_completo: $('#fullName').value.trim(),
      email: $('#email').value.trim(),
      tipo: type(),
      titulo: releaseTitle.value.trim(),
      musicas: items.map((t, i) => {
        const f = files['musica' + i] = $('input[type=file]', t).files[0];
        return { nome: $('.t-name', t).value.trim(), feat: $('.t-feat', t).value.trim(), compositores: $('.t-comp', t).value.trim(), explicita: $('.t-explicit', t).checked, arquivo: meta(f) };
      })
    };
    if (!wantsNewCover()) {
      files.capa = coverInput.files[0];
      data.capa = { modo: 'tenho', arquivo: meta(files.capa) };
    } else {
      data.capa = { modo: 'criar', descricao: coverBrief.value.trim() };
      if (wantPhoto.checked) { files.foto = photoInput.files[0]; data.capa.foto = meta(files.foto); }
    }
    return { data, files };
  }

  function showProgress(done, total, label) {
    const pct = Math.min(100, Math.floor((done / total) * 100));
    $('i', progress).style.width = pct + '%';
    $('p', progress).textContent = label + ' ' + pct + '%';
  }

  async function upload(items, cfg) {
    if (sending) return;
    sending = true;
    submitBtn.disabled = true;
    errorEl.hidden = true;
    progress.hidden = false;
    try {
      const { data, files } = collect(items);
      const key = JSON.stringify([data, Object.values(files).map(f => f.lastModified)]);
      const total = Object.values(files).reduce((s, f) => s + f.size, 0);
      showProgress(0, total, 'Preparando…');
      if (!pending || pending.key !== key) pending = Object.assign({ key }, await call('iniciar', data));
      let before = 0;
      for (const [name, file] of Object.entries(files)) {
        await sendFile(pending.token, pending.arquivos[name], file, n => showProgress(before + n, total, 'Enviando ' + file.name + '…'));
        before += file.size;
      }
      showProgress(total, total, 'Conferindo…');
      const { codigo } = await call('concluir', { token: pending.token });
      pending = null;
      progress.hidden = true;
      showDone(items, cfg, codigo);
    } catch (err) {
      if (err instanceof ServerError) pending = null;
      progress.hidden = true;
      errorEl.textContent = err instanceof ServerError ? err.message
        : 'Não foi possível enviar. Confira a internet e clique em "Enviar arquivos" de novo: o envio continua de onde parou.';
      errorEl.hidden = false;
    } finally {
      sending = false;
      submitBtn.disabled = false;
    }
  }

  window.addEventListener('beforeunload', e => { if (sending) { e.preventDefault(); e.returnValue = ''; } });

  applyType();
})();
