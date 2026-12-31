import { loadExport } from './export.js';

const GIFT_STATUS_LABELS = {
  pending: 'รอลงทะเบียน',
  available: 'พร้อมแจก',
  assigned: 'จองแล้ว',
  delivered: 'ส่งมอบแล้ว',
};

const POLL_INTERVAL_MS = 8000;

export function createStaffController({
  $,
  api,
  documentObj = globalThis.document,
  windowObj = globalThis.window,
  locationObj = globalThis.location,
  FormDataClass = globalThis.FormData,
  setTimeoutFn = globalThis.setTimeout,
  clearTimeoutFn = globalThis.clearTimeout,
  setIntervalFn = globalThis.setInterval,
  clearIntervalFn = globalThis.clearInterval,
  navigateTo = () => {},
  onLogin = async () => {},
  onReset = () => {},
} = {}) {
  let staffToken = '';
  let pollTimer = 0;
  let badgeTimer = 0;
  let pollGeneration = 0;
  let lastSyncedAt = 0;
  let lastAttendeeCount = null;
  let activeRefreshId = 0;
  let inFlightRefreshCount = 0;

  function setStatusMessage(value) {
    $('cloud-console-message').textContent = value;
  }

  function updateSyncBadge() {
    const badge = $('demo-sync-badge');
    const textEl = $('console-sync-text');
    const refreshBtn = $('console-refresh-btn');
    if (!badge || !textEl || !refreshBtn) return;

    const loggedIn = Boolean(staffToken);
    badge.hidden = !loggedIn;
    refreshBtn.hidden = !loggedIn;
    if (!loggedIn) return;

    if (documentObj?.visibilityState === 'hidden') {
      textEl.textContent = 'พักการซิงก์ชั่วคราว (แท็บถูกซ่อน)';
      return;
    }
    if (!lastSyncedAt) {
      textEl.textContent = 'กำลังเชื่อมต่อระบบซิงก์...';
      return;
    }
    const sec = Math.max(0, Math.floor((Date.now() - lastSyncedAt) / 1000));
    textEl.textContent =
      sec < 2
        ? 'ซิงก์อัตโนมัติทุก 8 วิ · อัปเดตเมื่อสักครู่'
        : `ซิงก์อัตโนมัติทุก 8 วิ · อัปเดตเมื่อ ${sec} วิที่แล้ว`;
  }

  function stopPolling() {
    clearTimeoutFn(pollTimer);
    clearIntervalFn(badgeTimer);
    pollTimer = 0;
    badgeTimer = 0;
    pollGeneration += 1;
  }

  function clearWorkspaceDom() {
    $('cloud-attendee-count').textContent = '';
    $('cloud-attendees').replaceChildren();
    $('cloud-summary').textContent = '';
    $('cloud-gifts').replaceChildren();
    $('cloud-queue').replaceChildren();
  }

  function resetSession(message = 'หมดเวลาเข้าสู่ระบบ กรุณาเข้าสู่ระบบอีกครั้ง') {
    staffToken = '';
    activeRefreshId += 1;
    lastSyncedAt = 0;
    lastAttendeeCount = null;
    stopPolling();
    clearWorkspaceDom();
    $('cloud-workspace').hidden = true;
    $('cloud-login-panel').hidden = false;
    try { onReset(); } catch (_) { /* Auxiliary views must not interrupt logout. */ }
    updateSyncBadge();
    setStatusMessage(message);
  }

  function handleActionError(err) {
    if (err?.code === 'not_authorized') {
      resetSession('หมดเวลาเข้าสู่ระบบ กรุณาเข้าสู่ระบบอีกครั้ง');
      return true;
    }
    setStatusMessage(err?.message || 'ทำรายการไม่ได้ กรุณาติดต่อ staff');
    return false;
  }

  function renderSnapshot(data, { fromAutoPoll = false } = {}) {
    const attendeesEl = $('cloud-attendees');
    attendeesEl.replaceChildren();
    $('cloud-attendee-count').textContent = `ทั้งหมด ${data.attendees.length} คน · รวมผู้ที่ไม่แลกของขวัญ`;

    for (const person of data.attendees) {
      const row = documentObj.createElement('p');
      row.className = 'font-body text-body-md';
      row.textContent = `${person.full_name} (${person.name}) · ${person.group}${person.reference ? ` · ${person.reference}` : ''} · ${person.gift_number ? `แลกของ #${person.gift_number}` : 'ไม่ได้ลงทะเบียนแลกของ'}`;
      attendeesEl.append(row);
    }
    if (!data.attendees.length) {
      attendeesEl.textContent = 'ยังไม่มีผู้ลงทะเบียนเข้างาน';
    }

    if (fromAutoPoll && lastAttendeeCount !== null && data.attendees.length > lastAttendeeCount) {
      const diff = data.attendees.length - lastAttendeeCount;
      setStatusMessage(`มีผู้ลงทะเบียนเข้างานใหม่เพิ่ม ${diff} คน`);
    }
    lastAttendeeCount = data.attendees.length;

    $('cloud-summary').textContent = `รอสุ่ม ${data.people.filter((p) => p.status === 'waiting').length} คน · ของพร้อมแจก ${data.gifts.filter((g) => g.status === 'available').length} ชิ้น · รอลงทะเบียน ${data.gifts.filter((g) => g.status === 'pending').length} ชิ้น`;

    const giftsEl = $('cloud-gifts');
    giftsEl.replaceChildren();
    for (const item of data.gifts) {
      const row = documentObj.createElement('p');
      row.className = 'font-body text-body-md';
      row.textContent = `#${item.number} · ${GIFT_STATUS_LABELS[item.status] || item.status}`;
      giftsEl.append(row);
    }

    const queueEl = $('cloud-queue');
    queueEl.replaceChildren();
    for (const item of data.assignments) {
      const row = documentObj.createElement('div');
      row.className = 'border-t border-light-outline-subtle pt-md';
      const text = documentObj.createElement('p');
      text.className = 'font-body text-body-md';
      text.textContent = `#${item.number} ${item.name} · หยิบของ #${item.gift} · ${item.status === 'delivered' ? 'ส่งมอบแล้ว' : 'รอส่งมอบ'}`;
      row.append(text);

      if (item.status !== 'delivered') {
        const button = documentObj.createElement('button');
        button.type = 'button';
        button.className = 'mt-sm px-md py-sm rounded bg-success text-on-success font-label text-label-md';
        button.textContent = 'ยืนยันส่งมอบ';
        button.onclick = async () => {
          button.disabled = true;
          try {
            await api.request('deliver', { assignment_id: item.id }, staffToken);
            await refresh();
            setStatusMessage('ยืนยันส่งมอบแล้ว');
          } catch (err) {
            handleActionError(err);
          } finally {
            button.disabled = false;
          }
        };
        row.append(button);
      }
      queueEl.append(row);
    }
    if (!data.assignments.length) {
      queueEl.textContent = 'ยังไม่มีคิวส่งมอบ';
    }
  }

  async function refresh({ fromAutoPoll = false } = {}) {
    if (!staffToken) return;
    if (fromAutoPoll && inFlightRefreshCount > 0) return;
    const refreshId = ++activeRefreshId;
    inFlightRefreshCount += 1;
    try {
      const data = await api.request('snapshot', {}, staffToken);
      if (!staffToken || refreshId !== activeRefreshId) return;
      lastSyncedAt = Date.now();
      renderSnapshot(data, { fromAutoPoll });
      updateSyncBadge();
    } catch (err) {
      if (refreshId !== activeRefreshId) return;
      if (err?.code === 'not_authorized') {
        resetSession('หมดเวลาเข้าสู่ระบบ กรุณาเข้าสู่ระบบอีกครั้ง');
        throw err;
      }
      if (fromAutoPoll) {
        setStatusMessage('ซิงก์อัตโนมัติไม่สำเร็จ กำลังลองใหม่...');
      } else {
        throw err;
      }
    } finally {
      inFlightRefreshCount = Math.max(0, inFlightRefreshCount - 1);
    }
  }

  function isConsoleActive() {
    const hash = (locationObj?.hash || '#console').toLowerCase();
    return hash === '#console' || hash === '' || hash === '#';
  }

  function schedulePoll(generation) {
    if (generation !== pollGeneration || !staffToken) return;
    clearTimeoutFn(pollTimer);
    pollTimer = setTimeoutFn(async () => {
      if (generation !== pollGeneration || !staffToken) return;
      if (documentObj?.visibilityState !== 'hidden' && isConsoleActive()) {
        try {
          await refresh({ fromAutoPoll: true });
        } catch (_) {}
      }
      schedulePoll(generation);
    }, POLL_INTERVAL_MS);
  }

  function startPolling() {
    stopPolling();
    const generation = ++pollGeneration;
    badgeTimer = setIntervalFn(updateSyncBadge, 1000);
    updateSyncBadge();
    schedulePoll(generation);
  }

  function init() {
    updateSyncBadge();

    if ($('cloud-export')) $('cloud-export').onclick = async (ev) => {
      const token = staffToken;
      if (!token) return;
      const button = ev.currentTarget;
      button.disabled = true;
      try {
        const csv = await loadExport(api, token);
        if (staffToken !== token) return;
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = documentObj.createElement('a');
        link.href = url;
        link.download = 'event-backup.csv';
        link.click();
        setTimeoutFn(() => URL.revokeObjectURL(url), 1000);
        setStatusMessage('เริ่มดาวน์โหลด CSV แล้ว โปรดตรวจไฟล์และเก็บอย่างปลอดภัย');
      } catch (err) {
        if (staffToken === token) handleActionError(err);
      } finally { button.disabled = false; }
    };

    $('cloud-login-form').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const form = ev.currentTarget;
      const button = form.querySelector('button');
      button.disabled = true;
      setStatusMessage('');
      try {
        const result = await api.request('login', {
          password: new FormDataClass(form).get('password'),
        });
        staffToken = result.token;
        form.reset();
        $('cloud-login-panel').hidden = true;
        $('cloud-workspace').hidden = false;
        await refresh();
        startPolling();
        await onLogin();
      } catch (err) {
        handleActionError(err);
      } finally {
        button.disabled = false;
      }
    });

    $('cloud-pin-form').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const form = ev.currentTarget;
      const code = new FormDataClass(form).get('code');
      const button = form.querySelector('button');
      if (!/^\d{4}$/.test(code)) {
        setStatusMessage('กรุณากรอกรหัสเป็นตัวเลข 4 หลัก');
        return;
      }
      button.disabled = true;
      setStatusMessage('');
      try {
        await api.request('set_event_pin', { code }, staffToken);
        form.reset();
        setStatusMessage('ตั้งรหัสลงทะเบียนของงานแล้ว');
      } catch (err) {
        handleActionError(err);
      } finally {
        button.disabled = false;
      }
    });

    $('cloud-gift-form').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const form = ev.currentTarget;
      const data = new FormDataClass(form);
      const button = form.querySelector('button');
      const number = String(data.get('number')).trim();
      if (!/^\d{1,3}$/.test(number)) {
        setStatusMessage('กรุณากรอกหมายเลขตัวเลข 1–3 หลัก');
        return;
      }
      button.disabled = true;
      setStatusMessage('');
      try {
        const result = await api.request(
          'add_gift',
          { number: number.padStart(3, '0'), spare: data.has('spare') },
          staffToken
        );
        form.reset();
        await refresh();
        setStatusMessage(
          result.spare
            ? 'บันทึกของสำรองแล้ว'
            : 'บันทึกของแล้ว แจ้งหมายเลขและรหัสงานให้ผู้เข้าร่วม'
        );
      } catch (err) {
        handleActionError(err);
      } finally {
        button.disabled = false;
      }
    });

    async function handleManualRefresh() {
      const icon = $('console-refresh-icon');
      if (icon) {
        icon.classList.remove('spin-once');
        void icon.offsetWidth;
        icon.classList.add('spin-once');
      }
      try {
        await refresh();
        setStatusMessage('อัปเดตข้อมูลล่าสุดแล้ว');
      } catch (err) {
        handleActionError(err);
      }
    }

    $('cloud-refresh').onclick = handleManualRefresh;
    if ($('console-refresh-btn')) {
      $('console-refresh-btn').onclick = handleManualRefresh;
    }

    if ($('console-open-stage-btn')) {
      $('console-open-stage-btn').onclick = () => {
        const url = String(locationObj?.href || '').split('#')[0] + '#stage';
        const win = windowObj?.open?.(url, '_blank');
        if (!win) navigateTo('stage');
      };
    }

    $('cloud-draw').onclick = async (ev) => {
      const button = ev.currentTarget;
      button.disabled = true;
      try {
        await api.request('draw', {}, staffToken);
        await refresh();
        setStatusMessage('สุ่มสำเร็จ ดูรายการในคิวส่งมอบ');
      } catch (err) {
        handleActionError(err);
      } finally {
        button.disabled = false;
      }
    };

    $('cloud-logout').onclick = async () => {
      const tokenToRevoke = staffToken;
      resetSession('ออกจากระบบแล้ว');
      await api.revokeSession(tokenToRevoke);
    };

    documentObj?.addEventListener?.('visibilitychange', () => {
      updateSyncBadge();
      if (documentObj.visibilityState === 'visible' && staffToken && isConsoleActive()) {
        refresh({ fromAutoPoll: true }).catch(() => {});
      }
    });

    windowObj?.addEventListener?.('hashchange', () => {
      if (staffToken && isConsoleActive()) {
        refresh({ fromAutoPoll: true }).catch(() => {});
      }
    });
  }

  return {
    init,
    refresh,
    resetSession,
    handleActionError,
    getToken: () => staffToken,
  };
}
