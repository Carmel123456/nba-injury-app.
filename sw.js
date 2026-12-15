self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });

self.addEventListener('push', function (e) {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) {}
  if (!d || typeof d !== 'object') d = {};
  const player = /^\d+$/.test(String(d.player || '')) ? String(d.player) : null;
  const arenaTarget = String(d.tag).startsWith('close-') ? 'games' : String(d.tag).startsWith('daily-') ? 'news' : 'injuries';
  const options = {
    body: String(d.body || ''),
    tag: d.tag,
    icon: '/icon-192.png',
    data: {arenaTarget, player},
    dir: 'rtl',
    lang: 'he'
  };
  if (player && arenaTarget === 'injuries') {
    options.image = 'https://a.espncdn.com/i/headshots/nba/players/full/'+player+'.png';
    options.actions = [{action:'details',title:'לפרטי השחקן'}];
  }
  e.waitUntil(self.registration.showNotification(d.title || 'NBA ARENA · עדכון פציעות', options).catch(() => {
    delete options.image;
    delete options.actions;
    return self.registration.showNotification(d.title || 'NBA ARENA · עדכון פציעות', options);
  }));
});

self.addEventListener('notificationclick', function (e) {
  const target = e.notification.data?.arenaTarget;
  const arenaTarget = ['games','news','injuries'].includes(target) ? target : 'injuries';
  const player = arenaTarget === 'injuries' && /^\d+$/.test(String(e.notification.data?.player || '')) ? String(e.notification.data.player) : null;
  e.notification.close();
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(function(list) {
    for (const client of list) {
      if ('focus' in client) {
        client.postMessage({arenaTarget,player});
        return client.focus();
      }
    }
    return self.clients.openWindow('/?view='+arenaTarget+(player?'&player='+player:''));
  }));
});
