self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });

self.addEventListener('push', function (e) {
  var d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) {}
  if(!d||typeof d!=='object')d={};
  e.waitUntil(self.registration.showNotification(d.title || 'דוח פצועים NBA', {
    body: d.body || '',
    tag: d.tag,
    data:{arenaTarget:String(d.tag).startsWith('close-')?'games':String(d.tag).startsWith('daily-')?'news':'injuries'},
    dir: 'rtl',
    lang: 'he'
  }));
});

self.addEventListener('notificationclick', function (e) {
  const target=e.notification.data?.arenaTarget;
  const arenaTarget=['games','news','injuries'].includes(target)?target:'injuries';
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
    for (var i = 0; i < list.length; i++) {
      if ('focus' in list[i]) {
        list[i].postMessage({arenaTarget});
        return list[i].focus();
      }
    }
    return self.clients.openWindow('/?view='+arenaTarget);
  }));
});
