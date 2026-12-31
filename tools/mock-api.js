// Browser-only synthetic API for the local UI test server.
import { pickAssignment } from '../cloud/matching.mjs';

export function createMockFetch() {
  const attendees = [], gifts = [], assignments = [], activities = [];
  let pin = '';
  let batchSeq = 0;
  const stageState = {
    mode: 'idle',
    show_names: true,
    display_token: 0,
    type: null,
    activity: null,
    kind: null,
    prize: null,
    batch: [],
  };
  const recent = [];
  const reply = (body) => ({ ok: true, json: async () => body });

  return async (_url, options) => {
    const { action, data: d } = JSON.parse(options.body);
    const fail = (error, extra = {}) => reply({ error, ...extra });

    switch (action) {
      case 'login':
        return d.password === 'synthetic-staff'
          ? reply({ token: 'synthetic-session' })
          : fail('invalid_credentials');
      case 'logout':
        return reply({});
      case 'attend': {
        const existing = attendees.find((p) => p.token === d.attendance_token);
        if (existing) return reply(existing);
        if (d.reference && attendees.some((p) => p.reference === d.reference)) {
          return fail('duplicate_student_id');
        }
        const person = {
          id: `test-${attendees.length + 1}`,
          number: attendees.length + 1,
          name: d.name,
          full_name: d.full_name,
          group: d.group,
          reference: d.reference,
          token: d.attendance_token,
          created_at: new Date().toISOString(),
        };
        attendees.push(person);
        return reply(person);
      }
      case 'set_event_pin':
        pin = d.code;
        return reply({});
      case 'add_gift':
        if (gifts.some((g) => g.number === d.number)) return fail('duplicate_number');
        gifts.push({
          id: `gift-${gifts.length + 1}`,
          number: d.number,
          ownerId: null,
          status: d.spare ? 'available' : 'pending',
          created_at: new Date().toISOString(),
        });
        return reply({ spare: d.spare, number: d.number });
      case 'register': {
        const p = attendees.find((item) => item.token === d.attendance_token);
        const g = gifts.find((item) => item.number === d.number);
        if (!p) return fail('attendance_required');
        if (p.gift_number) {
          if (p.gift_number === d.number && pin && d.code === pin) {
            return reply({ number: p.gift_number, name: p.name, status: 'waiting' });
          }
          return fail('already_registered');
        }
        if (!pin || d.code !== pin || !g || g.status !== 'pending') return fail('invalid_claim');
        p.gift_number = g.number;
        g.ownerId = p.id;
        g.status = 'available';
        return reply({ number: g.number, name: p.name, status: 'waiting' });
      }
      case 'snapshot': {
        const people = attendees
          .filter((p) => p.gift_number)
          .map((p) => {
            const assigned = assignments.find((a) => a.person === p.id);
            return {
              id: p.id,
              display_name: p.name,
              gift_number: p.gift_number,
              status: assigned ? (assigned.status === 'delivered' ? 'delivered' : 'assigned') : 'waiting',
            };
          });
        return reply({ attendees, gifts, assignments, people });
      }
      case 'set_stage_state': {
        if (d.mode && !['idle', 'draw', 'bonus'].includes(d.mode)) return fail('invalid_input');
        if (d.mode) stageState.mode = d.mode;
        if (typeof d.show_names === 'boolean') stageState.show_names = d.show_names;
        if (d.replay || (d.mode && d.mode !== 'idle')) stageState.display_token += 1;
        return reply({ ok: true, mode: stageState.mode, show_names: stageState.show_names, display_token: stageState.display_token });
      }
      case 'stage_snapshot': {
        const giftWaiting = attendees.filter((p) => p.gift_number && !assignments.some((a) => a.person === p.id)).length;
        const giftTotal = attendees.filter((p) => p.gift_number).length;
        return reply({
          latest: stageState.batch[0] || null,
          stage: {
            mode: stageState.mode,
            show_names: stageState.show_names,
            display_token: stageState.display_token,
            type: stageState.type,
            activity: stageState.activity,
            kind: stageState.kind,
            prize: stageState.prize,
          },
          batch: stageState.batch,
          recent: recent.slice(0, 8),
          stats: {
            attendees_total: attendees.length,
            gift_waiting: giftWaiting,
            gift_drawn: assignments.length,
            gift_total: giftTotal,
          },
        });
      }
      case 'draw': {
        const count = Number(d.count || 1);
        const waiting = attendees.filter((p) => p.gift_number && !assignments.some((a) => a.person === p.id));
        if (waiting.length < count) {
          return fail('insufficient_eligible', { available: waiting.length, requested: count });
        }
        let remainingPeople = [...waiting];
        let remainingGifts = gifts.filter((g) => g.status === 'available');
        const chosenPairs = [];
        try {
          for (let i = 0; i < count; i++) {
            const picked = pickAssignment(remainingPeople, remainingGifts, (max) => Math.floor(Math.random() * max));
            chosenPairs.push(picked);
            remainingPeople = remainingPeople.filter((p) => p.id !== picked.person.id);
            remainingGifts = remainingGifts.filter((g) => g.id !== picked.gift.id);
          }
        } catch (_) {
          return fail('operation_failed');
        }
        const batchId = `batch-${++batchSeq}`;
        const pickedResults = [];
        const batchItems = [];
        for (let i = 0; i < chosenPairs.length; i++) {
          const { person: p, gift: g } = chosenPairs[i];
          g.status = 'assigned';
          const now = new Date().toISOString();
          const a = {
            id: `a-${assignments.length + 1}`,
            person: p.id,
            name: p.name,
            number: p.gift_number,
            gift: g.number,
            status: 'calling',
            created_at: now,
          };
          assignments.push(a);
          pickedResults.push({ assignment_id: a.id, participant_id: p.id, name: p.name, number: p.gift_number, gift: g.number });
          const item = { id: a.id, type: 'gift', name: p.name, number: p.gift_number, group: p.group, order: i + 1, created_at: now };
          batchItems.push(item);
          recent.unshift(item);
        }
        stageState.mode = d.bonus ? 'bonus' : 'draw';
        stageState.type = 'gift';
        stageState.activity = null;
        stageState.kind = null;
        stageState.prize = null;
        stageState.display_token += 1;
        stageState.batch = batchItems;
        return reply({ assignment_id: pickedResults[0].assignment_id, batch_id: batchId, results: pickedResults });
      }
      case 'set_assignment_status': {
        const a = assignments.find((item) => item.id === d.assignment_id && ['calling', 'absent'].includes(item.status));
        if (!a || !['calling', 'absent'].includes(d.status)) return fail('assignment_not_available');
        a.status = d.status;
        return reply({ ok: true, status: a.status });
      }
      case 'deliver': {
        const a = assignments.find((item) => item.id === d.assignment_id);
        if (a) {
          a.status = 'delivered';
          a.delivered_at = new Date().toISOString();
        }
        return reply({ ok: true });
      }
      case 'activity_list':
        return reply({ activities });
      case 'activity_create': {
        const a = {
          id: `act-${activities.length + 1}`,
          name: d.name,
          kind: d.kind,
          allow_repeat: Boolean(d.allow_repeat),
          results: [],
          excluded: new Set(),
        };
        activities.push(a);
        return reply({ id: a.id });
      }
      default: {
        const a = activities.find((item) => item.id === d.activity_id);
        if (!a) return fail('activity_not_found');
        if (action === 'activity_detail') {
          return reply({
            activity: a,
            attendees: attendees.map((p) => ({ ...p, excluded: a.excluded.has(p.id) })),
            results: a.results,
          });
        }
        if (action === 'activity_repeat') a.allow_repeat = Boolean(d.allow_repeat);
        if (action === 'activity_eligibility') {
          d.eligible ? a.excluded.delete(d.attendance_id) : a.excluded.add(d.attendance_id);
        }
        if (action === 'activity_draw') {
          if (a.kind === 'prize' && !String(d.prize || '').trim()) return fail('prize_required');
          const count = Number(d.count || 1);
          const pool = attendees.filter((p) => !a.excluded.has(p.id) && (a.allow_repeat || !a.results.some((r) => r.person === p.id)));
          if (pool.length < count) {
            return !('count' in d) && pool.length === 0
              ? fail('no_eligible_attendees')
              : fail('insufficient_eligible', { available: pool.length, requested: count });
          }
          const batchId = `act-batch-${++batchSeq}`;
          const batchItems = [];
          const pickedResults = [];
          for (let i = 0; i < count; i++) {
            const p = pool[i];
            const now = new Date().toISOString();
            const r = {
              id: `r-${a.results.length + 1}`,
              person: p.id,
              name: p.name,
              number: p.number,
              prize: d.prize || null,
              created_at: now,
            };
            a.results.unshift(r);
            pickedResults.push({ id: r.id, attendance_id: p.id, name: p.name, number: p.number, group: p.group });
            const item = {
              id: r.id,
              type: 'activity',
              activity: a.name,
              kind: a.kind,
              name: p.name,
              number: p.number,
              group: p.group,
              prize: r.prize,
              order: i + 1,
              created_at: now,
            };
            batchItems.push(item);
            recent.unshift(item);
          }
          stageState.mode = d.bonus ? 'bonus' : 'draw';
          stageState.type = 'activity';
          stageState.activity = a.name;
          stageState.kind = a.kind;
          stageState.prize = d.prize || null;
          stageState.display_token += 1;
          stageState.batch = batchItems;
          return reply({ id: pickedResults[0].id, batch_id: batchId, results: pickedResults });
        }
        if (action === 'activity_deliver') {
          const r = a.results.find((item) => item.id === d.result_id);
          if (r) r.delivered_at = new Date().toISOString();
        }
        return reply({ ok: true });
      }
    }
  };
}
