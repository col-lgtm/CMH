import { cp, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

const originalOrigin = 'https://cunliffe-hall-chorley.pages.dev';
const siteOrigin = new URL(process.env.SITE_ORIGIN || 'https://www.cunliffehall.co.uk');
if (siteOrigin.protocol !== 'https:' || siteOrigin.href !== siteOrigin.origin + '/') {
  throw new Error('SITE_ORIGIN must be an HTTPS origin without a path.');
}
// Search engines may list the site unless SITE_INDEXABLE is set to false.
const allowIndexing = process.env.SITE_INDEXABLE !== 'false';
const details = JSON.parse(await readFile('details.json', 'utf8'));
let bookingEmail = (details.booking_email || process.env.BOOKING_EMAIL || '').trim();
if (bookingEmail && !/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(bookingEmail)) {
  console.warn(`Ignored booking email "${bookingEmail}": it is not a valid address.`);
  bookingEmail = '';
}

const escapeHtml = (value) => String(value).replace(/[&<>"']/g, character =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]
);
const loadJson = async (path) => JSON.parse(await readFile(path, 'utf8'));
const dateFormat = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'long',
  timeZone: 'UTC',
});
const cleanPhoto = (photo, fallback) =>
  typeof photo === 'string' && photo.startsWith('/assets/') && !photo.includes('..') ? photo : fallback;
const cleanLink = (link) => {
  try {
    const url = new URL((link || '').trim());
    return ['https:', 'http:'].includes(url.protocol) ? url.href : '';
  } catch { return ''; }
};

// One bad listing is skipped with a warning, so it never stops the site publishing.
const eventFiles = (await readdir('events')).filter(name => name.endsWith('.json'));
const events = [];
for (const name of eventFiles) {
  try {
    const event = await loadJson(join('events', name));
    if (!event.title?.trim() || !/^\d{4}-\d{2}-\d{2}/.test(event.date) || Number.isNaN(Date.parse(event.date))) {
      throw new Error('it needs a name and a valid date');
    }
    events.push(event);
  } catch (error) { console.warn(`Skipped event ${name}: ${error.message}`); }
}
const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/London' }).format(new Date());
const upcoming = events.filter(event => event.date.slice(0, 10) >= today)
  .sort((a, b) => a.date.localeCompare(b.date));

function renderEvent(event) {
  const date = event.date.slice(0, 10);
  const photo = cleanPhoto(event.photo, '');
  const link = cleanLink(event.tickets);
  const facts = [event.time, event.price].filter(Boolean).map(fact => `<span>${escapeHtml(fact)}</span>`).join('');
  return `<article class="event" data-date="${date}">${photo ? `<img src="${escapeHtml(photo)}" alt="" loading="lazy">` : ''}
    <div><p class="event-when"><time datetime="${date}">${dateFormat.format(new Date(date))}</time>${facts}</p>
    <h3>${escapeHtml(event.title)}</h3><p>${escapeHtml(event.details || '')}</p>
    ${link ? `<a class="btn btn-primary" href="${escapeHtml(link)}">Get tickets</a>` : ''}</div></article>`;
}
const eventSchema = () => JSON.stringify(upcoming.map(event => ({
  '@context': 'https://schema.org', '@type': 'Event', name: event.title, startDate: event.date.slice(0, 10),
  ...(event.details ? { description: event.details } : {}),
  ...(cleanPhoto(event.photo, '') ? { image: originalOrigin + event.photo } : {}),
  ...(cleanLink(event.tickets) ? { url: cleanLink(event.tickets) } : {}),
  location: { '@type': 'Place', name: 'Cunliffe Hall', address: 'Cunliffe Street, Chorley, Lancashire PR7 2BE' },
}))).replaceAll('<', '\\u003c');
const gallery = (await loadJson('gallery.json')).photos || [];
const lodges = (await loadJson('lodges.json')).lodges || [];
const galleryHtml = gallery.filter(item => cleanPhoto(item.photo, '')).map(item =>
  `<figure class="gallery-item"><img src="${escapeHtml(item.photo)}" alt="${escapeHtml(item.caption || '')}" loading="lazy"><figcaption>${escapeHtml(item.caption || '')}</figcaption></figure>`).join('');
