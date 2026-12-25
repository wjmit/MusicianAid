// Lets the app open without the internet, and quickly on a bad connection.
//
// The newest version is always tried first, so an update shows the next time the
// app opens. If it doesn't fully arrive in time, the saved copy opens instead and
// the download carries on for next time.
//
// Other apps share this web address, so only touch the store named here.
const STORE = 'practice-suite';
const WAIT_MS = 3000;
const FILES = [
  './',
  'manifest.webmanifest',
  'icons/icon-32.png',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
];
const PAGE = new URL('./', self.location).href;
const SAVED = FILES.map((f) => new URL(f, self.location).href);

// 'no-cache' asks the server whether the file changed; an unchanged one isn't downloaded again
const fresh = (url) => new Request(url, { cache: 'no-cache' });

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(caches.open(STORE).then((store) => store.addAll(SAVED.map(fresh))));
});

self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const { origin, pathname } = new URL(event.request.url);
  let url = origin + pathname;
  if (url === PAGE + 'index.html') url = PAGE;
  if (!SAVED.includes(url)) return;

  const download = update(url);
  event.waitUntil(download.catch(() => {}));
  event.respondWith(newestOrSaved(url, download));
});

// Saving only succeeds once the whole file has arrived, so a dropped connection
// can't replace a good copy with half a page.
async function update(url) {
  const response = await fetch(fresh(url));
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  const store = await caches.open(STORE);
  await store.put(url, response);
}

async function newestOrSaved(url, download) {
  const store = await caches.open(STORE);
  const saved = await store.match(url);
  if (!saved) { // the browser cleared the saved copy
    await download.catch(() => {});
    return (await store.match(url)) || fetch(url);
  }
  const timeout = new Promise((resolve) => setTimeout(resolve, WAIT_MS));
  await Promise.race([download, timeout]).catch(() => {});
  return (await store.match(url)) || saved;
}
