# Frontend Handoff Guide

## Local UI development (safe against live DB)

Run the in-memory mock server so UI edits never touch Supabase:

```powershell
node tools/ui-test-server.mjs
```

- Register view: `http://127.0.0.1:8765/#register`
- Staff console: `http://127.0.0.1:8765/#console` (synthetic password: `synthetic-staff`)
- Projector stage: `http://127.0.0.1:8765/#stage` (synthetic password: `synthetic-staff`)

## Module layout

- `js/main.js` — hash routing (`#register`, `#console`, `#stage`) and controller wiring
- `js/api.js` — `createApiClient`, error code mappings (do not replace live endpoint/event IDs casually)
- `js/register.js` — attendance and gift exchange registration + `localStorage` persistence
- `js/staff.js` — staff login, 8s auto-polling, gifts, draw controls, stage controls, queue, and search
- `js/activity.js` — activity/prize creation, eligibility, draws, and delivery
- `js/stage.js` — staff-authenticated 16:9 Goblet of Fire projector stage (3s polling, 1/3/5 batch cards, Idle/Draw/Bonus, name visibility, SVG trails, ember canvas)
- `js/export.js` — CSV backup export

Rules:
- Keep `index.html` loading `<script type="module" src="js/main.js"></script>`.
- Do **not** load `app.js` or recreate `cloud-bridge.js`.
- Keep staff authentication required on `#console` and `#stage`.

## Required DOM IDs (do not rename or remove)

### Views & navigation
- `view-register`, `view-console`, `view-stage`, `[data-goto]`, `qr-modal`, `stage-qr-btn`, `qr-modal-close`

### Register (`#register`)
- `register-heading`, `cloud-root-setup`, `cloud-root-setup-form`, `cloud-root-setup-error`, `cloud-root-setup-success`
- `register-form`, `reg-full-name`, `reg-name`, `reg-group`, `reg-reference-wrap`, `reg-reference-label`, `reg-reference`, `reg-reference-hint`, `reg-form-error`, `reg-form-error-text`, `reg-submit-btn`
- `attendance-receipt`, `attendee-name`, `attendee-number`, `attendee-group`, `start-gift-btn`
- `gift-form`, `reg-gift-number`, `gift-claim-code`, `gift-confirm-check`, `gift-form-error`, `gift-back-btn`
- `reg-receipt-card`, `receipt-number`, `receipt-name`, `receipt-group`, `gift-receipt-title`, `gift-receipt-status`

### Staff Console (`#console`)
- `cloud-login-panel`, `cloud-login-form`, `cloud-console-message`, `cloud-workspace`
- `demo-sync-badge`, `console-sync-text`, `console-refresh-btn`, `console-refresh-icon`, `console-open-stage-btn`
- `cloud-export`, `cloud-logout`, `cloud-attendee-search`, `cloud-attendee-count`, `cloud-attendees`
- `cloud-pin-form`, `cloud-gift-form`, `cloud-refresh`, `cloud-summary`, `cloud-gifts`
- `cloud-stage-controls`, `cloud-stage-summary`, `stage-ctrl-idle`, `stage-ctrl-names`, `stage-ctrl-replay`
- `cloud-draw-count`, `cloud-draw-bonus`, `cloud-draw`, `cloud-queue`
- `activity-create`, `activity-select`, `activity-controls`, `activity-repeat`, `activity-prize-label`, `activity-prize`, `activity-draw-count`, `activity-draw-bonus`, `activity-draw`, `activity-attendees`, `activity-results`

### Stage (`#stage`)
- `cloud-stage-login`, `cloud-stage-login-form`, `cloud-stage-error`, `cloud-stage-live`, `cloud-stage-status`
- `cloud-stage-result`, `cloud-stage-number-label`, `cloud-stage-number`, `cloud-stage-activity`, `cloud-stage-name`
- `stage-bg-idle`, `stage-bg-draw`, `stage-bg-bonus`, `goblet-flash`, `ember-canvas`
- `stage-fire-icon-wrap`, `stage-live-count`, `stage-refresh-btn`, `stage-refresh-icon`, `stage-name-toggle-btn`, `stage-name-toggle-icon`, `stage-name-toggle-label`
- `stage-round-pill`, `stage-round-dot`, `stage-round-text`, `stage-progress-text`, `stage-progress-bar`, `stage-bonus-banner`
- `stage-trails-svg`, `stage-idle-prompt`, `stage-idle-prompt-text`, `stage-slips-container`, `stage-recent-chips`

## Regression check

Before finishing any frontend change, run:

```powershell
node --check js/*.js
node --test cloud/matching.test.mjs cloud/stage.test.mjs cloud/frontend.test.mjs cloud/activity-frontend.test.mjs cloud/security.test.mjs cloud/export.test.mjs
```
