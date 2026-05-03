const mongoose = require("mongoose");

/** Mağaza demo tıklamaları; 30 günde sıfırlanır (`clicks` objesi temizlenir). */
const shopPromoSchema = new mongoose.Schema({
  _id: { type: String, default: "singleton" },
  periodStartAt: { type: Date, default: Date.now },
  /** { itemId: number } — Mongoose Mixed */
  clicks: { type: mongoose.Schema.Types.Mixed, default: {} },
});

module.exports = mongoose.model("ShopPromoState", shopPromoSchema);
