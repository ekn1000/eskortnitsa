import { cities, contactLink, maxPhotoLength, normalizeProfile } from './model.js';

const preview = document.querySelector('meta[name="eskortnitsa-mode"]').content === 'preview';
const storageKey = 'eskortnitsa.preview.profile';
const demoProfiles = [
  { id: 'demo-1', name: 'Մարի', age: 25, city: 'Երևան', bio: 'Սիրում եմ երկար զրույցներ, ջազ ու քաղաքի երեկոյան լույսերը։', art: 'candlelight', demo: true },
  { id: 'demo-2', name: 'Անահիտ', age: 28, city: 'Գյումրի', bio: 'Գնահատում եմ լավ հումորը, հանգիստ միջավայրն ու հետաքրքիր մարդկանց։', art: 'flowers', demo: true },
  { id: 'demo-3', name: 'Լիլիթ', age: 24, city: 'Երևան', bio: 'Նոր ծանոթություններ, սուրճ ու զբոսանք քաղաքի սիրելի փողոցներով։', art: 'amber', demo: true },
];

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
const loginDialog = document.querySelector('#login-dialog');
const loginForm = document.querySelector('#login-form');
const loginError = document.querySelector('#login-error');
const accountButton = document.querySelector('[data-account]');
const registerButtons = document.querySelectorAll('[data-register]');
const toast = document.querySelector('#toast');
const signupFields = document.querySelector('#signup-fields');
const saveButton = document.querySelector('#save-profile');
const toggleButton = document.querySelector('#toggle-published');
const signoutButton = document.querySelector('#signout');

let profiles = [];
let myProfile = null;
let directoryError = '';
let toastTimer;

function element(tag, className = '', value = '') {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (value) node.textContent = value;
  return node;
}

async function request(path, method = 'GET', body) {
  const response = await fetch(`./api/${path}`, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).catch(() => { throw new Error('Կապի խնդիր։ Փորձիր նորից։'); });
  const data = await response.json().catch(() => { throw new Error('Սերվերն այժմ հասանելի չէ։'); });
  if (!response.ok) throw new Error(data.error || 'Գործողությունը չհաջողվեց։');
  return data;
}

function notify(message) {
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.hidden = false;
  toastTimer = setTimeout(() => { toast.hidden = true; }, 3400);
}

