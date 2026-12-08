// Site-visit / enquiry / booking request. No server: the details become a
// ready WhatsApp message to the sales number, so we never store anyone's data.
import { CONTACT, PROJECT } from './data.js';

const PURPOSES = Object.freeze({
  visit: 'Site Visit',
  enquiry: 'Enquiry',
  booking: 'Booking',
});
const NAME_MIN = 2;
const NAME_MAX = 40;
const MAX_DAYS_AHEAD = 90;
const DAY_MS = 86_400_000;
const NAME_RE = /^[\p{L} .'-]+$/u;
const MOBILE_RE = /^[6-9]\d{9}$/;

const isoDate = (d) => {
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
};

/** Indian mobile number: drops spaces, dashes, a leading +91 / 91 / 0. */
export function cleanMobile(raw) {
  const digits = String(raw).replace(/\D/g, '');
  const local = digits.length === 12 && digits.startsWith('91') ? digits.slice(2)
    : digits.length === 11 && digits.startsWith('0') ? digits.slice(1)
    : digits;
  return MOBILE_RE.test(local) ? local : null;
}

/** Returns { value } or { error } for each field. */
export function validateEnquiry({ name, mobile, date, purpose }, today = new Date()) {
  const errors = {};
  const cleanName = String(name).trim().replace(/\s+/g, ' ');
  if (cleanName.length < NAME_MIN || cleanName.length > NAME_MAX || !NAME_RE.test(cleanName)) {
    errors.name = 'Please enter your name.';
  }
  const cleanNumber = cleanMobile(mobile);
  if (!cleanNumber) errors.mobile = 'Enter a 10-digit mobile number.';
  const min = isoDate(today);
  const max = isoDate(new Date(today.getTime() + MAX_DAYS_AHEAD * DAY_MS));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < min || date > max) {
    errors.date = 'Pick a date from today onwards.';
  }
  if (!PURPOSES[purpose]) errors.purpose = 'Choose one option.';
  return Object.keys(errors).length
    ? { errors }
    : { value: { name: cleanName, mobile: cleanNumber, date, purpose } };
}

const prettyDate = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', {
  weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
});

export function enquiryMessage({ name, mobile, date, purpose }, flat) {
  const project = `${PROJECT.name} ${PROJECT.nameItalic}`;
  const flatLine = flat ? ` for Flat ${flat.id} (Flat ${flat.wing}, ${flat.type})` : '';
  return [
    `Namaste, I'm ${name}.`,
    `${PURPOSES[purpose]} request at ${project}${flatLine}.`,
    `Preferred date: ${prettyDate(date)}`,
    `My number: ${mobile}`,
  ].join('\n');
}

export const whatsappUrl = (text) =>
  `https://wa.me/${CONTACT.whatsapp}?text=${encodeURIComponent(text)}`;

/**
 * Wires the #enquiry dialog. getFlat() gives the flat being viewed (or null).
 * @returns {{ open(purpose?: string): void }}
 */
export function createEnquiry({ getFlat }) {
  const dialog = document.getElementById('enquiry');
  const form = document.getElementById('enquiryForm');
  const flatLine = document.getElementById('enquiryFlat');
  const dateInput = form.elements.date;

  // Keys typed in the form (Esc too) must not walk the camera or leave the tour.
  for (const type of ['keydown', 'keyup']) {
    dialog.addEventListener(type, (e) => e.stopPropagation());
  }
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
  document.getElementById('enquiryClose').addEventListener('click', () => dialog.close());
  document.getElementById('enquiryCall').href = `tel:${CONTACT.phone}`;

  const showErrors = (errors = {}) => {
    for (const field of ['name', 'mobile', 'date']) {
      const input = form.elements[field];
      const msg = form.querySelector(`[data-error="${field}"]`);
      msg.textContent = errors[field] ?? '';
      input.setAttribute('aria-invalid', String(Boolean(errors[field])));
    }
  };

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    const result = validateEnquiry(data);
    showErrors(result.errors);
    if (result.errors) {
      form.querySelector('[aria-invalid="true"]')?.focus();
      return;
    }
    window.open(whatsappUrl(enquiryMessage(result.value, getFlat())), '_blank', 'noopener');
    dialog.close();
  });

  return {
    open(purpose = 'visit') {
      const flat = getFlat();
      flatLine.textContent = flat
        ? `Flat ${flat.id} · Flat ${flat.wing} · ${flat.type}`
        : `${PROJECT.name} ${PROJECT.nameItalic} · any flat`;
      const today = new Date();
      dateInput.min = isoDate(today);
      dateInput.max = isoDate(new Date(today.getTime() + MAX_DAYS_AHEAD * DAY_MS));
      if (!dateInput.value || dateInput.value < dateInput.min) {
        dateInput.value = isoDate(new Date(today.getTime() + DAY_MS));
      }
      form.elements.purpose.value = PURPOSES[purpose] ? purpose : 'visit';
      showErrors();
      document.activeElement?.blur();
      dialog.showModal();
      form.elements.name.focus();
    },
  };
}
