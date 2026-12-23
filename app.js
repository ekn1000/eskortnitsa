import { cities, maxPhotoLength, normalizeProfile } from './model.js';
import { demoProfiles } from './demo-profiles.js';

const storageKey = 'eskortnitsa.preview.profile';

const cards = document.querySelector('#cards');
const empty = document.querySelector('#empty');
const resultCount = document.querySelector('#result-count');
const cityFilter = document.querySelector('#city');
const search = document.querySelector('#search');
const profileDialog = document.querySelector('#profile-dialog');
const profileContent = document.querySelector('#profile-content');
const editorDialog = document.querySelector('#editor-dialog');
const editorForm = document.querySelector('#editor-form');
const editorError = document.querySelector('#editor-error');
const fields = editorForm.elements;
const registerButtons = document.querySelectorAll('[data-register]');
const toast = document.querySelector('#toast');
const saveButton = document.querySelector('#save-profile');
const toggleButton = document.querySelector('#toggle-published');

let myProfile = null;
let toastTimer;

function element(tag, className = '', value = '') {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (value) node.textContent = value;
  return node;
}

function notify(message) {
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.hidden = false;
  toastTimer = setTimeout(() => { toast.hidden = true; }, 3400);
}

function cover(profile, eager = false) {
  const container = element('div', 'card-image');
  if (profile.photo || profile.art) {
    const image = element('img');
    image.alt = '';
    image.loading = eager ? 'eager' : 'lazy';
    image.decoding = 'async';
    image.src = profile.photo || `./assets/${profile.art}.webp`;
    container.append(image);
  } else {
    const initial = element('span', 'initial', Array.from(profile.name)[0].toLocaleUpperCase('hy'));
    initial.setAttribute('aria-hidden', 'true');
    container.append(initial);
  }
  if (profile.demo) container.append(element('span', 'demo-badge', 'Օրինակ'));
  return container;
}

function locationLine(city) {
  const line = element('p', 'card-meta');
  const pin = element('span', 'pin');
  pin.setAttribute('aria-hidden', 'true');
  line.append(pin, city);
  return line;
}

function openProfile(profile) {
  const details = element('div', 'dialog-body');
  const heading = element('h2', '', `${profile.name}, ${profile.age}`);
  heading.id = 'profile-title';
  details.append(heading, locationLine(profile.city), element('p', 'profile-bio', profile.bio));

  const address = profile.sampleContact || (profile.contactType === 'email' ? profile.contact : `Telegram · @${profile.contact}`);
  const contact = element('details', 'demo-contact');
  contact.append(element('summary', 'button primary', 'Տեսնել փորձնական կոնտակտը'), element('p', '', address));
  details.append(contact);
  profileContent.replaceChildren(cover(profile, true), details);
  profileDialog.showModal();
}

function card(profile) {
  const article = element('article', 'card');
  const body = element('div', 'card-body');
  const button = element('button', 'button outline', 'Դիտել պրոֆիլը');
  button.type = 'button';
  button.setAttribute('aria-label', `Դիտել ${profile.name} պրոֆիլը`);
  button.addEventListener('click', () => openProfile(profile));
  body.append(element('h3', '', `${profile.name}, ${profile.age}`), locationLine(profile.city), element('p', 'card-bio', profile.bio), button);
  article.append(cover(profile), body);
  return article;
}

function renderDirectory() {
  const needle = search.value.trim().toLocaleLowerCase('hy');
  const profiles = myProfile?.published ? [myProfile, ...demoProfiles] : demoProfiles;
  const filtered = profiles.filter(({ city, name }) =>
    (!cityFilter.value || cityFilter.value === city) && name.toLocaleLowerCase('hy').includes(needle));
  cards.replaceChildren(...filtered.map(card));
  empty.hidden = filtered.length > 0;
  empty.textContent = 'Ոչինչ չի գտնվել։ Փոխիր որոնումը կամ քաղաքը։';
  resultCount.textContent = `${filtered.length} պրոֆիլ`;
}

function renderAccount() {
  for (const button of registerButtons) {
    button.firstChild.textContent = myProfile ? 'Իմ պրոֆիլը ' : 'Ստեղծել պրոֆիլ ';
  }
}

