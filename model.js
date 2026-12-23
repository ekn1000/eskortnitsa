export const cities = ['Երևան', 'Գյումրի', 'Վանաձոր', 'Աբովյան', 'Արմավիր', 'Հրազդան', 'Կապան', 'Այլ քաղաք'];

export const maxPhotoLength = 245000;
export const emailPattern = /^[A-Z0-9.!#$%&'*+/=_^~-]+@[A-Z0-9-]+(?:\.[A-Z0-9-]+)+$/i;
const telegramPattern = /^[A-Za-z][A-Za-z0-9_]{4,31}$/;
const jpegPattern = /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/;

function cleanText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

export function normalizeEmail(value) {
  const email = cleanText(value).toLowerCase();
  return email.length <= 160 && emailPattern.test(email) ? email : '';
}

export function normalizeProfile(input) {
  const name = cleanText(input.name);
  const age = Number(input.age);
  const city = input.city;
  const bio = cleanText(input.bio);
  const contactType = input.contactType;
  const contact = contactType === 'telegram' ? cleanText(input.contact).replace(/^@/, '') : normalizeEmail(input.contact);
  const photo = cleanText(input.photo);

  if (name.length < 2 || name.length > 40) throw new Error('Անունը պետք է լինի 2–40 նիշ։');
  if (!Number.isInteger(age) || age < 18 || age > 100) throw new Error('Նշիր տարիքը՝ 18-ից 100։');
  if (!cities.includes(city)) throw new Error('Ընտրիր քաղաքը։');
  if (bio.length < 12 || bio.length > 340) throw new Error('Նկարագրությունը պետք է լինի 12–340 նիշ։');
  if (contactType === 'telegram') {
    if (!telegramPattern.test(contact)) throw new Error('Մուտքագրիր Telegram-ի վավեր username։');
  } else if (contactType !== 'email' || !contact) {
    throw new Error('Մուտքագրիր վավեր էլ․ հասցե։');
  }
  if (photo && (photo.length > maxPhotoLength || !jpegPattern.test(photo))) {
    throw new Error('Լուսանկարը չհաջողվեց պահպանել։ Ընտրիր մեկ ուրիշ լուսանկար։');
  }

  return { name, age, city, bio, contactType, contact, photo };
}

export function contactLink({ contactType, contact }) {
  if (contactType === 'telegram' && telegramPattern.test(contact)) return `https://t.me/${contact}`;
  if (contactType === 'email' && normalizeEmail(contact)) return `mailto:${encodeURIComponent(contact).replace('%40', '@')}`;
  return '';
}
