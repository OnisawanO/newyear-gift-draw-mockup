const RECEIPT_KEY = 'ny_cloud_gift_receipt';
const ATTENDANCE_TOKEN_KEY = 'ny_cloud_attendance_token';
const ATTENDANCE_KEY = 'ny_cloud_attendance';

function readStoredValue(localStorageObj, sessionStorageObj, key) {
  try {
    const fromLocal = localStorageObj?.getItem(key);
    if (fromLocal) return fromLocal;
    const fromSession = sessionStorageObj?.getItem(key);
    if (fromSession) {
      localStorageObj?.setItem(key, fromSession);
      return fromSession;
    }
  } catch (_) {
    try {
      return sessionStorageObj?.getItem(key) || null;
    } catch (_) {
      return null;
    }
  }
  return null;
}

function writeStoredValue(localStorageObj, sessionStorageObj, key, value) {
  try {
    localStorageObj?.setItem(key, value);
  } catch (_) {}
  try {
    sessionStorageObj?.setItem(key, value);
  } catch (_) {}
}

function generateAttendanceToken(cryptoObj = globalThis.crypto) {
  const bytes = new Uint8Array(32);
  cryptoObj.getRandomValues(bytes);
  return Array.from(bytes, (x) => x.toString(16).padStart(2, '0')).join('');
}

