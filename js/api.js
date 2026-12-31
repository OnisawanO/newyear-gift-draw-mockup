export const DEFAULT_ENDPOINT = 'https://dpqntdujkwmrwepkmdwt.supabase.co/functions/v1/gift-exchange-test';
export const DEFAULT_EVENT_ID = 'ac41e47b-8bed-460d-b27d-22a857ef1234';

export const SETUP_ERRORS = {
  weak_password: 'รหัสต้องมีอย่างน้อย 8 ตัวอักษร และไม่เกิน 72 ไบต์',
  invalid_setup: 'ลิงก์ตั้งรหัสหมดอายุหรือถูกใช้แล้ว',
  already_configured: 'ตั้งรหัส staff แล้ว',
};

export const GATEWAY_ERRORS = {
  staff_not_configured: 'ยังไม่ได้ตั้งรหัส staff',
  try_later: 'ลองรหัสผิดหลายครั้ง กรุณารอ 10 นาที',
  invalid_credentials: 'รหัส staff ไม่ถูกต้อง',
  not_authorized: 'หมดเวลาหรือยังไม่ได้เข้าสู่ระบบ',
  invalid_input: 'กรุณาตรวจสอบข้อมูลที่กรอก',
  invalid_number: 'กรุณากรอกหมายเลขให้ถูกต้อง (ตัวเลข/ตัวอักษรไม่เกิน 20 ตัว)',
  invalid_claim: 'หมายเลขหรือรหัสไม่ถูกต้อง หรือถูกใช้แล้ว',
  attendance_required: 'ไม่พบข้อมูลลงทะเบียนเข้างาน กรุณาลงทะเบียนเข้างานก่อน',
  already_registered: 'คุณลงทะเบียนแลกของขวัญไปแล้ว หากมีปัญหาติดต่อ staff',
  duplicate_number: 'หมายเลขนี้มีอยู่แล้ว',
  event_closed: 'ปิดรับผู้เข้าร่วมแล้ว',
  event_not_found: 'ไม่พบข้อมูลงานในระบบ',
  pin_not_configured: 'staff ยังไม่ได้ตั้งรหัสลงทะเบียนของงาน',
  pin_try_later: 'ลองรหัสผิดหลายครั้ง กรุณาติดต่อ staff หรือรอ 10 นาที',
  assignment_not_available: 'รายการนี้ถูกส่งมอบไปแล้วหรือไม่อยู่ในคิว กรุณารีเฟรช',
  unknown_action: 'คำสั่งไม่ถูกต้อง กรุณารีเฟรชหน้าเว็บ',
  operation_failed: 'ทำรายการไม่ได้ โปรดตรวจสอบจำนวนผู้รอสุ่มและของที่พร้อมแจก',
  no_eligible_attendees: 'ไม่มีผู้มีสิทธิ์สุ่มในกิจกรรมนี้',
  insufficient_eligible: 'จำนวนผู้มีสิทธิ์ไม่เพียงพอ กรุณาลดจำนวนที่ต้องการสุ่ม',
  activity_not_found: 'ไม่พบกิจกรรม กรุณาโหลดรายการใหม่',
  duplicate_student_id: 'รหัสนักศึกษานี้ลงทะเบียนเข้างานแล้ว กรุณาติดต่อ staff',
  rate_limited: 'ทำรายการถี่เกินไป กรุณารอสักครู่แล้วลองใหม่',
  prize_required: 'กรุณากรอกชื่อรางวัล',
  origin_not_allowed: 'เว็บไซต์นี้ยังไม่ได้รับอนุญาตให้เชื่อมต่อระบบ กรุณาติดต่อผู้ดูแล',
};

export function formatErrorMessage(code) {
  return SETUP_ERRORS[code] || GATEWAY_ERRORS[code] || 'ทำรายการไม่ได้ กรุณาติดต่อ staff';
}

export function createApiClient({
  endpoint = DEFAULT_ENDPOINT,
  eventId = DEFAULT_EVENT_ID,
  fetchImpl = globalThis.fetch,
} = {}) {
  async function request(action, data = {}, token = '') {
    let response;
    try {
      response = await fetchImpl(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          data: { ...data, event_id: eventId, token },
        }),
      });
    } catch (_) {
      throw new Error('เชื่อมต่อระบบไม่ได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองอีกครั้ง');
    }

    let result;
    try {
      result = await response.json();
    } catch (_) {
      throw new Error('ไม่ได้รับคำตอบจากระบบ กรุณาติดต่อ staff');
    }

    if (!response.ok || result.error) {
      let message = formatErrorMessage(result.error);
      if (result.error === 'insufficient_eligible' && Number.isInteger(result.available) && Number.isInteger(result.requested)) {
        message = `${message} (พร้อมสุ่ม ${result.available} คน · ขอ ${result.requested} คน)`;
      }
      const error = new Error(message);
      error.code = result.error;
      if (Number.isInteger(result.available)) error.available = result.available;
      if (Number.isInteger(result.requested)) error.requested = result.requested;
      throw error;
    }
    return result;
  }

  function revokeSession(token) {
    if (!token) return Promise.resolve();
    return fetchImpl(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'logout',
        data: { event_id: eventId, token },
      }),
    }).catch(() => {});
  }

  return { endpoint, eventId, request, revokeSession };
}
