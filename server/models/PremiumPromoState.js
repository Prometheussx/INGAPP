const mongoose = require("mongoose");

/** Tek kayıtlı kampanya-metrikleri; 30 günde bir sıfırlanır */
const promoSchema = new mongoose.Schema({
  _id: { type: String, default: "singleton" },
  periodStartAt: { type: Date, default: Date.now },
  clickCount: { type: Number, default: 0 },
});

module.exports = mongoose.model("PremiumPromoState", promoSchema);
