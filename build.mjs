import { cp, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

const originalOrigin = 'https://cunliffe-hall-chorley.fenicro.chatgpt.site';
const siteOrigin = new URL(process.env.SITE_ORIGIN || process.env.CF_PAGES_URL || originalOrigin);
if (siteOrigin.protocol !== 'https:' || siteOrigin.href !== siteOrigin.origin + '/') {
  throw new Error('SITE_ORIGIN must be an HTTPS origin without a path.');
}
const allowIndexing = process.env.SITE_INDEXABLE === 'true' &&
  Boolean(process.env.SITE_ORIGIN) && siteOrigin.hostname !== new URL(originalOrigin).hostname;
const bookingEmail = process.env.BOOKING_EMAIL?.trim() || '';
if (bookingEmail && !/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(bookingEmail)) {
  throw new Error('BOOKING_EMAIL must be one email address.');
}

const escapeHtml = (value) => String(value).replace(/[&<>"']/g, character =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]
);
const loadJson = async (path) => JSON.parse(await readFile(path, 'utf8'));
const dateFormat = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'long',
  timeZone: 'UTC',
});
const eventFiles = (await readdir('events')).filter(name => name.endsWith('.json'));
const events = await Promise.all(eventFiles.map(name => loadJson(join('events', name))));
const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/London' }).format(new Date());
const upcoming = events.filter(event => {
  if (!/^\d{4}-\d{2}-\d{2}(?:T.*)?$/.test(event.date) ||
      Number.isNaN(Date.parse(event.date)) || !event.title?.trim()) {
    throw new Error('Every event needs a title and a valid date.');
  }
  return event.date.slice(0, 10) >= today;
}).sort((a, b) => a.date.localeCompare(b.date));

function renderEvent(event) {
  const date = event.date.slice(0, 10);
  let ticketLink = '';
  if (event.tickets?.trim()) {
    const tickets = new URL(event.tickets.trim());
    if (!['https:', 'http:'].includes(tickets.protocol)) {
      throw new Error('Event ticket links must use HTTP or HTTPS.');
    }
    ticketLink = `<a class="text-link" href="${escapeHtml(tickets.href)}">Tickets</a>`;
  }
  return `<article class="info-card reveal"><h3>${escapeHtml(event.title)}</h3>
    <p><time datetime="${date}">${dateFormat.format(new Date(date))}</time></p>
    <p>${escapeHtml(event.details || '')}</p>${ticketLink}</article>`;
}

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
    if (!Object.hasOwn(fields, name)) throw new Error(`Missing ${name} in ${file}`);
    if (name === 'photo' && (!fields.photo.startsWith('/assets/') || fields.photo.includes('..'))) {
      throw new Error(`Invalid photo path in ${file}`);
    }
    return escapeHtml(fields[name]);
  }).replace(/<!-- events -->([\s\S]*?)<!-- \/events -->/, (_, empty) => upcoming.length
    ? `<div class="cards">${upcoming.map(renderEvent).join('')}</div>`
    : empty);
  await writeFile(pagePath, page);
}

const enquiryPath = join('dist', 'enquire', 'index.html');
let enquiry = await readFile(enquiryPath, 'utf8');
if (bookingEmail) {
  enquiry = enquiry
    .replace('id="enquiry-form"', `id="enquiry-form" data-recipient="${escapeHtml(bookingEmail)}"`)
    .replace('This draft prepares the details in your email app. The venue’s chosen booking inbox must be connected before public launch.', 'This opens your email app with the enquiry addressed to the hall. Send the email from your app to complete the enquiry.');
} else {
  enquiry = enquiry.replace(/<form id="enquiry-form">[\s\S]*?<\/form>/,
    '<p>Please call the hall or message us on Facebook to check availability.</p><p><a class="btn btn-primary" href="tel:+441257270940">Call 01257 270940</a></p>');
}
await writeFile(enquiryPath, enquiry);

const scriptPath = join('dist', 'assets', 'site.js');
const script = (await readFile(scriptPath, 'utf8'))
  .replace("data.get('occasion')", "data.get('Occasion')")
  .replace('Your enquiry has been prepared. Your email app will open so you can choose where to send it.',
    'Your enquiry is ready. Send it from your email app to complete the enquiry.')
  .replace('mailto:?subject=', 'mailto:${encodeURI(enquiryForm.dataset.recipient)}?subject=');
await writeFile(scriptPath, script);

for (const item of await readdir('dist', { recursive: true, withFileTypes: true })) {
  if (!item.isFile() || !/\.(html|xml|txt)$/.test(item.name)) continue;
  const path = join(item.parentPath, item.name);
  const original = await readFile(path, 'utf8');
  const output = original.replaceAll(originalOrigin, siteOrigin.origin);
  await writeFile(path, allowIndexing ? output : output.replace('<head>', '<head><meta name="robots" content="noindex">'));
}

await writeFile('dist/_headers', allowIndexing ? '' : '/*\n  X-Robots-Tag: noindex\n');
