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

  function resetStage() {
    clearTimeoutFn(stageTimer);
    stageGeneration += 1;
    lastStageKey = '';
    $('cloud-stage-result').hidden = true;
    $('cloud-stage-name').textContent = '';
    $('cloud-stage-number').textContent = '';
    if ($('cloud-stage-activity')) {
      $('cloud-stage-activity').textContent = '';
      $('cloud-stage-activity').hidden = true;
    }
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
      const { latest } = await api.request('stage_snapshot', {}, stageToken);
      if (generation !== stageGeneration) return;
      $('cloud-stage-error').textContent = '';
      $('cloud-stage-status').textContent = latest ? 'ผลสุ่มล่าสุด' : 'รอผลสุ่มจาก staff';
      const key = latest ? `${latest.type || ''}|${latest.id || ''}|${latest.created_at}|${latest.number}` : '';
      if (latest && key !== lastStageKey) {
        const numberLabel = $('cloud-stage-number-label');
        if (numberLabel) numberLabel.textContent = latest.type === 'activity' ? 'หมายเลขเข้างานที่ได้รับการเรียก' : 'หมายเลขของขวัญที่ได้รับการเรียก';
        $('cloud-stage-number').textContent = `#${latest.number}`;
        $('cloud-stage-name').textContent = latest.name;
        if ($('cloud-stage-activity')) {
          $('cloud-stage-activity').textContent = latest.type === 'activity' ? (latest.activity || '') : '';
          $('cloud-stage-activity').hidden = !latest.activity || latest.type !== 'activity';
        }
        const slip = $('cloud-stage-result');
        slip.hidden = false;
        slip.classList.remove('is-ejecting');
        void slip.offsetWidth;
        slip.classList.add('is-ejecting');
        $('stage-bg-idle').classList.remove('is-active');
        $('stage-bg-draw').classList.add('is-active');
      } else if (!latest) {
        $('cloud-stage-result').hidden = true;
      }
      lastStageKey = key;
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
      $('cloud-stage-status').textContent = 'เชื่อมต่อไม่ได้ กำลังลองใหม่';
      lastStageKey = '';
    } finally {
      if (inFlightGeneration === generation) inFlightGeneration = 0;
    }

    if (generation === stageGeneration) {
      stageTimer = setTimeoutFn(() => pollStage(generation), STAGE_POLL_MS);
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
        $('cloud-stage-login').hidden = true;
        $('cloud-stage-live').hidden = false;
        await pollStage(++stageGeneration);
      } catch (err) {
        stageError.textContent = err.message;
      } finally {
        button.disabled = false;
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
