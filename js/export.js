// Snapshot and activity details are separate requests and may change during export.
export function csvCell(value) {
  let text = String(value ?? '');
  if (/^[\t\r\n]/.test(text) || /^[\s\u0000-\u001f]*[=+@\-]/.test(text)) text = "'" + text;
  return '"' + text.replace(/"/g, '""') + '"';
}

export function buildCsv(snapshot, activities) {
  const rows = [['ประเภท', 'กิจกรรม', 'หมายเลข', 'ชื่อ', 'ชื่อเต็ม', 'กลุ่ม', 'รหัสอ้างอิง', 'เลขของ', 'รางวัล', 'สถานะ', 'เวลา']];
  for (const p of snapshot.attendees) rows.push(['ผู้เข้างาน', '', p.number ?? '', p.name, p.full_name, p.group, p.reference, p.gift_number, '', '', p.created_at ?? '']);
  for (const a of snapshot.assignments) rows.push(['คิวของขวัญ', '', a.number, a.name, '', '', '', a.gift, '', a.status, a.delivered_at || a.created_at || '']);
  for (const entry of activities) {
    for (const r of entry.results) rows.push(['ผลกิจกรรม', entry.name, r.number, r.name, '', '', '', '', r.prize, r.delivered_at ? 'ส่งมอบแล้ว' : 'ยังไม่ยืนยันส่งมอบ', r.created_at]);
  }
  return '\ufeff' + rows.map(row => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

export async function loadExport(api, token) {
  const snapshot = await api.request('snapshot', {}, token);
  const { activities } = await api.request('activity_list', {}, token);
  const details = [];
  for (const activity of activities) {
    const detail = await api.request('activity_detail', { activity_id: activity.id }, token);
    details.push({ name: activity.name, results: detail.results });
  }
  return buildCsv(snapshot, details);
}
