const STAGE_POLL_MS = 3000;

export function createStageController({
  $,
  api,
  locationObj = globalThis.location,
  windowObj = globalThis.window,
  documentObj = globalThis.document,
  FormDataClass = globalThis.FormData,
  setTimeoutFn = globalThis.setTimeout,
  clearTimeoutFn = globalThis.clearTimeout,
} = {}) {
  let stageTimer = 0;
  let lastStageKey = '';
  let stageGeneration = 0;
  let stageToken = '';
  let inFlightGeneration = 0;
  let currentStageMeta = { mode: 'idle', show_names: true };

  // Ambient & burst ember particle state
  let emberCtx = null;
  let embers = [];
  let emberAnimStarted = false;

  function makeEmber(w, h, burst = false) {
    const isGold = currentStageMeta.mode === 'bonus' || Math.random() < 0.35;
    return {
      x: w * 0.5 + (Math.random() - 0.5) * (burst ? 160 : 420),
      y: burst ? h * 0.68 : h * (0.35 + Math.random() * 0.65),
      vx: (Math.random() - 0.5) * (burst ? 7.5 : 0.7),
      vy: -(burst ? 4 + Math.random() * 6 : 0.6 + Math.random() * 1.4),
      r: burst ? 2.2 + Math.random() * 3.2 : 1.4 + Math.random() * 2.2,
      life: burst ? 48 + Math.random() * 36 : 100 + Math.random() * 160,
      color: isGold ? '229,169,48' : '56,189,248',
      burst,
    };
  }

  function tickEmbers() {
    const canvas = $('ember-canvas');
    if (canvas && emberCtx && stageToken && locationObj?.hash === '#stage') {
      const w = canvas.width;
      const h = canvas.height;
      emberCtx.clearRect(0, 0, w, h);
      for (let i = embers.length - 1; i >= 0; i--) {
        const p = embers[i];
        p.x += p.vx;
        p.y += p.vy;
        p.life -= 1;
        const alpha = Math.max(0, Math.min(1, p.life / (p.burst ? 50 : 90)));
        emberCtx.beginPath();
        emberCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        emberCtx.fillStyle = `rgba(${p.color}, ${alpha * 0.85})`;
        emberCtx.fill();
        if (p.life <= 0 || p.y < -20) {
          if (p.burst) {
            embers.splice(i, 1);
          } else {
            embers[i] = makeEmber(w, h, false);
            embers[i].y = h * 0.85 + Math.random() * 80;
          }
        }
      }
    }
    windowObj?.requestAnimationFrame?.(tickEmbers);
  }

  function initEmbers() {
    const canvas = $('ember-canvas');
    if (!canvas || typeof canvas.getContext !== 'function') return;
    const resize = () => {
      canvas.width = windowObj?.innerWidth || 1280;
      canvas.height = windowObj?.innerHeight || 720;
    };
    resize();
    if (!emberAnimStarted && windowObj?.requestAnimationFrame) {
      windowObj?.addEventListener?.('resize', resize);
      emberCtx = canvas.getContext('2d');
      for (let i = 0; i < 42; i++) {
        embers.push(makeEmber(canvas.width, canvas.height, false));
      }
      emberAnimStarted = true;
      windowObj.requestAnimationFrame(tickEmbers);
    }
  }

  function triggerFlashAndBurst(isBonus) {
    const flash = $('goblet-flash');
    if (flash) {
      flash.classList.toggle('is-bonus', isBonus);
      flash.classList.remove('animate');
      void flash.offsetWidth;
      flash.classList.add('animate');
    }
    const canvas = $('ember-canvas');
    if (canvas && emberCtx) {
      for (let i = 0; i < 56; i++) {
        embers.push(makeEmber(canvas.width, canvas.height, true));
      }
    }
  }

  function createEl(tag, className = '', text = '') {
    const el = documentObj.createElement(tag);
    if (className) el.className = className;
    if (text) el.textContent = text;
    return el;
  }

  function renderTrails(count, animate, isBonus) {
    const trailsSvg = $('stage-trails-svg');
    if (!trailsSvg || !documentObj?.createElementNS) return;
    trailsSvg.replaceChildren();
    if (count <= 0) return;

    const ns = 'http://www.w3.org/2000/svg';
    const targets =
      isBonus && count === 1
        ? [
            { d: 'M600 410 Q 600 220 600 90', color: '#E5A930', w: 4, op: '0.92' },
            { d: 'M600 410 Q 520 230 555 110', color: '#FFF4DA', w: 2, op: '0.7' },
            { d: 'M600 410 Q 680 230 645 110', color: '#FFF4DA', w: 2, op: '0.7' },
          ]
        : count === 1
        ? [{ d: 'M600 410 Q 600 260 600 110', color: '#E5A930', w: 3, op: '0.82' }]
        : count === 3
        ? [
            { d: 'M600 410 Q 430 265 260 155', color: '#38BDF8', w: 2.5, op: '0.82' },
            { d: 'M600 410 Q 600 210 600 100', color: '#E5A930', w: 3.5, op: '0.82' },
            { d: 'M600 410 Q 770 265 940 155', color: '#38BDF8', w: 2.5, op: '0.82' },
          ]
        : [
            { d: 'M600 410 Q 370 285 140 175', color: '#38BDF8', w: 2, op: '0.82' },
            { d: 'M600 410 Q 485 240 370 130', color: '#E5A930', w: 2.5, op: '0.82' },
            { d: 'M600 410 Q 600 205 600 95', color: '#E5A930', w: 3.5, op: '0.82' },
            { d: 'M600 410 Q 715 240 830 130', color: '#E5A930', w: 2.5, op: '0.82' },
            { d: 'M600 410 Q 830 285 1060 175', color: '#38BDF8', w: 2, op: '0.82' },
          ];

    for (const t of targets) {
      const path = documentObj.createElementNS(ns, 'path');
      path.setAttribute('class', `trail-path ${animate ? 'animate' : ''}`);
      path.setAttribute('d', t.d);
      path.setAttribute('stroke', t.color);
      path.setAttribute('stroke-width', String(t.w));
      path.setAttribute('stroke-dasharray', animate ? '600' : '6 6');
      path.setAttribute('opacity', t.op);
      trailsSvg.append(path);
    }
  }

  function renderArena(payload, animate) {
    const container = $('stage-slips-container');
    if (!container || !documentObj?.createElement) return;

    const stageMeta = payload.stage || {
      mode: payload.latest ? 'draw' : 'idle',
      show_names: true,
    };
    const mode = stageMeta.mode || (payload.latest ? 'draw' : 'idle');
    const showNames = stageMeta.show_names !== false;
    const isBonus = mode === 'bonus';
    const items = Array.isArray(payload.batch) && payload.batch.length
      ? payload.batch
      : payload.latest
      ? [payload.latest]
      : [];

    currentStageMeta = { mode, show_names: showNames };

    $('stage-bg-idle')?.classList.toggle('is-active', mode === 'idle');
    $('stage-bg-draw')?.classList.toggle('is-active', mode === 'draw');
    $('stage-bg-bonus')?.classList.toggle('is-active', mode === 'bonus');
    if ($('stage-bonus-banner')) $('stage-bonus-banner').hidden = !isBonus;
    if ($('stage-round-dot')) {
      $('stage-round-dot').className = isBonus ? 'w-2 h-2 rounded-full bg-accent-gold' : 'w-2 h-2 rounded-full bg-primary';
    }
    $('stage-round-pill')?.classList.toggle('border-accent-gold', isBonus);
    if ($('stage-progress-bar')) {
      $('stage-progress-bar').className = isBonus
        ? 'h-full rounded-full bg-accent-gold transition-all duration-500'
        : 'h-full rounded-full bg-primary transition-all duration-500';
    }
    if ($('stage-fire-icon-wrap')) {
      $('stage-fire-icon-wrap').className = isBonus
        ? 'flex items-center justify-center w-8 h-8 rounded-full bg-accent-gold/25 text-accent-gold'
        : 'flex items-center justify-center w-8 h-8 rounded-full bg-primary/20 text-primary';
    }

    if ($('stage-name-toggle-icon')) {
      $('stage-name-toggle-icon').textContent = showNames ? 'visibility' : 'visibility_off';
      $('stage-name-toggle-icon').className = showNames
        ? 'material-symbols-outlined text-title-md text-success'
        : 'material-symbols-outlined text-title-md text-accent-gold';
    }
    if ($('stage-name-toggle-label')) {
      $('stage-name-toggle-label').textContent = showNames ? 'เปิดแสดงชื่ออยู่' : 'ซ่อนชื่ออยู่';
    }

    if (payload.stats) {
      const { attendees_total = 0, gift_waiting = 0, gift_drawn = 0, gift_total = 0 } = payload.stats;
      if ($('stage-live-count')) {
        $('stage-live-count').textContent = `เข้างาน ${attendees_total} คน · รอสุ่มของขวัญ ${gift_waiting} คน`;
      }
      if ($('stage-progress-text')) {
        $('stage-progress-text').textContent = `${gift_drawn} / ${gift_total}`;
      }
      if ($('stage-progress-bar')) {
        const pct = gift_total > 0 ? Math.round((gift_drawn / gift_total) * 100) : 0;
        $('stage-progress-bar').style.width = `${pct}%`;
      }
    }

    if ($('stage-round-text')) {
      const typeLabel = stageMeta.type === 'activity'
        ? (stageMeta.activity || 'กิจกรรม')
        : 'แลกของขวัญ';
      $('stage-round-text').textContent = mode === 'idle' ? 'พักรอสุ่ม' : typeLabel;
    }

    const recentWrap = $('stage-recent-chips');
    if (recentWrap) {
      recentWrap.replaceChildren();
      const recent = Array.isArray(payload.recent) ? [...payload.recent].reverse() : [];
      if (!recent.length) {
        recentWrap.append(createEl('span', 'font-label text-label-sm text-dark-on-surface-muted', '—'));
      } else {
        recent.forEach((item, idx) => {
          if (idx > 0) recentWrap.append(createEl('span', 'text-dark-on-surface-muted font-label text-label-sm', '→'));
          const prefix = item.type === 'activity' ? `${item.activity || 'กิจกรรม'} ` : '';
          recentWrap.append(
            createEl(
              'span',
              'font-label text-label-sm px-sm py-xs rounded-sm tabular-nums bg-warning-container border border-accent-gold text-light-on-surface',
              `${prefix}#${item.number}`
            )
          );
        });
      }
    }

    const idlePrompt = $('stage-idle-prompt');
    if (mode === 'idle' || !items.length) {
      if (idlePrompt) idlePrompt.hidden = false;
      if ($('stage-idle-prompt-text')) {
        $('stage-idle-prompt-text').textContent = 'พร้อมสุ่ม · รอ staff กดสุ่มจากแผงควบคุม';
      }
      container.replaceChildren();
      renderTrails(0, false, false);
      return;
    }

    if (idlePrompt) idlePrompt.hidden = true;
    if (animate) triggerFlashAndBurst(isBonus);

    const n = items.length;
    renderTrails(Math.min(n, 5), animate, isBonus);
    container.replaceChildren();

    if (isBonus && n === 1) {
      const item = items[0];
      const article = createEl(
        'article',
        `bonus-envelope ${animate ? 'is-ejecting' : ''} relative w-full max-w-[420px] bg-gold-container border-2 border-accent-gold rounded-xl overflow-hidden shadow-2xl ring-4 ring-accent-gold/40`
      );
      const header = createEl('div', 'bg-accent-gold px-lg py-sm flex items-center justify-between gap-md');
      const left = createEl('div', 'flex items-center gap-sm text-on-accent-gold');
      const icon = createEl('span', 'material-symbols-outlined text-title-md', 'mail');
      icon.style.fontVariationSettings = "'FILL' 1";
      const headerLabel = item.type === 'activity'
        ? (item.activity || 'รอบพิเศษ')
        : 'รอบพิเศษ · แลกของขวัญ';
      left.append(icon, createEl('span', 'font-label text-label-lg', headerLabel));
      header.append(left);
      if (item.group) {
        header.append(createEl('span', 'font-label text-label-md px-md py-xs rounded-full bg-on-accent-gold text-accent-gold', item.group));
      }

      const body = createEl('div', 'px-xl py-xl flex flex-col items-center text-center gap-sm bg-warning-container');
      body.append(createEl('p', 'font-stage text-stage-hero text-light-on-surface tabular-nums', `#${item.number}`));
      if (showNames) {
        body.append(createEl('h2', 'name-reveal-anim font-headline text-headline-lg text-light-on-surface text-balance', item.name));
      } else {
        const lockPill = createEl('div', 'inline-flex items-center gap-xs px-lg py-sm rounded-full bg-dark-surface/10 border border-accent-gold/60 text-on-warning-container font-label text-label-md');
        lockPill.append(createEl('span', 'material-symbols-outlined text-title-md', 'lock'));
        lockPill.append(createEl('span', '', 'ซ่อนชื่อ · รอผู้ควบคุมเปิด'));
        body.append(lockPill);
      }
      if (item.prize) {
        const prizePill = createEl('div', 'mt-xs inline-flex items-center gap-xs px-md py-xs rounded-full bg-gold-container border border-accent-gold text-on-gold-container');
        prizePill.append(createEl('span', 'font-label text-label-md', `รางวัล: ${item.prize}`));
        body.append(prizePill);
      }
      article.append(header, body);
      container.append(article);
      return;
    }

    const gridCls =
      n === 1
        ? 'flex justify-center w-full'
        : n === 3
        ? 'grid grid-cols-1 md:grid-cols-3 gap-xl max-w-[1060px] w-full items-start'
        : n <= 5
        ? 'grid grid-cols-2 lg:grid-cols-5 gap-md lg:gap-lg max-w-[1320px] w-full items-start'
        : 'grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-md max-w-[1320px] w-full items-start';

    const grid = createEl('div', gridCls);
    items.forEach((item, idx) => {
      const orderNo = item.order || idx + 1;
      const mid = (Math.min(n, 5) - 1) / 2;
      const dist = n <= 5 ? idx - mid : 0;
      const isCenter = n === 1 || (n <= 5 && Math.abs(dist) < 0.1);
      const rotDeg = n === 1 || n > 5 ? 0 : dist * (n >= 5 ? 1.8 : 2.2);
      const mtClass =
        n === 1 || n > 5
          ? ''
          : n === 3
          ? (isCenter ? '' : 'md:mt-xl')
          : Math.abs(dist) === 2
          ? 'lg:mt-2xl'
          : Math.abs(dist) === 1
          ? 'lg:mt-lg'
          : '';
      const ejectX = `${Math.round(-dist * 110)}px`;
      const delayMs = `${Math.min(idx, 8) * 120}ms`;
      const finalScale = isCenter && n > 1 ? 1.05 : 1;

      const numClass =
        n === 1
          ? 'font-stage text-stage-hero text-light-on-surface tabular-nums'
          : n <= 3
          ? 'font-stage text-stage-number text-light-on-surface tabular-nums'
          : 'font-display text-display-lg text-light-on-surface tabular-nums';
      const padClass = n === 1 ? 'px-2xl py-xl w-full max-w-[440px]' : n <= 3 ? 'px-xl py-xl' : 'px-lg py-lg';
      const borderClass = isBonus || isCenter ? 'border-accent-gold ring-4 ring-accent-gold/35 z-10' : 'border-accent-gold/85';

      const card = createEl(
        'article',
        `parchment-slip ${animate ? 'is-ejecting' : ''} ${mtClass} ${padClass} border-2 ${borderClass} rounded-xl flex flex-col items-center text-center gap-sm`
      );
      card.style.setProperty('--final-rot', `${rotDeg}deg`);
      card.style.setProperty('--final-scale', String(finalScale));
      card.style.setProperty('--eject-x', ejectX);
      card.style.setProperty('--eject-rot-start', `${-rotDeg * 2}deg`);
      card.style.setProperty('--eject-delay', delayMs);

      const ribbon = createEl('div', 'w-full flex items-center justify-between gap-xs');
      ribbon.append(createEl('span', 'inline-flex items-center gap-xs px-sm py-xs rounded-full bg-dark-surface text-dark-on-surface font-label text-label-sm tabular-nums', `ลำดับที่ ${orderNo}`));
      const typeText = item.type === 'activity' ? (item.activity || 'กิจกรรม') : 'แลกของขวัญ';
      ribbon.append(createEl('span', 'font-label text-label-sm text-on-gold-container truncate max-w-[140px]', typeText));
      card.append(ribbon);

      card.append(createEl('p', numClass, `#${item.number}`));

      if (showNames) {
        const nameWrap = createEl('div', 'name-reveal-anim flex flex-col items-center gap-xs w-full');
        const nameSize = n === 1 ? 'text-headline-lg' : n <= 3 ? 'text-headline-md' : 'text-title-md';
        nameWrap.append(createEl('h2', `font-headline ${nameSize} text-light-on-surface text-balance leading-snug`, item.name));
        if (item.group) {
          nameWrap.append(createEl('span', 'px-sm py-xs rounded-full bg-gold-container text-on-gold-container font-label text-label-sm', item.group));
        }
        if (item.prize) {
          nameWrap.append(createEl('span', 'px-sm py-xs rounded-full bg-warning-container border border-accent-gold text-on-warning-container font-label text-label-sm', `รางวัล: ${item.prize}`));
        }
        card.append(nameWrap);
      } else {
        const hiddenWrap = createEl('div', 'w-full flex flex-col items-center gap-xs pt-xs');
        const hiddenPill = createEl('div', 'w-full inline-flex items-center justify-center gap-xs px-md py-sm rounded-lg bg-dark-surface/10 border border-dashed border-accent-gold/70 text-on-warning-container font-label text-label-sm');
        hiddenPill.append(createEl('span', 'material-symbols-outlined text-label-lg', 'visibility_off'));
        hiddenPill.append(createEl('span', '', 'ซ่อนชื่อ (รอผู้ควบคุมเปิด)'));
        hiddenWrap.append(hiddenPill);
        card.append(hiddenWrap);
      }

      grid.append(card);
    });
    container.append(grid);
  }

  function resetStage() {
    clearTimeoutFn(stageTimer);
    stageGeneration += 1;
    lastStageKey = '';
    currentStageMeta = { mode: 'idle', show_names: true };
    $('view-stage')?.classList.remove('is-stage-authenticated');
    $('cloud-stage-result').hidden = true;
    $('cloud-stage-name').textContent = '';
    $('cloud-stage-number').textContent = '';
    if ($('cloud-stage-activity')) {
      $('cloud-stage-activity').textContent = '';
      $('cloud-stage-activity').hidden = true;
    }
    $('stage-slips-container')?.replaceChildren?.();
    $('stage-trails-svg')?.replaceChildren?.();
    if ($('stage-bonus-banner')) $('stage-bonus-banner').hidden = true;
    $('cloud-stage-live').hidden = true;
    $('cloud-stage-login').hidden = false;
    for (const id of ['stage-bg-idle', 'stage-bg-draw', 'stage-bg-bonus']) {
      $(id).classList.toggle('is-active', id === 'stage-bg-idle');
    }
  }

  async function pollStage(generation) {
    if (generation !== stageGeneration || !stageToken) return;
    if (documentObj?.visibilityState === 'hidden') {
      stageTimer = setTimeoutFn(() => pollStage(generation), STAGE_POLL_MS);
      return;
    }
    if (inFlightGeneration === generation) return;
    inFlightGeneration = generation;
    try {
      const payload = await api.request('stage_snapshot', {}, stageToken);
      if (generation !== stageGeneration) return;

      const { latest, stage, batch } = payload;
      const mode = stage?.mode || (latest ? 'draw' : 'idle');
      const showNames = stage?.show_names !== false;
      const displayToken = stage?.display_token ?? '';
      const activeBatch = Array.isArray(batch) && batch.length ? batch : latest ? [latest] : [];
      const primary = activeBatch[0] || latest;

      $('cloud-stage-error').textContent = '';
      $('cloud-stage-status').textContent =
        mode === 'idle' || !primary
          ? 'รอผลสุ่มจาก staff'
          : mode === 'bonus'
          ? 'รอบพิเศษ · เปลวไฟทอง'
          : 'ผลสุ่มล่าสุด';

      const animKey = primary
        ? `${mode}|${displayToken}|${primary.type || ''}|${primary.id || ''}|${primary.created_at || ''}|${primary.number}|${activeBatch.length}`
        : `${mode}|idle`;
      const fullKey = `${animKey}|${showNames}`;

      if (primary && mode !== 'idle') {
        const numberLabel = $('cloud-stage-number-label');
        if (numberLabel) {
          numberLabel.textContent = primary.type === 'activity' ? 'หมายเลขเข้างานที่ได้รับการเรียก' : 'หมายเลขของขวัญที่ได้รับการเรียก';
        }
        $('cloud-stage-number').textContent = `#${primary.number}`;
        $('cloud-stage-name').textContent = showNames ? primary.name : 'ซ่อนชื่อ';
        if ($('cloud-stage-activity')) {
          $('cloud-stage-activity').textContent = primary.type === 'activity' ? (primary.activity || '') : '';
          $('cloud-stage-activity').hidden = !primary.activity || primary.type !== 'activity';
        }
        const slip = $('cloud-stage-result');
        slip.hidden = false;
        const shouldAnimate = animKey !== lastStageKey.split('|').slice(0, -1).join('|');
        if (shouldAnimate) {
          slip.classList.remove('is-ejecting');
          void slip.offsetWidth;
          slip.classList.add('is-ejecting');
        }
        renderArena(payload, shouldAnimate);
      } else {
        $('cloud-stage-result').hidden = true;
        renderArena({ ...payload, stage: { ...(stage || {}), mode: 'idle', show_names: showNames } }, false);
      }

      if (mode !== 'idle' && primary) {
        $('stage-bg-idle').classList.remove('is-active');
        $('stage-bg-draw').classList.toggle('is-active', mode === 'draw');
        $('stage-bg-bonus').classList.toggle('is-active', mode === 'bonus');
      }
      lastStageKey = fullKey;
    } catch (err) {
      if (generation !== stageGeneration) return;
      if (err?.code === 'not_authorized') {
        stageToken = '';
        resetStage();
        $('cloud-stage-error').textContent = 'หมดเวลาเข้าสู่ระบบ กรุณาเข้าสู่ระบบอีกครั้ง';
        return;
      }
      // Stop displaying potentially stale results on a failed authorization or connection.
      $('cloud-stage-result').hidden = true;
      $('stage-slips-container')?.replaceChildren?.();
      $('cloud-stage-status').textContent = 'เชื่อมต่อไม่ได้ กำลังลองใหม่';
      lastStageKey = '';
    } finally {
      if (inFlightGeneration === generation) inFlightGeneration = 0;
    }

    if (generation === stageGeneration) {
      stageTimer = setTimeoutFn(() => pollStage(generation), STAGE_POLL_MS);
    }
  }

  async function updateServerStageState(patch) {
    if (!stageToken) return;
    try {
      await api.request('set_stage_state', patch, stageToken);
      clearTimeoutFn(stageTimer);
      await pollStage(++stageGeneration);
    } catch (err) {
      if (err?.code === 'not_authorized') {
        stageToken = '';
        resetStage();
        $('cloud-stage-error').textContent = 'หมดเวลาเข้าสู่ระบบ กรุณาเข้าสู่ระบบอีกครั้ง';
      } else {
        $('cloud-stage-error').textContent = err?.message || 'อัปเดตสถานะเวทีไม่ได้';
      }
    }
  }

  function init() {
    $('view-stage').classList.add('cloud-stage-enabled');
    const stageForm = $('cloud-stage-login-form');
    const stageError = $('cloud-stage-error');

    stageForm.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const button = stageForm.querySelector('button');
      button.disabled = true;
      stageError.textContent = '';
      try {
        const result = await api.request('login', {
          password: new FormDataClass(stageForm).get('password'),
        });
        stageToken = result.token;
        stageForm.reset();
        $('view-stage').classList.add('is-stage-authenticated');
        $('cloud-stage-login').hidden = true;
        $('cloud-stage-live').hidden = false;
        initEmbers();
        await pollStage(++stageGeneration);
      } catch (err) {
        stageError.textContent = err.message;
      } finally {
        button.disabled = false;
      }
    });

    if ($('stage-refresh-btn')) {
      $('stage-refresh-btn').addEventListener('click', () => {
        if (!stageToken) return;
        const icon = $('stage-refresh-icon');
        if (icon) {
          icon.classList.remove('spin-once');
          void icon.offsetWidth;
          icon.classList.add('spin-once');
        }
        clearTimeoutFn(stageTimer);
        pollStage(++stageGeneration);
      });
    }

    if ($('stage-name-toggle-btn')) {
      $('stage-name-toggle-btn').addEventListener('click', () => {
        updateServerStageState({ show_names: !currentStageMeta.show_names });
      });
    }

    if ($('stage-qr-btn') && $('qr-modal')) {
      $('stage-qr-btn').addEventListener('click', () => { $('qr-modal').hidden = false; });
      $('qr-modal-close')?.addEventListener('click', () => { $('qr-modal').hidden = true; });
      $('qr-modal').addEventListener('click', (ev) => {
        if (ev.target === $('qr-modal')) $('qr-modal').hidden = true;
      });
    }

    documentObj?.addEventListener?.('keydown', (ev) => {
      if (!stageToken || locationObj?.hash !== '#stage') return;
      if (ev.target?.matches?.('input, textarea, select')) return;
      const key = String(ev.key || '').toLowerCase();
      if (key === 'v') {
        updateServerStageState({ show_names: !currentStageMeta.show_names });
      } else if (key === 'i') {
        updateServerStageState({ mode: 'idle' });
      } else if (key === 'h') {
        documentObj?.body?.classList?.toggle('hud-hidden');
      }
    });

    windowObj?.addEventListener?.('hashchange', () => {
      if (locationObj.hash !== '#stage' && !$('cloud-stage-live').hidden) {
        const token = stageToken;
        resetStage();
        stageToken = '';
        // Revoke the projector session without affecting a console session.
        api.revokeSession(token);
      }
    });

    documentObj?.addEventListener?.('visibilitychange', () => {
      if (documentObj.visibilityState === 'visible' && stageToken && locationObj.hash === '#stage') {
        clearTimeoutFn(stageTimer);
        pollStage(++stageGeneration);
      }
    });
  }

  return { init, pollStage, resetStage };
}