export function createRegisterController({
  $,
  api,
  localStorageObj = globalThis.localStorage,
  sessionStorageObj = globalThis.sessionStorage,
  locationObj = globalThis.location,
  historyObj = globalThis.history,
  windowObj = globalThis.window,
  cryptoObj = globalThis.crypto,
  FormDataClass = globalThis.FormData,
} = {}) {
  let setupToken = locationObj?.hash?.startsWith('#setup=') ? locationObj.hash.slice(7) : '';

  function giftError(value) {
    const el = $('gift-form-error');
    if (!el) return;
    el.textContent = value;
    el.hidden = !value;
  }

  function getParticipant() {
    try {
      return JSON.parse(readStoredValue(localStorageObj, sessionStorageObj, ATTENDANCE_KEY) || 'null');
    } catch (_) {
      return null;
    }
  }

  function getReceipt() {
    try {
      return JSON.parse(readStoredValue(localStorageObj, sessionStorageObj, RECEIPT_KEY) || 'null');
    } catch (_) {
      return null;
    }
  }

  function showAttendance(person) {
    $('register-form').hidden = true;
    $('gift-form').hidden = true;
    $('reg-receipt-card').hidden = true;
    $('attendance-receipt').hidden = false;
    $('attendee-name').textContent = person.name;
    if ($('attendee-number')) $('attendee-number').textContent = person.number ? `หมายเลขเข้างาน #${person.number}` : '';
    $('attendee-group').textContent = person.group;
  }

  function showReceipt(receipt) {
    $('register-form').hidden = true;
    $('attendance-receipt').hidden = true;
    $('gift-form').hidden = true;
    $('reg-receipt-card').hidden = false;
    $('receipt-number').textContent = receipt.number;
    $('receipt-name').textContent = receipt.name;
    $('receipt-group').textContent = receipt.group || '';
    $('gift-receipt-title').textContent = 'ลงทะเบียนแลกของขวัญสำเร็จ';
    $('gift-receipt-status').textContent = 'บันทึกข้อมูลแลกของขวัญเข้าระบบทดสอบแล้ว';
  }

  function updateReferenceField(groupValue) {
    const isStudent = /^ปี [1-4]$/.test(groupValue);
    const wrap = $('reg-reference-wrap');
    const label = $('reg-reference-label');
    const hint = $('reg-reference-hint');
    const input = $('reg-reference');
    wrap.hidden = !groupValue;
    label.textContent = isStudent ? 'รหัสนักศึกษา' : 'รหัสอ้างอิง (ไม่บังคับ)';
    hint.textContent = isStudent ? 'กรอกรหัสนักศึกษาของคุณ' : 'เช่น รหัสบุคลากร หรือเว้นว่างหากไม่มี';
    input.placeholder = isStudent ? 'กรอกรหัสนักศึกษา' : 'เช่น รหัสบุคลากร';
    input.inputMode = isStudent ? 'numeric' : 'text';
    input.required = isStudent;
    input.value = '';
    $('reg-form-error').hidden = true;
  }

  function init() {
    if (setupToken) {
      historyObj?.replaceState(null, '', (locationObj.pathname || '') + (locationObj.search || '') + '#register');
      windowObj?.dispatchEvent?.(new Event('hashchange'));
      for (const id of ['register-form', 'attendance-receipt', 'gift-form', 'reg-receipt-card']) {
        $(id).hidden = true;
      }
      $('cloud-root-setup').hidden = false;
      $('register-heading').textContent = 'ตั้งค่าระบบ';
    }

    $('cloud-root-setup-form').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const form = ev.currentTarget;
      const data = new FormDataClass(form);
      const password = String(data.get('password'));
      const error = $('cloud-root-setup-error');
      const button = form.querySelector('button');
      error.hidden = true;
      if (password !== String(data.get('confirm'))) {
        error.textContent = 'รหัสทั้งสองช่องไม่ตรงกัน';
        error.hidden = false;
        return;
      }
      button.disabled = true;
      try {
        await api.request('setup', { password, setup_token: setupToken });
        setupToken = '';
        form.reset();
        form.hidden = true;
        $('cloud-root-setup-success').hidden = false;
      } catch (err) {
        error.textContent = err.message;
        error.hidden = false;
      } finally {
        button.disabled = false;
      }
    });

    const receipt = getReceipt();
    const participant = getParticipant();
    if (receipt && !setupToken) {
      showReceipt(receipt);
    } else if (participant && !setupToken) {
      showAttendance(participant);
    }

    $('reg-group').addEventListener('change', (ev) => {
      updateReferenceField(ev.currentTarget.value);
    });

    $('register-form').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const fullName = $('reg-full-name').value.trim();
      const name = $('reg-name').value.trim();
      const group = $('reg-group').value;
      const reference = $('reg-reference').value.trim();
      const error = $('reg-form-error');
      const text = $('reg-form-error-text');
      const isStudent = /^ปี [1-4]$/.test(group);

      if (!fullName || !name || !group || (isStudent && !reference)) {
        text.textContent = !fullName
          ? 'กรุณากรอกชื่อ–นามสกุล'
          : !name
          ? 'กรุณากรอกชื่อเล่น'
          : !group
          ? 'กรุณาเลือกชั้นปี / กลุ่ม'
          : 'กรุณากรอกรหัสนักศึกษา';
        error.hidden = false;
        return;
      }

      error.hidden = true;
      const button = $('reg-submit-btn');
      button.disabled = true;
      try {
        let token = readStoredValue(localStorageObj, sessionStorageObj, ATTENDANCE_TOKEN_KEY);
        if (!token) {
          token = generateAttendanceToken(cryptoObj);
          writeStoredValue(localStorageObj, sessionStorageObj, ATTENDANCE_TOKEN_KEY, token);
        }
        const person = await api.request('attend', {
          attendance_token: token,
          full_name: fullName,
          name,
          group,
          reference,
        });
        writeStoredValue(localStorageObj, sessionStorageObj, ATTENDANCE_KEY, JSON.stringify(person));
        showAttendance(person);
        windowObj?.scrollTo?.(0, 0);
      } catch (err) {
        text.textContent = err.message || 'ลงทะเบียนไม่สำเร็จ กรุณาตรวจสอบการเชื่อมต่อ';
        error.hidden = false;
      } finally {
        button.disabled = false;
      }
    });

    $('start-gift-btn').addEventListener('click', () => {
      $('attendance-receipt').hidden = true;
      $('gift-form').hidden = false;
      giftError('');
      windowObj?.scrollTo?.(0, 0);
    });

    $('gift-back-btn').addEventListener('click', () => {
      const person = getParticipant();
      if (person) showAttendance(person);
    });

    $('reg-gift-number').addEventListener('input', (ev) => {
      ev.currentTarget.value = ev.currentTarget.value.replace(/\D/g, '').slice(0, 3);
      giftError('');
    });

    $('gift-form').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      giftError('');
      const currentParticipant = getParticipant();
      const rawNumber = $('reg-gift-number').value.trim();
      const number = rawNumber.padStart(3, '0');
      const code = $('gift-claim-code').value.trim().toUpperCase();

      if (!currentParticipant || !currentParticipant.name) {
        return giftError('ไม่พบข้อมูลผู้เข้าร่วม กรุณาลงทะเบียนเข้างานก่อน');
      }
      if (!rawNumber || !/^\d{3}$/.test(number)) {
        return giftError('กรุณากรอกหมายเลขที่ได้รับจาก staff');
      }
      if (!/^\d{4}$/.test(code)) {
        return giftError('กรุณากรอกรหัสลงทะเบียน 4 หลักที่ได้รับจาก staff');
      }
      if (!$('gift-confirm-check').checked) {
        return giftError('กรุณายืนยันว่าส่งของให้ staff และได้รับหมายเลขแล้ว');
      }

      const button = ev.currentTarget.querySelector('[type=submit]');
      button.disabled = true;
      try {
        const attendanceToken = readStoredValue(localStorageObj, sessionStorageObj, ATTENDANCE_TOKEN_KEY);
        const result = await api.request('register', {
          number,
          code,
          attendance_token: attendanceToken,
        });
        const savedReceipt = {
          number: result.number,
          name: result.name,
          group: currentParticipant.group,
        };
        writeStoredValue(localStorageObj, sessionStorageObj, RECEIPT_KEY, JSON.stringify(savedReceipt));
        showReceipt(savedReceipt);
        windowObj?.scrollTo?.(0, 0);
      } catch (err) {
        giftError(err.code ? err.message : 'เชื่อมต่อระบบไม่ได้ หากส่งข้อมูลไปแล้วให้เชื่อมต่ออีกครั้งและกดยืนยันซ้ำด้วยหมายเลขและรหัสเดิม หรือติดต่อ staff');
      } finally {
        button.disabled = false;
      }
    });
  }

  return { init, showAttendance, showReceipt, getParticipant, getReceipt };
}
