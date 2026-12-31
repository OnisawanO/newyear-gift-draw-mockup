# API Contract

All requests are sent as `POST` JSON to the Edge Function configured in `js/api.js`:

```json
{
  "action": "<action_name>",
  "data": {
    "event_id": "<event-uuid>",
    "token": "<staff-session-token-when-required>"
  }
}
```

Do not include secrets, passwords, PINs, or real participant data in source or logs.

## Public actions (no staff session token)

| Action | Payload fields (`data`) | Success response | Key error codes |
| :--- | :--- | :--- | :--- |
| `setup` | `password` (8–72 bytes), `setup_token` | `{ "ok": true }` | `weak_password`, `invalid_setup`, `already_configured`, `rate_limited` |
| `login` | `password` | `{ "token", "expires_in" }` | `staff_not_configured`, `invalid_credentials`, `rate_limited` |
| `attend` | `attendance_token` (64 hex), `full_name`, `name` (nickname), `group`, `reference` | `{ "id", "name", "group", "number" }` | `invalid_input`, `event_closed`, `duplicate_student_id`, `rate_limited` |
| `register` | `attendance_token` (64 hex), `number`, `code` (4-digit event PIN) | `{ "number", "name", "status" }` | `invalid_input`, `pin_not_configured`, `invalid_claim`, `attendance_required`, `already_registered`, `event_closed`, `rate_limited` |

Notes:
- `attend` with the same `attendance_token` is idempotent.
- `register` with the same `attendance_token` and same gift `number` returns the existing receipt for recovery after network drops.

## Staff actions (require valid `data.token`)

| Action | Payload fields (`data`) | Success response | Key error codes |
| :--- | :--- | :--- | :--- |
| `logout` | `token` | `{ "ok": true }` | `not_authorized` |
| `set_event_pin` | `token`, `code` (`0000`–`9999`) | `{ "ok": true }` | `not_authorized`, `invalid_input` |
| `add_gift` | `token`, `number` (`^[A-Za-z0-9-]{1,20}$`), `spare` (bool) | `{ "number", "spare" }` | `not_authorized`, `invalid_number`, `duplicate_number`, `event_closed` |
| `snapshot` | `token` | `{ "attendees", "people", "gifts", "assignments" }` | `not_authorized` |
| `draw` | `token`, optional `count` (`1..100`), optional `bonus` (bool) | `{ "assignment_id", "batch_id", "results": [...] }` | `not_authorized`, `insufficient_eligible`, `operation_failed` |
| `deliver` | `token`, `assignment_id` | `{ "ok": true }` | `not_authorized`, `assignment_not_available` |
| `set_assignment_status` | `token`, `assignment_id`, `status` (`"calling"` \| `"absent"`) | `{ "ok": true, "status" }` | `not_authorized`, `invalid_input`, `assignment_not_available` |
| `stage_snapshot` | `token` | `{ "latest", "stage", "batch", "recent", "stats" }` | `not_authorized` |
| `set_stage_state` | `token`, optional `mode` (`"idle"` \| `"draw"` \| `"bonus"`), optional `show_names` (bool), optional `replay` (bool) | `{ "ok": true, "mode", "show_names", "display_token" }` | `not_authorized`, `invalid_input` |
| `activity_create` | `token`, `name`, `kind` (`"activity"` \| `"prize"`), `allow_repeat` (bool) | `{ "id" }` | `not_authorized`, `invalid_input`, `event_closed` |
| `activity_list` | `token` | `{ "activities": [...] }` | `not_authorized` |
| `activity_detail` | `token`, `activity_id` | `{ "activity", "attendees", "results" }` | `not_authorized`, `activity_not_found` |
| `activity_repeat` | `token`, `activity_id`, `allow_repeat` (bool) | `{ "ok": true }` | `not_authorized`, `activity_not_found`, `event_closed` |
| `activity_eligibility` | `token`, `activity_id`, `attendance_id`, `eligible` (bool) | `{ "ok": true }` | `not_authorized`, `invalid_input`, `event_closed` |
| `activity_draw` | `token`, `activity_id`, optional `prize`, optional `count` (`1..100`), optional `bonus` (bool) | `{ "id", "batch_id", "results": [...] }` | `not_authorized`, `prize_required`, `no_eligible_attendees`, `insufficient_eligible`, `event_closed` |
| `activity_deliver` | `token`, `activity_id`, `result_id` | `{ "ok": true }` | `not_authorized`, `invalid_input` |

## Stage payload details (`stage_snapshot`)

`stage_snapshot` never returns `full_name` or `reference_id` (student ID).

- `stage`: `{ mode, show_names, display_token, type, activity, kind, prize, updated_at }`
- `batch`: array of `{ id, name, number, group?, prize?, order, created_at, type, activity?, kind? }`
- `recent`: up to 8 most recent draw items (`{ id, name, number, created_at, type, activity? }`)
- `stats`: `{ attendees_total, gift_waiting, gift_drawn, gift_total }`
- `latest`: first item of `batch` (or `null`) for backward compatibility.