const lodgesHtml = lodges.filter(item => item.name).map(item =>
  `<li>${escapeHtml(item.name)}<span>No. ${escapeHtml(item.number || '')}</span></li>`).join('');

await mkdir('dist', { recursive: true });
const templates = await loadJson('templates.json');
for (const [sourceFile, route] of Object.entries(templates)) {
  const destination = join('dist', route);
  await mkdir(dirname(destination), { recursive: true });
  await cp(sourceFile, destination);
}
await cp('media', join('dist', 'assets'), { recursive: true });
const contentFiles = (await readdir('.')).filter(name => name.startsWith('page-') && name.endsWith('.json'));
for (const file of contentFiles) {
  const key = file.slice(5, -5);
  const pagePath = join('dist', key === 'index' ? '' : key, 'index.html');
  const fields = await loadJson(file);
  const template = await readFile(pagePath, 'utf8');
  const page = template.replace(/\{\{(\w+)\}\}/g, (token, name) => {
    if (name === 'photo') return escapeHtml(cleanPhoto(fields.photo, '/assets/room-blue.webp'));
    if (!fields[name]) console.warn(`${file}: "${name}" is blank.`);
    return escapeHtml(fields[name] || '');
  }).replace(/<!-- events -->([\s\S]*?)<!-- \/events -->/, (_, empty) => upcoming.length
    ? `<div class="events">${upcoming.map(renderEvent).join('')}</div><div class="no-events" hidden>${empty}</div><script type="application/ld+json">${eventSchema()}</script>`
    : empty)
    .replace('<!-- gallery -->', () => galleryHtml)
    .replace('<!-- lodges -->', () => lodgesHtml);
  await writeFile(pagePath, page);
}

const enquiryPath = join('dist', 'enquire', 'index.html');
let enquiry = await readFile(enquiryPath, 'utf8');
if (bookingEmail) {
  enquiry = enquiry
    .replace('class="builder"', `class="builder" data-recipient="${escapeHtml(bookingEmail)}"`)
    .replace('Copy message</button>', 'Email the hall</button>');
}
await writeFile(enquiryPath, enquiry);

const phone = (details.phone || '01257 270940').trim();
const phoneLink = '+44' + phone.replace(/\D/g, '').replace(/^(44|0)/, '');
const facebook = cleanLink(details.facebook) || 'https://www.facebook.com/CunliffeHallChorley/';
const notice = details.notice?.trim() ? `<p class="notice-bar" role="status">${escapeHtml(details.notice.trim())}</p>` : '';
for (const item of await readdir('dist', { recursive: true, withFileTypes: true })) {
  if (!item.isFile() || !/\.(html|xml|txt)$/.test(item.name)) continue;
  const path = join(item.parentPath, item.name);
  const original = await readFile(path, 'utf8');
  const output = original.replaceAll(originalOrigin, siteOrigin.origin)
    .replaceAll('https://www.facebook.com/CunliffeHallChorley/', () => escapeHtml(facebook))
    .replaceAll('+441257270940', () => phoneLink).replaceAll('01257 270940', () => escapeHtml(phone))
    .replace('<header class="site-header">', () => notice + '<header class="site-header">');
  await writeFile(path, allowIndexing && !/dist\/(404\.html|privacy)/.test(path)
    ? output.replace('content="noindex"', 'content="index,follow,max-image-preview:large"') : output);
}

await writeFile('dist/_headers', allowIndexing ? '' : '/*\n  X-Robots-Tag: noindex\n');

// Addresses from the hall's previous website.
await writeFile('dist/_redirects', `/history/* /freemasonry/ 301
/freemasonry-in-chorley/* /freemasonry/ 301
/chorley-masonic/* /freemasonry/ 301
/weddings/* /celebrations/ 301
/venue-in-chorley-lancashire/* /venue-hire/ 301
/corporate-events/* /meetings/ 301
/news/* /whats-on/ 301
/category/* /whats-on/ 301
/tag/* /whats-on/ 301
/contact/* /enquire/ 301
/contact-us/* /enquire/ 301
`);