function showError(place, message = '') {
  place.textContent = message;
  place.hidden = !message;
}

function updateContactField() {
  const telegram = fields.contactType.value === 'telegram';
  document.querySelector('#contact-label').textContent = telegram ? 'Telegram-ի անուն' : 'Հրապարակվող էլ․ հասցե';
  fields.contact.placeholder = telegram ? '@username' : 'name@example.com';
  fields.contact.type = telegram ? 'text' : 'email';
}

function openEditor() {
  if (saveButton.disabled) return;
  editorForm.reset();
  showError(editorError);
  document.querySelector('#editor-title').textContent = myProfile ? 'Իմ պրոֆիլը' : 'Ստեղծել պրոֆիլ';
  document.querySelector('#adult-row').hidden = Boolean(myProfile);
  fields.adult.required = !myProfile;
  document.querySelector('#remove-photo-row').hidden = !myProfile?.photo;
  saveButton.textContent = myProfile ? 'Պահպանել' : 'Հրապարակել';
  toggleButton.hidden = !myProfile;
  toggleButton.textContent = myProfile?.published ? 'Թաքցնել պրոֆիլը' : 'Հրապարակել պրոֆիլը';
  if (myProfile) {
    for (const key of ['name', 'age', 'city', 'bio', 'contactType', 'contact']) fields[key].value = myProfile[key];
  }
  updateContactField();
  editorDialog.showModal();
}

async function readPhoto(file) {
  if (!file?.size) return fields.removePhoto.checked ? '' : myProfile?.photo || '';
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 8 * 1024 * 1024) {
    throw new Error('Ընտրիր մինչև 8 ՄԲ չափով JPG, PNG կամ WebP լուսանկար։');
  }
  const bitmap = await createImageBitmap(file).catch(() => { throw new Error('Լուսանկարը չի բացվում։'); });
  const canvas = document.createElement('canvas');
  const scale = Math.min(1, 720 / Math.max(bitmap.width, bitmap.height));
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext('2d', { alpha: false });
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  for (const quality of [.84, .66, .48]) {
    const photo = canvas.toDataURL('image/jpeg', quality);
    if (photo.length <= maxPhotoLength) return photo;
  }
  throw new Error('Լուսանկարը շատ մեծ է։ Ընտրիր ավելի փոքր լուսանկար։');
}

function savePreview(profile) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(profile));
  } catch {
    throw new Error('Դիտարկիչում պրոֆիլը պահպանել չհաջողվեց։');
  }
  myProfile = profile;
}

async function updatePreview(work) {
  const controls = [saveButton, toggleButton];
  controls.forEach(control => { control.disabled = true; });
  showError(editorError);
  try {
    const message = await work();
    editorDialog.close();
    renderAccount();
    renderDirectory();
    notify(message);
  } catch (error) {
    showError(editorError, error.message);
  } finally {
    controls.forEach(control => { control.disabled = false; });
  }
}

editorForm.addEventListener('submit', event => {
  event.preventDefault();
  updatePreview(async () => {
    const inputs = new FormData(editorForm);
    const profile = normalizeProfile({ ...Object.fromEntries(inputs), photo: await readPhoto(inputs.get('photo')) });
    savePreview({ ...profile, published: myProfile?.published ?? true });
    return 'Պրոֆիլը պահպանվեց։';
  });
});

toggleButton.addEventListener('click', () => {
  updatePreview(() => {
    const published = !myProfile.published;
    savePreview({ ...myProfile, published });
    return published ? 'Պրոֆիլը հրապարակվեց։' : 'Պրոֆիլը թաքցվեց։';
  });
});

for (const city of cities) {
  cityFilter.add(new Option(city, city));
  fields.city.add(new Option(city, city));
}
search.addEventListener('input', renderDirectory);
cityFilter.addEventListener('change', renderDirectory);
fields.contactType.addEventListener('change', updateContactField);
registerButtons.forEach(button => button.addEventListener('click', openEditor));

try {
  const stored = JSON.parse(localStorage.getItem(storageKey));
  if (stored) myProfile = { ...normalizeProfile(stored), published: stored.published === true };
} catch {
  // The sample directory remains usable if browser storage is unavailable or invalid.
}
renderAccount();
renderDirectory();
