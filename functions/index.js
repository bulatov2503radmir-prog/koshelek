// Каждую минуту ищет наступившие напоминания и отправляет push на устройства владельца.
// Клиент пишет расписание в коллекцию alarms/{uid}_{id}: {uid, rid, title, body, due(ms)}.
const { onSchedule } = require("firebase-functions/v2/scheduler");
const admin = require("firebase-admin");
admin.initializeApp();

const APP_URL = "https://bulatov2503radmir-prog.github.io/koshelek/";
const DAY = 24 * 60 * 60 * 1000;

exports.sendReminders = onSchedule(
  { schedule: "every 1 minutes", region: "europe-west1", memory: "256MiB", timeoutSeconds: 50, maxInstances: 1 },
  async () => {
    const db = admin.firestore();
    const now = Date.now();
    const due = await db.collection("alarms").where("due", "<=", now).limit(300).get();
    const tokensCache = {};
    for (const doc of due.docs) {
      const a = doc.data();
      // Очень старые (больше суток) не отправляем, просто убираем
      if (a.uid && now - a.due < DAY) {
        if (!tokensCache[a.uid]) {
          const devs = await db.collection(`users/${a.uid}/devices`).get();
          tokensCache[a.uid] = devs.docs.map(d => ({ ref: d.ref, token: d.get("token") })).filter(d => d.token);
        }
        const devs = tokensCache[a.uid];
        if (devs.length) {
          const res = await admin.messaging().sendEachForMulticast({
            tokens: devs.map(d => d.token),
            data: { title: String(a.title || "Напоминание"), body: String(a.body || ""), tag: "rm-" + (a.rid || doc.id) },
            webpush: {
              headers: { Urgency: "high", TTL: "3600" },
              notification: {
                title: String(a.title || "Напоминание"),
                body: String(a.body || ""),
                icon: APP_URL + "icon-192.png",
                tag: "rm-" + (a.rid || doc.id),
                renotify: true,
                requireInteraction: true
              },
              fcmOptions: { link: APP_URL + "#reminders" }
            }
          });
          // Удаляем токены устройств, которые больше не принимают push
          await Promise.all(res.responses.map((r, i) => {
            const c = r.error && r.error.code;
            if (c === "messaging/registration-token-not-registered" || c === "messaging/invalid-registration-token") return devs[i].ref.delete();
            return null;
          }));
        }
      }
      await doc.ref.delete();
    }
  }
);
