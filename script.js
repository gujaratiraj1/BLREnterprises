const byId = id => document.getElementById(id);
const root = document.documentElement;
const theme = byId('theme-toggle');

function applyTheme(dark) {
  root.classList.toggle('dark', dark);
  theme.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
}
try { applyTheme(localStorage.getItem('blr-theme') === 'dark'); } catch { /* Storage is optional. */ }
theme.addEventListener('click', () => {
  const dark = !root.classList.contains('dark');
  applyTheme(dark);
  try { localStorage.setItem('blr-theme', dark ? 'dark' : 'light'); } catch { /* Session only. */ }
});

const toggle = byId('mobile-toggle');
const nav = byId('navigation');
function menu(open) {
  nav.classList.toggle('open', open);
  toggle.setAttribute('aria-expanded', String(open));
  toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  if (open) nav.querySelector('a').focus({ preventScroll: true });
}
toggle.addEventListener('click', () => menu(!nav.classList.contains('open')));
document.addEventListener('click', event => {
  if (!toggle.contains(event.target)) menu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && nav.classList.contains('open')) {
    menu(false);
    toggle.focus();
  }
});
document.addEventListener('focusin', event => {
  if (!event.target.closest('.masthead')) menu(false);
});
matchMedia('(min-width: 951px)').addEventListener('change', () => menu(false));

const links = Array.from(nav.querySelectorAll('a'));
function followScroll() {
  const edge = nav.closest('header').offsetHeight + 70;
  const current = links.filter(a => byId(a.hash.slice(1)).getBoundingClientRect().top <= edge).pop();
  for (const a of links) {
    if (a === current) a.setAttribute('aria-current', 'location');
    else a.removeAttribute('aria-current');
  }
}
window.addEventListener('scroll', followScroll, { passive: true });
followScroll();

const tabs = Array.from(document.querySelectorAll('[role=tab]'));
function selectService(index) {
  tabs.forEach((tab, i) => {
    tab.setAttribute('aria-selected', String(index === i));
    tab.tabIndex = index === i ? 0 : -1;
    byId(tab.getAttribute('aria-controls')).hidden = index !== i;
  });
}
tabs.forEach((tab, i) => {
  tab.addEventListener('click', () => selectService(i));
  tab.addEventListener('keydown', event => {
    const next = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: tabs.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    const target = (next + tabs.length) % tabs.length;
    selectService(target);
    tabs[target].focus();
  });
});

// The first slide introduces BLR. The other slides lead into their service panels.
const headline = byId('headline');
const slides = [
  headline.innerHTML,
  '<h1>From site plan<br><em>to handover.</em></h1><p>Construction and site management for homes, offices, retail spaces and industrial buildings.</p>',
  '<h1>GeM bids and<br><em>procurement.</em></h1><p>Share your tender requirements and delivery schedule with our Bengaluru procurement team.</p>',
  '<h1>Websites built<br><em>for business.</em></h1><p>Show customers your products, services and projects with a website designed for their devices.</p>'
];
const scenes = document.querySelectorAll('.scenes img');
let active = 0;
function move(step) {
  active = (active + step + slides.length) % slides.length;
  scenes.forEach((img, index) => img.classList.toggle('current', index === active));
  headline.innerHTML = slides[active];
  byId('page-number').textContent = String(active + 1).padStart(2, '0');
  document.querySelector('.track').style.setProperty('--progress', (active + 1) * 100 / slides.length + '%');
}
byId('prev').addEventListener('click', () => move(-1));
byId('next').addEventListener('click', () => move(1));
byId('explore').addEventListener('click', () => selectService(active));

const form = byId('quote-form');
const statusLine = byId('form-status');
const submit = form.querySelector('button');
const draft = byId('email-draft');
const division = byId('form-division');
const message = byId('form-message');
const formId = window.BLR_CONFIG?.formspreeFormId || '';
const endpoint = /^[a-zA-Z0-9]+$/.test(formId) ? 'https://formspree.io/f/' + formId : '';
const prompts = {
  logistics: 'Pickup and delivery locations, cargo type, weight, dimensions and shipping date',
  construction: 'Site location, building type, approximate area and target dates',
  procurement: 'Bid reference or link, goods or services, quantities, delivery location and deadline',
  it: 'Business goals, current website, features and timeline',
  both: 'Site address, construction scope, materials to transport and delivery schedule'
};
const placeholder = message.placeholder;
const defaultStatus = endpoint ? '' : 'Review and send your request in your email app after preparing the draft.';
const buttonLabel = endpoint ? 'Send enquiry' : 'Prepare email enquiry';
submit.textContent = buttonLabel;

function resetDraft() {
  message.placeholder = prompts[division.value] || placeholder;
  draft.hidden = true;
  draft.removeAttribute('href');
  statusLine.textContent = defaultStatus;
  statusLine.classList.remove('error');
}
resetDraft();
form.addEventListener('input', resetDraft);
document.querySelectorAll('[data-inquiry]').forEach(link => {
  link.addEventListener('click', () => {
    division.value = link.dataset.inquiry;
    resetDraft();
  });
});
byId('assistant-handoff').addEventListener('click', resetDraft);

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (submit.disabled || !form.reportValidity()) return;
  const fields = Object.fromEntries(new FormData(form));
  const {name, phone, email} = fields;
  const service = division.selectedOptions[0].textContent;
  if (Object.values(fields).some(value => !value.trim())) {
    statusLine.textContent = 'Please complete all the fields.';
    statusLine.classList.add('error');
    return;
  }
  const subject = 'BLR Enterprises – ' + service + (division.value === 'general' ? '' : ' enquiry');
  if (!endpoint) {
    const includesLogistics = division.value === 'logistics' || division.value === 'both';
    const recipient = byId(includesLogistics ? 'logistics-email' : 'general-email').href;
    const body = ['Name: ' + name, 'Phone: ' + phone, 'Email: ' + email, 'Service: ' + service, '', fields.message].join('\n');
    draft.href = recipient + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
    draft.hidden = false;
    statusLine.textContent = 'Your draft to ' + new URL(recipient).pathname + ' is ready. Open it to review and send.';
    draft.focus();
    return;
  }
  submit.disabled = true;
  submit.textContent = 'Sending…';
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...fields, _subject: subject, _replyto: email })
    });
    if (!response.ok) throw new Error('Submission failed');
    form.reset();
    resetDraft();
    statusLine.textContent = 'Thank you, ' + name + '. Your enquiry has been submitted.';
  } catch {
    statusLine.textContent = 'We could not send your enquiry. Please try again or contact us by email or phone.';
    statusLine.classList.add('error');
  } finally {
    submit.disabled = false;
    submit.textContent = buttonLabel;
  }
});