function cover(profile) {
  const container = element('div', 'card-image');
  if (profile.photo || profile.art) {
    const image = element('img');
    image.alt = '';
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

  const href = contactLink(profile);
  if (href && !profile.demo) {
    const action = element('a', 'button primary', profile.contactType === 'email' ? 'Գրել էլ․ նամակ' : 'Գրել Telegram-ով');
    action.href = href;
    if (profile.contactType === 'telegram') {
      action.target = '_blank';
      action.rel = 'noopener noreferrer';
    }
    details.append(action);
  } else {
    details.append(element('p', 'field-note', 'Սա օրինակ է։ Կոնտակտ չկա։'));
  }
  profileContent.replaceChildren(cover(profile), details);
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
  const filtered = profiles.filter(({ city, name }) =>
    (!cityFilter.value || cityFilter.value === city) && name.toLocaleLowerCase('hy').includes(needle));
  cards.replaceChildren(...filtered.map(card));
  empty.hidden = filtered.length > 0;
  empty.textContent = directoryError || (profiles.length > 0 ? 'Ոչինչ չի գտնվել։ Փոխիր որոնումը կամ քաղաքը։' : 'Դեռ հրապարակված պրոֆիլներ չկան։');
  resultCount.textContent = directoryError || `Գտնվել է ${filtered.length} պրոֆիլ։`;
}

function renderAccount() {
  accountButton.hidden = preview || Boolean(myProfile);
  for (const button of registerButtons) {
    button.firstChild.textContent = myProfile ? 'Իմ պրոֆիլը ' : 'Ստեղծել պրոֆիլ ';
  }
}

async function refreshDirectory() {
  directoryError = '';
  try {
    if (preview) profiles = [...(myProfile?.published ? [myProfile] : []), ...demoProfiles];
    else ({ profiles } = await request('profiles'));
  } catch (error) {
    directoryError = error.message;
  }
  renderDirectory();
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
  signupFields.hidden = preview || Boolean(myProfile);
  fields.email.required = fields.password.required = !signupFields.hidden;
  document.querySelector('#adult-row').hidden = Boolean(myProfile);
  fields.adult.required = !myProfile;
  document.querySelector('#remove-photo-row').hidden = !myProfile?.photo;
  saveButton.textContent = myProfile ? 'Պահպանել' : 'Հրապարակել';
  toggleButton.hidden = !myProfile;
  toggleButton.textContent = myProfile?.published ? 'Թաքցնել պրոֆիլը' : 'Հրապարակել պրոֆիլը';
  signoutButton.hidden = preview || !myProfile;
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

async function runForm(button, message, work) {
  const controls = button.form === editorForm ? [saveButton, toggleButton, signoutButton] : [button];
  controls.forEach(control => { control.disabled = true; });
  showError(message);
  try {
    await work();
  } catch (error) {
    showError(message, error.message);
  } finally {
    controls.forEach(control => { control.disabled = false; });
  }
}

editorForm.addEventListener('submit', event => {
  event.preventDefault();
  runForm(saveButton, editorError, async () => {
    const inputs = new FormData(editorForm);
    const profile = normalizeProfile({ ...Object.fromEntries(inputs), photo: await readPhoto(inputs.get('photo')) });
    if (preview) {
      savePreview({ ...profile, id: 'local-profile', published: myProfile?.published ?? true });
    } else if (myProfile) {
      ({ profile: myProfile } = await request('profile', 'PUT', profile));
    } else {
      ({ profile: myProfile } = await request('register', 'POST', {
        profile, email: inputs.get('email'), password: inputs.get('password'), adult: fields.adult.checked,
      }));
    }
    editorDialog.close();
    renderAccount();
    await refreshDirectory();
    notify('Պրոֆիլը պահպանվեց։');
  });
});

toggleButton.addEventListener('click', () => {
  runForm(toggleButton, editorError, async () => {
    if (!myProfile) return;
    const published = !myProfile.published;
    if (preview) savePreview({ ...myProfile, published });
    else ({ profile: myProfile } = await request('visibility', 'PUT', { published }));
    editorDialog.close();
    await refreshDirectory();
    notify(published ? 'Պրոֆիլը հրապարակվեց։' : 'Պրոֆիլը թաքցվեց։');
  });
});

accountButton.addEventListener('click', () => {
  loginForm.reset();
  showError(loginError);
  loginDialog.showModal();
});

loginForm.addEventListener('submit', event => {
  event.preventDefault();
  runForm(loginForm.querySelector('button'), loginError, async () => {
    ({ profile: myProfile } = await request('login', 'POST', Object.fromEntries(new FormData(loginForm))));
    loginDialog.close();
    loginForm.reset();
    renderAccount();
    openEditor();
  });
});

signoutButton.addEventListener('click', () => {
  runForm(signoutButton, editorError, async () => {
    await request('logout', 'POST', {});
    myProfile = null;
    editorDialog.close();
    renderAccount();
    notify('Դուրս եկար հաշվից։');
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
editorDialog.addEventListener('close', () => { fields.password.value = ''; });

if (preview) {
  document.querySelector('#preview-notice').hidden = false;
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey));
    if (stored) myProfile = { ...normalizeProfile(stored), id: 'local-profile', published: stored.published === true };
  } catch {
    // The sample directory remains usable if browser storage is unavailable or invalid.
  }
  renderAccount();
  await refreshDirectory();
} else {
  await Promise.all([
    refreshDirectory(),
    request('session').then(data => { myProfile = data.profile; }).catch(() => {}).finally(renderAccount),
  ]);
}
