export function createActivityController({ $, api, getToken, report, notify = () => {}, documentObj = document, OptionClass = globalThis.Option, FormDataClass = globalThis.FormData }) {
  let generation = 0;
  const request = (action, data = {}) => api.request(action, data, getToken());
  function reset() {
    generation += 1;
    $('activity-create').reset();
    $('activity-select').replaceChildren();
    $('activity-attendees').replaceChildren();
    $('activity-results').replaceChildren();
    $('activity-controls').hidden = true;
    $('activity-prize').value = '';
    if ($('activity-draw-count')) $('activity-draw-count').value = '1';
    if ($('activity-draw-bonus')) $('activity-draw-bonus').checked = false;
  }
  async function loadList() {
    const current = generation;
    const select = $('activity-select'), selected = select.value;
    const data = await request('activity_list');
    if (current !== generation) return;
    select.replaceChildren(new OptionClass('เลือกกิจกรรม', ''));
    for (const item of data.activities) select.add(new OptionClass(item.name, item.id));
    select.value = selected;
    if (select.value) await loadDetail(); else $('activity-controls').hidden = true;
  }
  async function loadDetail() {
    const current = generation;
    const activity_id = $('activity-select').value;
    $('activity-controls').hidden = !activity_id;
    if (!activity_id) return;
    const data = await request('activity_detail', { activity_id });
    if (current !== generation || $('activity-select').value !== activity_id) return;
    $('activity-repeat').checked = data.activity.allow_repeat;
    $('activity-prize-label').hidden = data.activity.kind !== 'prize';
    const attendees = $('activity-attendees'); attendees.replaceChildren();
    for (const person of data.attendees) {
      const label = documentObj.createElement('label'), checkbox = documentObj.createElement('input');
      checkbox.type = 'checkbox'; checkbox.checked = !person.excluded;
      checkbox.onchange = async () => { checkbox.disabled = true; try { await request('activity_eligibility', { activity_id, attendance_id: person.id, eligible: checkbox.checked }); } catch (err) { checkbox.checked = !checkbox.checked; report(err); } finally { checkbox.disabled = false; } };
      const groupText = person.group ? ` (${person.group})` : '';
      label.append(checkbox, documentObj.createTextNode(` #${person.number} ${person.name}${groupText}`)); attendees.append(label);
    }
    if (!data.attendees.length) attendees.textContent = 'ยังไม่มีผู้ลงทะเบียน';
    const results = $('activity-results'); results.replaceChildren();
    for (const item of data.results) {
      const row = documentObj.createElement('div');
      row.textContent = `#${item.number} ${item.name}${item.prize ? ` · ${item.prize}` : ''}${item.delivered_at ? ' · ส่งมอบแล้ว' : ''}`;
      if (item.prize && !item.delivered_at) {
        const button = documentObj.createElement('button'); button.type = 'button'; button.textContent = 'ยืนยันส่งมอบ'; button.className = 'ml-sm text-primary';
        button.onclick = async () => { button.disabled = true; try { await request('activity_deliver', { activity_id, result_id: item.id }); await loadDetail(); notify('ยืนยันส่งมอบรางวัลแล้ว'); } catch (err) { report(err); button.disabled = false; } };
        row.append(button);
      }
      results.append(row);
    }
    if (!data.results.length) results.textContent = 'ยังไม่มีผลสุ่ม';
  }
  function init() {
    $('activity-create').onsubmit = async (ev) => { ev.preventDefault(); const form = ev.currentTarget, data = new FormDataClass(form), button = form.querySelector('button'); button.disabled = true; try { const result = await request('activity_create', { name: data.get('name'), kind: data.get('kind'), allow_repeat: data.has('allow_repeat') }); form.reset(); await loadList(); $('activity-select').value = result.id; await loadDetail(); notify('สร้างกิจกรรมแล้ว'); } catch (err) { report(err); } finally { button.disabled = false; } };
    $('activity-select').onchange = () => loadDetail().catch(report);
    $('activity-repeat').onchange = async (ev) => { const input = ev.currentTarget; try { await request('activity_repeat', { activity_id: $('activity-select').value, allow_repeat: input.checked }); await loadDetail(); } catch (err) { input.checked = !input.checked; report(err); } };
    $('activity-draw').onclick = async (ev) => { const button = ev.currentTarget; button.disabled = true; try { const count = Number($('activity-draw-count')?.value || 1) || 1; const bonus = Boolean($('activity-draw-bonus')?.checked); const payload = { activity_id: $('activity-select').value, prize: $('activity-prize-label').hidden ? '' : $('activity-prize').value.trim(), ...(count > 1 ? { count } : {}), ...(bonus ? { bonus } : {}) }; await request('activity_draw', payload); $('activity-prize').value = ''; await loadDetail(); notify(`สุ่มสำเร็จ ${count} คน ดูผลบนเวทีได้เลย`); } catch (err) { report(err); } finally { button.disabled = false; } };
  }
  return { init, loadList, reset };
}
