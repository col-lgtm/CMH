import { existsSync, readFileSync } from 'node:fs';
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

// Reads a photo's width and height, so pages do not jump about while photos load.
function photoSize(photo) {
  try {
    const b = readFileSync(join('media', photo.replace('/assets/', '')));
    if (b.toString('latin1', 1, 4) === 'PNG') return [b.readUInt32BE(16), b.readUInt32BE(20)];
    if (b.toString('latin1', 8, 12) === 'WEBP') {
      const kind = b.toString('latin1', 12, 16);
      if (kind === 'VP8X') return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
      if (kind === 'VP8L') { const n = b.readUInt32LE(21); return [(n & 0x3fff) + 1, ((n >>> 14) & 0x3fff) + 1]; }
      return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
    }
  } catch { /* fall through: the photo still shows without its size */ }
  return null;
}
const sizeAttributes = (photo) => {
  const size = photoSize(photo);
  return size ? ` width="${size[0]}" height="${size[1]}"` : '';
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
  return `<article class="event" data-date="${date}">${photo ? `<img src="${escapeHtml(photo)}" alt="${escapeHtml(event.title)} at Cunliffe Hall, Chorley"${sizeAttributes(photo)} loading="lazy">` : ''}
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
const reviews = await loadJson('reviews.json');
const googleListing = 'https://www.google.com/maps/search/?api=1&amp;query=Cunliffe+Hall+Chorley&amp;query_place_id=ChIJF9K3eUQMe0gRIAxw3Kg5YYc';
// Every quote shows on the homepage. A page named in a review shows that review only.
function reviewsHtml(key) {
  const chosen = (reviews.reviews || []).filter(item => item.quote?.trim() && (key === 'index' || item.page === key));
  if (!chosen.length) return '';
  const rating = reviews.rating && reviews.count
    ? `<p class="lead">Rated ${escapeHtml(reviews.rating)} out of 5 from ${escapeHtml(reviews.count)} Google reviews${reviews.checked ? ` (${escapeHtml(reviews.checked)})` : ''}.</p>` : '';
  return `<section class="section${key === 'index' ? ' tint' : ''}"><div class="container"><div class="section-title"><h2>What people say</h2>${rating}</div><div class="cards">${chosen.map(item =>
    `<figure class="review"><blockquote>“${escapeHtml(item.quote.trim())}”</blockquote><figcaption>${escapeHtml(item.event || '')}<span>From a Google review</span></figcaption></figure>`).join('')}</div><a class="text-link" href="${googleListing}" rel="noopener">Read all the reviews on Google</a></div></section>`;
}
const lodges = (await loadJson('lodges.json')).lodges || [];
const galleryHtml = gallery.filter(item => cleanPhoto(item.photo, '')).map(item =>
  `<figure class="gallery-item"><img src="${escapeHtml(item.photo)}" alt="${escapeHtml(item.alt || item.caption || '')}"${sizeAttributes(item.photo)} loading="lazy"><figcaption>${escapeHtml(item.caption || '')}</figcaption></figure>`).join('');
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
    if (name === 'photo') return escapeHtml(cleanPhoto(fields.photo, '/assets/function-room-hire-chorley-blue-lighting.webp'));
    if (!fields[name]) console.warn(`${file}: "${name}" is blank.`);
    return escapeHtml(fields[name] || '');
  }).replace(/<!-- events -->([\s\S]*?)<!-- \/events -->/, (_, empty) => upcoming.length
    ? `<div class="events">${upcoming.map(renderEvent).join('')}</div><div class="no-events" hidden>${empty}</div><script type="application/ld+json">${eventSchema()}</script>`
    : empty)
    .replace('<!-- gallery -->', () => galleryHtml)
    .replace('<!-- lodges -->', () => lodgesHtml)
    .replace('<!-- reviews -->', () => reviewsHtml(key));
  await writeFile(pagePath, page);
}

// Snow can be turned off in Pages CMS. The script only shows it from 1 December to 6 January.
if (details.snow !== false) for (const [path, hero] of [['index.html', 'light-hero'], ['christmas-party-venue-chorley/index.html', 'page-hero']]) {
  const page = await readFile(join('dist', path), 'utf8');
  await writeFile(join('dist', path), page.replace(`<section class="${hero}">`, `<section class="${hero}" data-snow>`));
}

const enquiryPath = join('dist', 'enquire', 'index.html');
let enquiry = await readFile(enquiryPath, 'utf8');
if (bookingEmail) {
  enquiry = enquiry
    .replace('class="builder"', `class="builder" data-recipient="${escapeHtml(bookingEmail)}"`)
    .replace('Copy message</button>', 'Email the hall</button>')
    .replace('<!-- email -->', `<a href="mailto:${escapeHtml(bookingEmail)}"><small>Email</small>${escapeHtml(bookingEmail)}</a>`)
    .replace('fill this in and we’ll word the message for you.', 'fill this in and we’ll write the email for you to send.')
    .replace(/or send a ready-written message on Facebook\./g, 'or email us with your date.');
}
await writeFile(enquiryPath, enquiry);

const phone = (details.phone || '01257 270940').trim();
const phoneLink = '+44' + phone.replace(/\D/g, '').replace(/^(44|0)/, '');
const facebook = cleanLink(details.facebook) || 'https://www.facebook.com/CunliffeHallChorley/';
const noticeLink = /^\/[a-z0-9/-]*$/.test(details.notice_link?.trim() || '')
  ? ` <a href="${details.notice_link.trim()}">${details.notice_link.trim() === '/enquire/' ? 'Check your date' : 'Find out more'}</a>` : '';
const notice = details.notice?.trim() ? `<p class="notice-bar" role="status">${escapeHtml(details.notice.trim())}${noticeLink}</p>` : '';
for (const item of await readdir('dist', { recursive: true, withFileTypes: true })) {
  if (!item.isFile() || !/\.(html|xml|txt)$/.test(item.name)) continue;
  const path = join(item.parentPath, item.name);
  const original = await readFile(path, 'utf8');
  const withEmail = !bookingEmail ? original : original
    .replaceAll('<li><a href="tel:+441257270940">01257 270940</a></li>', `<li><a href="tel:+441257270940">01257 270940</a></li><li><a href="mailto:${escapeHtml(bookingEmail)}">${escapeHtml(bookingEmail)}</a></li>`)
    .replaceAll('"telephone": "+441257270940"', `"telephone": "+441257270940", "email": "${bookingEmail}"`)
    .replace('- Phone: 01257 270940', `- Phone: 01257 270940\n- Email: ${bookingEmail}`)
    .replace('For questions about your information, call 01257 270940 or write to', `For questions about your information, call 01257 270940, email ${escapeHtml(bookingEmail)} or write to`)
    .replaceAll('Call 01257 270940 or use the Check a date page.', `Call 01257 270940, email ${bookingEmail} or use the Check a date page.`);
  const output = withEmail.replaceAll(originalOrigin, siteOrigin.origin)
    .replaceAll('https://www.facebook.com/CunliffeHallChorley/', () => escapeHtml(facebook))
    .replaceAll('+441257270940', () => phoneLink).replaceAll('01257 270940', () => escapeHtml(phone))
    .replace('<header class="site-header">', () => (path.includes('wakes-') ? '' : notice) + '<header class="site-header">'); // no banner on the page for wakes
  await writeFile(path, allowIndexing && !/dist\/(404\.html|privacy|click)/.test(path)
    ? output.replace('content="noindex"', 'content="index,follow,max-image-preview:large"') : output);
}

// Phones get the 800px copy of a photo where media holds one (name-800.webp).
const sitemapPhotos = {};
for (const route of Object.values(templates).filter(route => route.endsWith('.html'))) {
  const path = join('dist', route);
  const page = (await readFile(path, 'utf8')).replace(/<img[^>]*>/g, tag => {
    const src = tag.match(/ src="\/assets\/([\w-]+)\.webp"/)?.[1];
    if (!src || tag.includes('srcset=') || src.endsWith('-800') || !existsSync(`media/${src}-800.webp`)) return tag;
    const sizes = tag.includes('class="shot') ? '100vw' : '(max-width:760px) 100vw,50vw';
    return tag.replace(' src=', ` srcset="/assets/${src}-800.webp 800w,/assets/${src}.webp ${photoSize(`/assets/${src}.webp`)[0]}w" sizes="${sizes}" src=`);
  });
  await writeFile(path, page);
  sitemapPhotos['/' + route.replace(/index\.html$/, '')] = [...new Set([...page.matchAll(/<img[^>]* src="(\/assets\/[^"]+\.(?:webp|jpe?g|png))"/g)].map(match => match[1].replace('-800.webp', '.webp')))];
}
const sitemap = await readFile('dist/sitemap.xml', 'utf8');
await writeFile('dist/sitemap.xml', sitemap.replace(/<loc>([^<]+)<\/loc>(<lastmod>[^<]+<\/lastmod>)?/g, (entry, loc) =>
  entry + (sitemapPhotos[new URL(loc).pathname] || []).map(photo => `<image:image><image:loc>${siteOrigin.origin}${escapeHtml(photo)}</image:loc></image:image>`).join('')));

const caching = ['webp', 'woff2'].map(type => `/assets/*.${type}\n  Cache-Control: public, max-age=604800\n`).join('');
await writeFile('dist/_headers', caching + (allowIndexing ? '' : '/*\n  X-Robots-Tag: noindex\n'));

// Addresses from the hall's previous website, then the old photo names.
await writeFile('dist/_redirects', `/history/* /freemasonry/ 301
/freemasonry-in-chorley/* /freemasonry/ 301
/chorley-masonic/* /freemasonry/ 301
/fine-dining/* /celebrations/ 301
/venue-in-chorley-lancashire/* /venue-hire/ 301
/corporate-events/* /meetings/ 301
/news/* /whats-on/ 301
/category/* /whats-on/ 301
/tag/* /whats-on/ 301
/contact/* /enquire/ 301
/contact-us/* /enquire/ 301
/assets/room-blue.webp /assets/function-room-hire-chorley-blue-lighting.webp 301
/assets/room-blue-800.webp /assets/function-room-hire-chorley-blue-lighting-800.webp 301
/assets/room-purple.webp /assets/party-venue-chorley-purple-lighting.webp 301
/assets/room-purple-800.webp /assets/party-venue-chorley-purple-lighting-800.webp 301
/assets/room-green.webp /assets/function-room-stage-dance-floor-chorley.webp 301
/assets/room-green-800.webp /assets/function-room-stage-dance-floor-chorley-800.webp 301
/assets/room-amber.webp /assets/evening-function-room-chorley-amber-lighting.webp 301
/assets/room-amber-800.webp /assets/evening-function-room-chorley-amber-lighting-800.webp 301
/assets/hall-01.webp /assets/live-band-stage-cunliffe-hall-chorley.webp 301
/assets/hall-01-800.webp /assets/live-band-stage-cunliffe-hall-chorley-800.webp 301
/assets/hall-02.webp /assets/cunliffe-hall-chorley-exterior.webp 301
/assets/hall-02-800.webp /assets/cunliffe-hall-chorley-exterior-800.webp 301
/assets/hall-03.webp /assets/wedding-couple-cunliffe-hall-chorley.webp 301
/assets/hall-03-800.webp /assets/wedding-couple-cunliffe-hall-chorley-800.webp 301
/assets/hall-04.webp /assets/wedding-top-table-cunliffe-hall-chorley.webp 301
/assets/hall-04-800.webp /assets/wedding-top-table-cunliffe-hall-chorley-800.webp 301
/assets/hall-05.webp /assets/christening-cake-cunliffe-hall-chorley.webp 301
/assets/hall-05-800.webp /assets/christening-cake-cunliffe-hall-chorley-800.webp 301
/assets/hall-06.webp /assets/live-music-night-cunliffe-hall-chorley.webp 301
/assets/hall-06-800.webp /assets/live-music-night-cunliffe-hall-chorley-800.webp 301
/assets/birthday-50.webp /assets/50th-birthday-party-cunliffe-hall-chorley.webp 301
/assets/birthday-50-800.webp /assets/50th-birthday-party-cunliffe-hall-chorley-800.webp 301
/assets/table-christmas.webp /assets/christmas-party-table-cunliffe-hall-chorley.webp 301
/assets/table-christmas-800.webp /assets/christmas-party-table-cunliffe-hall-chorley-800.webp 301
/assets/table-setting.webp /assets/dinner-table-setting-cunliffe-hall-chorley.webp 301
/assets/table-setting-800.webp /assets/dinner-table-setting-cunliffe-hall-chorley-800.webp 301
/assets/wedding-cake.webp /assets/wedding-cake-table-cunliffe-hall-chorley.webp 301
/assets/wedding-cake-800.webp /assets/wedding-cake-table-cunliffe-hall-chorley-800.webp 301
`);
