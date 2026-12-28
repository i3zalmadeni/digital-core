// إشعارات لبيد: يعرض الإشعار ويفتح النظام المعني عند الضغط. لا يخزّن ملفات.
self.addEventListener("push", (e) => {
  let d = {}; try { d = e.data.json(); } catch (x) { d = {}; }
  e.waitUntil(self.registration.showNotification(d.title || "إشعارات لبيد", { body: d.body || "", icon: "assets/lb-192.png", dir: "rtl", lang: "ar", data: { url: d.url || "/digital-core/notifications.html" } }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const u = new URL(e.notification.data.url, self.location.origin), home = self.location.origin + "/digital-core/notifications.html";
  // يفتح صفحة الإشعار داخل «إشعارات لبيد»، ومنها ينتقل للبوابة
  const same = u.origin === self.location.origin && u.pathname !== "/digital-core/notifications.html";
  e.waitUntil(clients.openWindow(same ? home + "#go=" + encodeURIComponent(u.pathname + u.search + u.hash) : home));
});
