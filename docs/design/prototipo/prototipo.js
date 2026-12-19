/* Protótipo — só demonstração de estados. Nada aqui é código de produção. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const live = $('#live');
  const say = (msg) => { live.textContent = ''; setTimeout(() => { live.textContent = msg; }, 50); };
  const CODE = '482915';
  const state = { online: true, pending: 0, backupFail: false, bkMode: 'ok', stale: false, devName: 'Android', wantTab: null };

  /* ---------- Navegação por hash ---------- */
  function show() {
    const id = (location.hash || '#cel-travado').slice(1);
    const target = document.getElementById(id);
    if (!target || !target.classList.contains('screen')) return;
    $$('.screen').forEach((s) => { s.hidden = s !== target; });
    $$('.proto-nav a').forEach((a) => {
      if (a.hash === '#' + id) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    if (id === 'cel-avisos') renderCelAvisos();
    if (id === 'pc-backup' && state.wantTab) { selectTab(state.wantTab); state.wantTab = null; }
    if (moved) $('#palco').focus({ preventScroll: true });
  }
  let moved = false;
  window.addEventListener('hashchange', () => { moved = true; show(); });

  /* ---------- Aviso curto ---------- */
  function toast(screen, msg, undo) {
    const zone = $('[data-toast]', screen);
    zone.innerHTML = '';
    const t = document.createElement('div');
    t.className = 'toast'; t.setAttribute('role', 'status');
    t.textContent = msg;
    if (undo) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'link'; b.textContent = 'Desfazer';
      b.addEventListener('click', () => { undo(); t.remove(); });
      t.appendChild(b);
    }
    zone.appendChild(t);
    setTimeout(() => t.remove(), undo ? 5000 : 3000);
  }

  /* ---------- Código de acesso (RN-04): 5 livres, depois 30 s dobrando até 15 min ---------- */
  const tries = { cel: 0, pc: 0 };
  const timers = {};
  function waitFor(fails) { return Math.min(30 * 2 ** (fails - 6), 900); }
  const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

  function codeSubmit(form) {
    const ctx = form.dataset.ctx;
    const input = $('input[inputmode="numeric"]', form);
    const msg = $('.field-msg', form);
    const btn = $('button[type="submit"]', form);
    if (btn.getAttribute('aria-disabled') === 'true') return;
    const v = input.value.replace(/\D/g, '');
    const err = (t) => { msg.textContent = t; msg.classList.add('is-err'); input.setAttribute('aria-invalid', 'true'); input.focus(); };
    if (v.length !== 6) return err('Faltam números: o código tem 6 números depois de RM-.');
    btn.textContent = 'Conferindo…';
    setTimeout(() => {
      btn.textContent = 'Abrir';
      if (v === CODE) {
        tries[ctx] = 0; input.value = ''; input.removeAttribute('aria-invalid');
        msg.classList.remove('is-err'); msg.textContent = 'Os 6 números depois de RM-';
        say('Aberto.');
        if (ctx === 'cel') location.hash = '#cel-atendimento';
        else { msg.textContent = 'Aberto. No sistema real, você volta à tela em que estava, com o que tinha digitado.'; }
        return;
      }
      tries[ctx] += 1;
      input.value = '';
      if (tries[ctx] <= 4) return err('O código não confere. Confira os números e tente de novo.');
      if (tries[ctx] === 5) return err('O código não confere. Se errar de novo, vai ter que esperar um pouco para tentar.');
      startWait(form, waitFor(tries[ctx]));
    }, 400);
  }

  function startWait(form, secs) {
    const ctx = form.dataset.ctx;
    const input = $('input[inputmode="numeric"]', form);
    const msg = $('.field-msg', form);
    const btn = $('button[type="submit"]', form);
    input.disabled = true; btn.setAttribute('aria-disabled', 'true');
    msg.classList.add('is-err');
    let left = secs;
    // A contagem muda a cada segundo só na tela; o leitor de tela ouve só o início e o fim.
    msg.setAttribute('aria-live', 'off');
    const paint = () => { msg.textContent = `Muitas tentativas erradas. Tente de novo em ${fmt(left)}.`; };
    paint();
    say(`Muitas tentativas erradas. Tente de novo em ${left < 60 ? left + ' segundos' : Math.round(left / 60) + ' minutos'}.`);
    clearInterval(timers[ctx]);
    timers[ctx] = setInterval(() => {
      left -= 1;
      if (left <= 0) {
        clearInterval(timers[ctx]);
        input.disabled = false; btn.removeAttribute('aria-disabled');
        msg.classList.remove('is-err'); msg.textContent = 'Pode tentar de novo.';
        msg.setAttribute('aria-live', 'polite'); say('Pode tentar de novo.');
        input.focus();
        return;
      }
      paint();
    }, 1000);
  }

  $$('.code-form').forEach((f) => f.addEventListener('submit', (e) => { e.preventDefault(); codeSubmit(f); }));
  $$('[data-show]').forEach((b) => b.addEventListener('click', () => {
    const i = document.getElementById(b.dataset.show);
    const on = i.type === 'password';
    i.type = on ? 'text' : 'password';
    b.setAttribute('aria-pressed', String(on));
    $('span', b).textContent = on ? 'Esconder' : 'Mostrar';
  }));

  /* ---------- Atendimento por exercício (RF-19, RN-12) ---------- */
  const boxes = $$('#ex-list input');
  function updateSelo(announceName, checked) {
    const done = boxes.filter((b) => b.checked).length;
    const total = boxes.length;
    const selo = $('#selo');
    const block = $('#blk');
    const wasDone = block.classList.contains('done');
    if (done === total) {
      selo.className = 'tag tag-success';
      selo.innerHTML = '<svg class="ic" aria-hidden="true"><use href="#i-check"/></svg>Treino realizado';
      block.classList.add('done');
    } else {
      selo.className = 'tag tag-outline num';
      selo.textContent = `${done}/${total} exercícios`;
      block.classList.remove('done');
    }
    if (announceName) {
      let m = `${announceName} ${checked ? 'feito' : 'desmarcado'}. ${done} de ${total} exercícios.`;
      if (done === total) { m += ' Treino A concluído.'; toast($('#cel-atendimento'), 'Treino A — Superiores concluído.'); }
      else if (wasDone) { m += ' Treino A voltou para em andamento.'; }
      say(m);
    }
  }
  boxes.forEach((b) => b.addEventListener('change', () => {
    const row = b.closest('.ex');
    row.classList.toggle('is-done', b.checked);
    $('.done-sr', row).hidden = !b.checked;
    if (!state.online) { $('.ex-pend', row).hidden = false; addPending(); }
    updateSelo(b.dataset.name, b.checked);
  }));
  $$('.done-sr').forEach((s) => { s.hidden = true; });

  $$('[data-pres]').forEach((b) => b.addEventListener('click', () => {
    $$('[data-pres]').forEach((o) => o.setAttribute('aria-pressed', String(o === b)));
    const absent = b.dataset.pres === 'falta';
    $('#absent-lock').hidden = !absent;
    boxes.forEach((x) => { x.disabled = absent; });
    if (!state.online) { $('#pres-pend').hidden = false; addPending(); }
    say(absent ? 'Falta registrada. Os exercícios ficam travados.' : 'Presença registrada.');
    if (absent) toast($('#cel-atendimento'), 'Falta registrada. O computador vai lembrar você de remarcar.');
  }));

  function addPending() { state.pending += 1; paintConn(); }
  function paintConn() {
    const c = $('#conn');
    c.classList.toggle('off', !state.online);
    $('#conn-ic use').setAttribute('href', state.online ? '#i-mon-ok' : '#i-mon-off');
    $('#conn-txt').textContent = state.online ? 'Conectado ao computador · agora'
      : `Sem o computador · última vez ${state.stale ? '26/11' : 'hoje às 07:58'}`;
    const badge = $('#bell-count');
    const unread = state.pending + (state.stale ? 1 : 0); // o aviso de 3 dias conta no sino (CA-17.4)
    badge.hidden = unread === 0;
    badge.textContent = unread;
    $('#bell-sr').textContent = unread ? `Avisos, ${unread} não lidos` : 'Avisos';
    $('#sheet-pending').textContent = state.pending
      ? `${state.pending} ${state.pending === 1 ? 'marcação aguardando' : 'marcações aguardando'} envio.`
      : 'Nenhuma marcação aguardando envio.';
  }
  $('#conn').addEventListener('click', () => {
    const s = $('#conn-sheet'); s.hidden = !s.hidden;
    $('#conn').setAttribute('aria-expanded', String(!s.hidden));
  });

  /* ---------- Avisos do celular ---------- */
  function renderCelAvisos() {
    const body = $('#cel-avisos-body');
    const stale = state.stale
      ? `<div class="notice notice-warning"><svg class="ic" aria-hidden="true"><use href="#i-alert"/></svg><div><strong>Este celular não sincroniza há 3 dias</strong>
        <p class="small">Abra o Rosa Maria no Wi-Fi do estúdio, com o computador ligado. As marcações vão sozinhas.</p></div></div>`
      : '';
    if (state.pending) {
      const n = state.pending;
      body.innerHTML = stale + `<div class="sheet"><p class="eyebrow"><svg class="ic" aria-hidden="true"><use href="#i-clock"/></svg>Aguardando envio</p>
        <p><strong class="num">Há ${n} ${n === 1 ? 'marcação neste celular que ainda não foi enviada' : 'marcações neste celular que ainda não foram enviadas'} ao computador.</strong></p>
        <p class="muted">Elas vão sozinhas quando o celular encontrar o computador.</p></div>`;
    } else if (state.stale) {
      body.innerHTML = stale + `<p class="muted">Nenhuma marcação aguardando envio neste celular.</p>`;
    } else {
      body.innerHTML = `<div class="sheet"><p class="ok-line"><svg class="ic" aria-hidden="true"><use href="#i-check"/></svg>Tudo enviado ao computador.</p>
        <p class="muted num">Última vez: hoje às 08:15.</p></div>
        <p class="proto-hint">Para ver o estado com pendências: na tela 2, toque em "Computador saiu do estúdio" e marque exercícios.</p>`;
    }
  }

  /* ---------- Avaliação ---------- */
  $('#aval-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = ['#av-peso', '#av-cint', '#av-quad'].map((s) => $(s));
    const msg = $('#av-msg');
    const filled = f.filter((i) => i.value.trim());
    f.forEach((i) => i.removeAttribute('aria-invalid'));
    if (!filled.length) { msg.textContent = 'Preencha pelo menos uma medida.'; f[0].setAttribute('aria-invalid', 'true'); f[0].focus(); return; }
    const bad = filled.find((i) => !/^\d+([.,]\d+)?$/.test(i.value.trim()));
    if (bad) { msg.textContent = 'Use só números, com vírgula se precisar. Ex.: 64,5'; bad.setAttribute('aria-invalid', 'true'); bad.focus(); return; }
    msg.textContent = '';
    if (!state.online) addPending();
    toast($('#cel-avaliacao'), state.online ? 'Avaliação enviada ao computador.' : 'Avaliação guardada neste celular. Ela vai para o computador na próxima conexão.');
    f.forEach((i) => { i.value = ''; });
  });

  /* ---------- Primeira configuração ---------- */
  const iniOk = $('#ini-ok'); const iniCont = $('#ini-cont');
  iniOk.addEventListener('change', () => {
    iniCont.setAttribute('aria-disabled', String(!iniOk.checked));
    $('#ini-why').hidden = iniOk.checked;
  });
  iniCont.addEventListener('click', () => {
    if (iniCont.getAttribute('aria-disabled') === 'true') { say('Marque a caixa acima para continuar.'); iniOk.focus(); return; }
    $('#ini-codigos').hidden = true; $('#ini-fim').hidden = false; $('#ini-h').textContent = 'Tudo pronto';
    $('#ini-fim .btn').focus();
  });

  /* ---------- Conflito ---------- */
  let noSwap = false;

  /* ---------- Remarcar: agenda de 7 dias ---------- */
  const week = [
    ['Sáb 28/11', [['08:00', 2], ['09:00', 4]]],
    ['Seg 30/11', [['07:30', 2], ['08:30', 1], ['18:00', 4]]],
    ['Ter 01/12', [['07:30', 4], ['08:30', 3]]],
    ['Qua 02/12', [['07:30', 3], ['18:00', 4]]],
    ['Qui 03/12', [['07:30', 4], ['08:30', 4]]],
    ['Sex 04/12', [['07:30', 4], ['08:30', 2]]],
  ];
  $('#week').innerHTML = week.map(([d, slots]) => `<section class="day" aria-label="${d}"><h4>${d}</h4><ul>${slots.map(([t, o]) => {
    const full = o >= 4;
    return `<li><button type="button" class="slot ${full ? 'full' : 'free'}" data-rm="${d.toLowerCase()}|${t}|${o}"
      aria-label="${t} ${full ? 'Lotado' : 'Vaga'}, ${o} de 4 ocupados, ${d}">
      <span class="t num">${t}</span><span class="s"><svg class="ic" aria-hidden="true"><use href="#i-${full ? 'x' : 'check'}"/></svg>${full ? 'Lotado' : 'Vaga'} <span class="num">${o}/4</span></span></button></li>`;
  }).join('')}</ul></section>`).join('');

  let pendingRm = null;
  function doRemarcar(day, time) {
    $('#rm-body').hidden = true; $('#rm-fim').hidden = false;
    $('#rm-fim-txt').textContent = `Ana Souza remarcada para ${day} às ${time}. O aviso saiu da central.`;
    $('#rm-fim .btn').focus();
  }

  /* ---------- Backup ---------- */
  function paintBackupAlert() {
    $$('[data-backup-alert]').forEach((b) => {
      b.hidden = !state.backupFail;
      b.innerHTML = state.backupFail
        ? '<svg class="ic" aria-hidden="true"><use href="#i-alert"/></svg><span>Alerta, estamos enfrentando problemas ao realizar o backup | Cód. de erro BKP-101</span><a class="link" href="#pc-backup">Ver detalhes</a>'
        : '';
    });
    $$('[data-backup-notif]').forEach((n) => { n.hidden = !state.backupFail; });
    $('#pc-unread').textContent = `${$$('#pc-avisos .notif.unread').filter((n) => !n.hidden).length} não lidos`;
  }
  $('#bk-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const m = $('#bk-mail'); const msg = $('#bk-mail-msg');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(m.value.trim())) {
      msg.textContent = 'Confira o e-mail: falta o @ ou o final (ex.: nome@gmail.com).';
      m.setAttribute('aria-invalid', 'true'); m.focus(); return;
    }
    msg.textContent = ''; m.removeAttribute('aria-invalid');
    toast($('#pc-backup'), 'Configurações do backup salvas.');
  });

  /* ---------- Diálogo de inatividade (WCAG 2.2.1) ---------- */
  let idleTimer;

  /* ---------- Copiar código (W02, CA-13.1): "Copiado ✓" por 2 s; leitor ouve "Código copiado." ---------- */
  async function copyCode(btn) {
    const label = $('span', btn);
    try {
      await navigator.clipboard.writeText(btn.dataset.copy);
    } catch {
      say('Não deu para copiar. Selecione o código e anote à mão.');
      return;
    }
    clearTimeout(btn._t);
    btn.classList.add('is-copied');
    $('use', btn).setAttribute('href', '#i-check');
    label.textContent = 'Copiado';
    say('Código copiado.');
    btn._t = setTimeout(() => {
      btn.classList.remove('is-copied');
      $('use', btn).setAttribute('href', '#i-copy');
      label.textContent = 'Copiar';
    }, 2000);
  }

  /* ---------- Abas das Configurações (setas ← →, Home, End) ---------- */
  const tabs = $$('#pc-backup [role="tab"]');
  function selectTab(id, focus) {
    tabs.forEach((t) => {
      const on = t.id === id;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
      if (on && focus) t.focus();
    });
  }
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => selectTab(t.id));
    t.addEventListener('keydown', (e) => {
      const k = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (k === undefined) return;
      e.preventDefault();
      selectTab(tabs[(k + tabs.length) % tabs.length].id, true);
    });
  });

  /* ---------- 3 dias sem enviar (CA-17.4) ---------- */
  function paintStale() {
    $$('[data-act="stale"]').forEach((b) => b.setAttribute('aria-pressed', String(state.stale)));
    $$('[data-stale-notif]').forEach((n) => { n.hidden = !state.stale; });
    $$('[data-dev-stale]').forEach((n) => { n.hidden = !state.stale; });
    $$('[data-dev-fresh]').forEach((n) => { n.hidden = state.stale; });
    paintConn();
    paintBackupAlert();
    if (!$('#cel-avisos').hidden) renderCelAvisos();
  }

  /* ---------- Trocar a senha do e-mail: só com o código de recuperação (Allan, 29/11/2026) ---------- */
  const REC = 'RM7KQ2X9MB4TJP8WHN';
  let recTries = 0;
  const normRec = (v) => v.toUpperCase().replace(/[^A-Z0-9]/g, '');
  function openPw() {
    recTries = 0;
    $('#pw-step1').hidden = false; $('#pw-step2').hidden = true;
    $('#pw-rec').value = ''; $('#pw-rec-msg').textContent = ''; $('#pw-rec').removeAttribute('aria-invalid');
    $('#pw-new').value = ''; $('#pw-new-msg').textContent = '';
    $('#dlg-pw').showModal(); $('#pw-rec').focus();
  }
  $('#pw-step1').addEventListener('submit', (e) => {
    e.preventDefault();
    const i = $('#pw-rec'); const m = $('#pw-rec-msg'); const v = normRec(i.value);
    const err = (t) => { m.textContent = t; i.setAttribute('aria-invalid', 'true'); i.focus(); };
    if (/[IO01]/.test(v.slice(2))) return err('Este código não tem as letras I e O nem os números 0 e 1. Confira com o papel do Allan.');
    if (v !== REC) {
      recTries += 1;
      return err(recTries > 5
        ? 'Muitas tentativas erradas. Tente de novo em 0:30.'
        : 'O código de recuperação não confere. Confira com o papel do Allan.');
    }
    i.removeAttribute('aria-invalid'); m.textContent = '';
    $('#pw-step1').hidden = true; $('#pw-step2').hidden = false; $('#pw-new').focus();
  });
  $('#pw-step2').addEventListener('submit', (e) => {
    e.preventDefault();
    const i = $('#pw-new'); const m = $('#pw-new-msg');
    const v = i.value.replace(/\s/g, ''); // a senha do Google vem em 4 grupos com espaços: o sistema tira sozinho
    if (!/^[a-zA-Z]{16}$/.test(v)) { m.textContent = 'A senha tem 16 letras (os espaços não contam). Confira e tente de novo.'; i.setAttribute('aria-invalid', 'true'); i.focus(); return; }
    $('#dlg-pw').close();
    toast($('#pc-backup'), 'Senha do e-mail trocada. Envie um backup de teste para conferir.');
    $('#bk-test').focus();
  });

  /* ---------- Renomear celular (CA-17.5) ---------- */
  function openRename() {
    const i = $('#rn-name'); i.value = state.devName; i.removeAttribute('aria-invalid'); $('#rn-msg').textContent = '';
    $('#dlg-rename').showModal(); i.focus(); i.select();
  }
  $('#rename-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const i = $('#rn-name'); const m = $('#rn-msg'); const v = i.value.trim().replace(/\s+/g, ' ');
    const err = (t) => { m.textContent = t; i.setAttribute('aria-invalid', 'true'); i.focus(); };
    if (!v) return err('Escreva um nome para o celular.');
    if (v.length > 30) return err('Use até 30 letras.');
    state.devName = v;
    $('#dev1-name').textContent = v;
    $('[data-act="rename"]').setAttribute('aria-label', `Renomear ${v}`);
    $$('[data-dev-name]').forEach((n) => { n.textContent = v; });
    $('#dlg-rename').close();
    toast($('#pc-backup'), 'Nome do celular salvo.');
    $('[data-act="rename"]').focus();
  });

  /* ---------- Celular: travar ---------- */
  let idleCelTimer;
  function lockPhone(msg) {
    clearInterval(idleCelTimer);
    if ($('#dlg-idle-cel').open) $('#dlg-idle-cel').close();
    $('#cel-lock-finger').hidden = false; $('#cel-lock-code').hidden = true;
    $('#cel-idle-note').hidden = msg !== 'idle';
    location.hash = '#cel-travado';
    say(msg === 'idle' ? 'O app travou por falta de uso.' : 'O app travou porque a tela do celular foi bloqueada.');
  }

  /* ---------- Ações ---------- */
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act], [data-rm], [data-close], [data-copy]');
    if (!el) return;
    if (el.dataset.copy) { copyCode(el); return; }
    if (el.hasAttribute('data-close')) { el.closest('dialog').close(); return; }
    if (el.dataset.rm) {
      const [day, time, occ] = el.dataset.rm.split('|');
      if (+occ >= 4) {
        pendingRm = [day, time];
        $('#dlg-full-txt').textContent = `${day[0].toUpperCase() + day.slice(1)} às ${time} já tem ${occ} alunos. Remarcar mesmo assim?`;
        $('#dlg-full').showModal();
      } else {
        el.textContent = 'Remarcando…';
        setTimeout(() => doRemarcar(day, time), 500);
      }
      return;
    }
    const act = el.dataset.act;
    const lockF = $('#cel-lock-finger'); const lockC = $('#cel-lock-code');
    switch (act) {
      case 'cel-finger-ok': say('Digital reconhecida.'); location.hash = '#cel-atendimento'; break;
      case 'cel-use-code': lockF.hidden = true; lockC.hidden = false; $('#cel-code').focus(); break;
      case 'cel-use-finger': lockC.hidden = true; lockF.hidden = false; $('[data-act="cel-finger-ok"]').focus(); break;
      case 'cel-forgot': $('#cel-forgot-msg').hidden = false; break;
      case 'cel-ip': lockF.hidden = true; lockC.hidden = false; $('#cel-ip-note').hidden = false; $('#cel-back-finger').hidden = true; break;
      case 'cel-lock-reset': $('#cel-idle-note').hidden = true; lockF.hidden = false; lockC.hidden = true; $('#cel-ip-note').hidden = true; $('#cel-back-finger').hidden = false; $('#cel-forgot-msg').hidden = true; break;
      case 'pc-forgot': $('#pc-forgot-msg').hidden = false; break;
      case 'pc-lock-reset': {
        tries.pc = 0; clearInterval(timers.pc);
        const f = $('#pc-travado .code-form'); $('#pc-code').disabled = false;
        $('button[type="submit"]', f).removeAttribute('aria-disabled');
        const m = $('#pc-code-msg'); m.setAttribute('aria-live', 'polite'); m.classList.remove('is-err'); m.textContent = 'Os 6 números depois de RM-';
        break;
      }
      case 'pc-idle': {
        const d = $('#dlg-idle'); let left = 60; $('#idle-left').textContent = fmt(left); d.showModal();
        clearInterval(idleTimer);
        idleTimer = setInterval(() => { left -= 1; $('#idle-left').textContent = fmt(left); if (left <= 0) { clearInterval(idleTimer); d.close(); } }, 1000);
        break;
      }
      case 'idle-continue': clearInterval(idleTimer); $('#dlg-idle').close(); say('Continuando. O sistema não vai travar agora.'); break;
      case 'cel-screen-off': lockPhone('screen'); break;
      case 'cel-idle': {
        const d = $('#dlg-idle-cel'); let left = 30; $('#idle-cel-left').textContent = fmt(left); d.showModal();
        clearInterval(idleCelTimer);
        idleCelTimer = setInterval(() => { left -= 1; $('#idle-cel-left').textContent = fmt(left); if (left <= 0) lockPhone('idle'); }, 1000);
        break;
      }
      case 'idle-cel-continue': clearInterval(idleCelTimer); $('#dlg-idle-cel').close(); say('Continuando. O app não vai travar agora.'); break;
      case 'stale': {
        state.stale = !state.stale;
        if (state.stale && state.online) { // 3 dias sem enviar = celular sem o computador
          state.online = false; const s = $('#sim-online'); s.setAttribute('aria-pressed', 'true'); s.textContent = 'Computador voltou';
        }
        paintStale();
        break;
      }
      case 'go-cel-tab': state.wantTab = 'tab-celular'; break;
      case 'pw-open': openPw(); break;
      case 'rename': openRename(); break;
      case 'dev-revoke': $('#dlg-revoke').showModal(); break;
      case 'toggle-online': {
        const wasOff = !state.online;
        state.online = !state.online;
        el.setAttribute('aria-pressed', String(!state.online));
        el.textContent = state.online ? 'Computador saiu do estúdio' : 'Computador voltou';
        if (state.online && wasOff && state.pending) {
          const n = state.pending; state.pending = 0;
          $$('.ex-pend').forEach((p) => { p.hidden = true; }); $('#pres-pend').hidden = true; $('#net-warn').hidden = true;
          toast($('#cel-atendimento'), `${n} ${n === 1 ? 'marcação enviada' : 'marcações enviadas'} ao computador.`);
        }
        if (state.online) { $('#net-warn').hidden = true; if (state.stale) { state.stale = false; paintStale(); } }
        paintConn();
        break;
      }
      case 'net-warn':
        if (state.online) { state.online = false; const s = $('#sim-online'); s.setAttribute('aria-pressed', 'true'); s.textContent = 'Computador voltou'; paintConn(); }
        $('#net-warn').hidden = false; break;
      case 'net-retry': el.lastChild.textContent = 'Procurando…'; setTimeout(() => { el.lastChild.textContent = 'Procurar de novo'; say('Ainda não achei o computador.'); }, 1200); break;
      case 'ini-zero': $('#ini-escolha').hidden = true; $('#ini-codigos').hidden = false; $('#ini-h').textContent = 'Seus códigos'; iniOk.focus(); break;
      case 'ini-restore': $('#ini-restore-note').hidden = false; break;
      case 'mark-read': {
        const li = el.closest('.notif'); li.classList.remove('unread'); $('#n-upd-new').remove(); el.remove(); paintBackupAlert(); break;
      }
      case 'cf-noswap': {
        noSwap = !noSwap; el.setAttribute('aria-pressed', String(noSwap));
        const sw = $('#cf-swap'); $('#cf-why').hidden = !noSwap;
        if (noSwap) sw.setAttribute('aria-disabled', 'true'); else sw.removeAttribute('aria-disabled');
        // Cenário RN-01 (exceção): vale a falta remarcada; a presença do celular fica como outra versão.
        $('#v1val').innerHTML = noSwap ? '<span class="tag tag-danger tag-lg"><svg class="ic" aria-hidden="true"><use href="#i-x"/></svg>Falta · remarcada</span>' : '<span class="tag tag-success tag-lg"><svg class="ic" aria-hidden="true"><use href="#i-check"/></svg>Presente</span>';
        $('#v2val').innerHTML = noSwap ? '<span class="tag tag-success tag-lg"><svg class="ic" aria-hidden="true"><use href="#i-check"/></svg>Presente</span>' : '<span class="tag tag-danger tag-lg"><svg class="ic" aria-hidden="true"><use href="#i-x"/></svg>Falta</span>';
        $('#v1where').textContent = noSwap ? 'Feita no computador' : 'Feita no celular (Galaxy da Rosa)';
        $('#v2where').textContent = noSwap ? 'Feita no celular (Galaxy da Rosa)' : 'Feita no computador';
        break;
      }
      case 'cf-keep': case 'cf-swap':
        if (el.getAttribute('aria-disabled') === 'true') { say($('#cf-why').textContent); return; }
        $('#cf-body').hidden = true; $('#cf-fim').hidden = false;
        $('#cf-fim-txt').textContent = act === 'cf-keep' ? 'Ficou como estava. O aviso saiu da central.' : 'Trocado pela outra versão. O aviso saiu da central.';
        $('#cf-fim .btn').focus();
        break;
      case 'full-ok': $('#dlg-full').close(); doRemarcar(...pendingRm); break;
      case 'rm-dismiss': $('#dlg-dismiss').showModal(); break;
      case 'dismiss-ok':
        $('#dlg-dismiss').close();
        toast($('#pc-remarcar'), 'Aviso dispensado.', () => say('Aviso de volta.'));
        break;
      case 'bk-mode':
        state.bkMode = el.dataset.mode;
        $$('[data-act="bk-mode"]').forEach((b) => b.setAttribute('aria-pressed', String(b === el)));
        break;
      case 'bk-test': {
        if (el.getAttribute('aria-busy') === 'true') return;
        const label = $('span', el); const res = $('#bk-result');
        el.setAttribute('aria-busy', 'true'); label.textContent = 'Enviando… pode levar até 1 minuto.';
        res.innerHTML = '';
        setTimeout(() => {
          el.removeAttribute('aria-busy'); label.textContent = 'Enviar backup de teste';
          if (state.bkMode === 'ok') {
            state.backupFail = false;
            $('#bk-last').innerHTML = '<svg class="ic" aria-hidden="true"><use href="#i-check"/></svg>Hoje, 27/11 às 10:42 (agora)';
            res.innerHTML = '<p class="result ok"><svg class="ic" aria-hidden="true"><use href="#i-check"/></svg><span>Backup de teste enviado às 10:42. Confira a caixa de entrada do e-mail.</span></p>';
          } else {
            state.backupFail = true;
            res.innerHTML = '<p class="result fail"><svg class="ic" aria-hidden="true"><use href="#i-alert"/></svg><span>Não deu para enviar o backup: o e-mail não aceitou a conexão. Confira a internet do computador e tente de novo. Se continuar, avise o Allan. <strong>Cód. de erro BKP-101</strong></span></p>';
          }
          paintBackupAlert();
        }, 1500);
        break;
      }
      default: break;
    }
  });

  paintConn();
  paintBackupAlert();
  show();
})();
