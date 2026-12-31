import { createApiClient } from './api.js';
import { createRegisterController } from './register.js';
import { createStaffController } from './staff.js';
import { createStageController } from './stage.js';
import { createActivityController } from './activity.js';

const $ = (id) => document.getElementById(id);

function getActiveView() {
  const hash = (location.hash || '').replace('#', '').toLowerCase();
  if (hash === 'register' || hash === 'console' || hash === 'stage') return hash;
  return 'console';
}

function applyView(view) {
  for (const name of ['register', 'console', 'stage']) {
    const el = $(`view-${name}`);
    if (el) el.hidden = name !== view;
  }
  document.body.classList.toggle('is-stage-view', view === 'stage');
  document.body.classList.toggle('is-register-view', view === 'register');
  document.body.classList.toggle('bg-dark-surface', view === 'stage');
  document.body.classList.toggle('bg-light-surface', view !== 'stage');

  document.querySelectorAll('.nav-pill').forEach((btn) => {
    const active = btn.dataset.goto === view;
    btn.classList.toggle('bg-primary', active);
    btn.classList.toggle('text-on-primary', active);
    btn.classList.toggle('text-dark-on-surface-muted', !active);
  });
}

function navigateTo(view) {
  const target = ['register', 'console', 'stage'].includes(view) ? view : 'console';
  if (location.hash !== `#${target}`) {
    location.hash = target;
  } else {
    applyView(target);
  }
}

const api = createApiClient();
const register = createRegisterController({ $, api });
let activities;
const staff = createStaffController({ $, api, navigateTo, onLogin: () => activities.loadList(), onReset: () => activities.reset() });
activities = createActivityController({ $, api, getToken: () => staff.getToken(), report: (err) => staff.handleActionError(err), notify: (message) => { $('cloud-console-message').textContent = message; } });
const stage = createStageController({ $, api });

window.addEventListener('hashchange', () => applyView(getActiveView()));
document.querySelectorAll('[data-goto]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const qrModal = $('qr-modal');
    if (qrModal) qrModal.hidden = true;
    navigateTo(btn.dataset.goto);
  });
});

register.init();
staff.init();
activities.init();
stage.init();
applyView(getActiveView());
