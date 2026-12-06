const CACHE = "luft-shell-v3";
const SHELL = ["/", "/login", "/empezar", "/registro", "/icon.svg"];
self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)));
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (
    event.request.method !== "GET" ||
    url.origin !== self.location.origin ||
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/cdn/") ||
    event.request.headers.has("range") ||
    event.request.destination === "video" ||
    event.request.destination === "audio"
  ) {
    return;
  }
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response.status === 200 && response.type === "basic") {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(event.request, copy));
        }
        return response;
      })
      .catch(() => caches.match(event.request).then((response) => response || caches.match("/"))),
  );
});
self.addEventListener("push", (event) => {
  const data = event.data ? event.data.json() : { title: "LUFT", body: "Tienes una actualización." };
  event.waitUntil(self.registration.showNotification(data.title || "LUFT", { body: data.body, icon: "/icon.svg", badge: "/icon.svg", data: { url: data.url || "/app" } }));
});
self.addEventListener("notificationclick", (event) => { event.notification.close(); event.waitUntil(clients.openWindow(event.notification.data?.url || "/app")); });
