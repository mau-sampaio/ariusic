// Formulários de contato (páginas do Brasil): janela antes do WhatsApp e "Fale conosco" na página inicial.
(() => {
  const local = ['localhost', '127.0.0.1'].includes(location.hostname);
  const API = local
    ? `http://${location.hostname}/ariusic-envio/contato.php`
    : 'https://ariusic.agenciawule.com.br/contato.php';
  const policy = new URL('../../br/politica-de-privacidade/', document.currentScript.src).href;

  // text/plain evita a consulta prévia do navegador; keepalive termina o envio mesmo se a página fechar
  const send = async (canal, data) => {
    const res = await fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify({ canal, pagina: location.pathname, ...data }),
      keepalive: true
    });
    if (!res.ok) throw new Error((await res.json().catch(() => ({}))).erro || '');
  };
  const values = (form) => Object.fromEntries(new FormData(form));

  /* ---------- WhatsApp ---------- */
  const modal = document.createElement('dialog');
  modal.className = 'wa-modal';
  modal.setAttribute('aria-labelledby', 'waTitle');
  modal.innerHTML = `
    <button type="button" class="wa-close" aria-label="Fechar">&times;</button>
    <form class="ct-form">
      <h2 id="waTitle">Fale pelo WhatsApp</h2>
      <p class="ct-intro">Preencha e continue a conversa no WhatsApp.</p>
      <div class="field">
        <label for="waNome">Seu nome</label>
        <input type="text" id="waNome" name="nome" autocomplete="name" maxlength="100" required>
      </div>
      <div class="field">
        <label for="waFone">Seu WhatsApp (com DDD)</label>
        <input type="tel" id="waFone" name="whatsapp" autocomplete="tel" maxlength="25" placeholder="(11) 90000-0000" required>
      </div>
      <div class="field">
        <label for="waAssunto">O que você precisa?</label>
        <select id="waAssunto" name="assunto" required>
          <option value="">Escolha uma opção</option>
          <option>Distribuir minha música</option>
          <option>Marketing e divulgação</option>
          <option>Videoclipe</option>
          <option>Outro assunto</option>
        </select>
      </div>
      <input type="text" name="site" class="ct-trap" tabindex="-1" autocomplete="off" aria-hidden="true">
      <button type="submit" class="btn btn--primary ct-submit">Abrir o WhatsApp</button>
      <button type="button" class="ct-skip">Pular e abrir direto</button>
      <p class="ct-consent">Ao continuar, você concorda com a <a href="${policy}" target="_blank">Política de Privacidade</a>.</p>
    </form>`;
  document.body.appendChild(modal);

  const waForm = modal.querySelector('form');
  const fone = modal.querySelector('#waFone');
  let target = null; // endereço do botão que foi clicado

  const openWhats = (url) => {
    modal.close();
    const win = window.open(url, '_blank');
    if (win) win.opener = null;
    else location.href = url; // navegadores de dentro do Instagram/TikTok podem bloquear a nova aba
  };

  document.addEventListener('click', (e) => {
    const link = e.target.closest?.('a[href^="https://wa.me/"]');
    if (!link || typeof modal.showModal !== 'function' || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    target = new URL(link.href);
    modal.showModal();
  });
  modal.querySelector('.wa-close').addEventListener('click', () => modal.close());
  modal.addEventListener('click', (e) => { if (e.target === modal) modal.close(); }); // clique fora fecha
  modal.querySelector('.ct-skip').addEventListener('click', () => openWhats(target.href));

  fone.addEventListener('input', () => {
    const n = fone.value.replace(/\D/g, '').length;
    fone.setCustomValidity(n >= 10 && n <= 15 ? '' : 'Informe o número com o DDD.');
  });

  waForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const data = values(waForm);
    const url = new URL(target.href);
    const intro = url.searchParams.get('text') || 'Olá! Vim pelo site da Ariusic.';
    url.search = 'text=' + encodeURIComponent(`${intro}\n\nNome: ${data.nome}\nPreciso de: ${data.assunto}`);
    send('whats', data).catch(() => {}); // a conversa não pode depender do nosso servidor
    openWhats(url.href);
    waForm.reset();
  });

  /* ---------- Fale conosco (e-mail) ---------- */
  const form = document.getElementById('contatoForm');
  if (!form) return;
  const button = form.querySelector('button[type="submit"]');
  const error = form.querySelector('.ct-error');
  button.disabled = false;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    error.hidden = true;
    button.disabled = true;
    button.textContent = 'Enviando…';
    try {
      await send('email', values(form));
      form.hidden = true;
      document.getElementById('contatoDone').hidden = false;
      if (typeof window.gtag === 'function') window.gtag('event', 'generate_lead', { method: 'email' });
    } catch (err) {
      // TypeError = sem conexão; nos outros casos o servidor explica o motivo
      const reason = err instanceof TypeError ? '' : err.message;
      error.textContent = reason || 'Não foi possível enviar agora. Tente de novo ou fale com a gente pelo WhatsApp.';
      error.hidden = false;
      button.disabled = false;
      button.textContent = 'Enviar mensagem';
    }
  });
})();
