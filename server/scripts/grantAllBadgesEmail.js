/**
 * Tek seferlik: kullanıcıya katalogdaki TÜM rozetleri ekler.
 * Çalıştır: node server/scripts/grantAllBadgesEmail.js [email]
 * Varsayılan e-posta: erdemtahasokullu@gmail.com
 */

const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
const mongoose = require("mongoose");
const User = require("../models/User");
const { BADGES } = require("../utils/badges");

const EMAIL = (process.argv[2] || "erdemtahasokullu@gmail.com").toLowerCase().trim();

async function main() {
  if (!process.env.MONGODB_URI) {
    // eslint-disable-next-line no-console
    console.error("MONGODB_URI tanımlı değil (server/.env).");
    process.exit(1);
  }
  await mongoose.connect(process.env.MONGODB_URI);
  const user = await User.findOne({ email: EMAIL });
  if (!user) {
    // eslint-disable-next-line no-console
    console.error("Bu e-postada kullanıcı yok:", EMAIL);
    process.exit(1);
  }
  const now = new Date();
  const have = new Set((user.badgesEarned || []).map((x) => x.badgeId));
  for (const b of BADGES) {
    if (!have.has(b.id)) {
      user.badgesEarned.push({ badgeId: b.id, unlockedAt: now });
      have.add(b.id);
    }
  }
  await user.save();
  // eslint-disable-next-line no-console
  console.log("Tamam. Rozet sayısı:", user.badgesEarned.length, "—", EMAIL);
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error(err);
  process.exit(1);
}).finally(async () => {
  await mongoose.disconnect().catch(() => {});
});
