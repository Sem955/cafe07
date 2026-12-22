// Menerima teks notifikasi DANA Bisnis dari HP kasir, lalu menandai pesanan lunas.
const { initializeApp, cert, getApps } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");

module.exports = async (req, res) => {
  const secret = process.env.NOTIF_SECRET;
  if (req.method !== "POST" || !secret || req.headers["x-secret"] !== secret) return res.status(401).end();

  const teks = String(req.body || "");
  // hanya notifikasi uang masuk; sesuaikan dengan teks asli DANA Bisnis
  const cocok = teks.match(/Rp\s?([\d.]+)/i);
  if (!cocok || !/terima|diterima|masuk/i.test(teks)) return res.status(200).send("diabaikan");
  const nominal = Number(cocok[1].replace(/\./g, ""));

  if (!getApps().length) initializeApp({ credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
  const db = getFirestore();
  const hasil = await db.runTransaction(async t => {
    const snap = await t.get(db.collection("orders").where("status", "==", "menunggu").where("bayar", "==", nominal));
    const batas = Date.now() - 30 * 60 * 1000;
    const baru = snap.docs.filter(d => d.get("createdAt")?.toMillis() > batas);
    if (baru.length !== 1) return "tidak cocok (" + baru.length + ")";
    t.update(baru[0].ref, { status: "baru" });
    return "lunas";
  });
  res.status(200).send(hasil);
};
