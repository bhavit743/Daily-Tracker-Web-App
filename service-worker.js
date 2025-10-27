// service-worker.js

const SHARED_FILES_CACHE_NAME = 'shared-files-v2'; // bump name to bust old cache

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Only handle the Web Share Target POST used to send an image to the app.
  // 1) Same origin as the app
  // 2) Path exactly /share-target  (match your manifest)
  // 3) Method POST
  // 4) It's a navigation (browser submitting a form to open your PWA)
  const isShareTargetPost =
    event.request.method === 'POST' &&
    url.origin === self.location.origin &&
    url.pathname === '/share-target' &&
    (event.request.mode === 'navigate' || event.request.destination === 'document');

  if (!isShareTargetPost) {
    // Do NOT hijack other requests (especially XHR/fetch to third parties).
    // Let the browser handle them normally (no respondWith).
    return;
  }

  event.respondWith((async () => {
    try {
      const formData = await event.request.formData();
      const imageFile = formData.get('shared_image');

      if (imageFile && typeof imageFile.type === 'string' && imageFile.type.startsWith('image/')) {
        const cache = await caches.open(SHARED_FILES_CACHE_NAME);
        await cache.put('shared-image', new Response(imageFile));

        // Redirect the *navigation* back to your app shell
        // Use absolute URL to be crystal clear.
        const redirectUrl = new URL('/', self.location.origin).toString();
        return Response.redirect(redirectUrl, 303);
      }

      // No valid file; still land in the app (optional: you could return a 400 page).
      const fallbackUrl = new URL('/', self.location.origin).toString();
      return Response.redirect(fallbackUrl, 303);
    } catch (err) {
      // On error, still land in the app so it can show a toast, etc.
      const redirectUrl = new URL('/', self.location.origin).toString();
      return Response.redirect(redirectUrl, 303);
    }
  })());
});
