// InboxBondhu — brand config (SINGLE SOURCE OF TRUTH for the name).
// Siam pore naam thik korbe — naam bodlate sudhu ei file-ta bodlao,
// kothao ar hardcode kora nei. Frontend /api/config theke ei value pay.
module.exports = {
  brandName: "InboxBondhu", // temporary placeholder name
  tagline: "Sob inbox ek jaygay",
  // Demo shop that owns this inbox
  shopName: "InboxBondhu Demo Shop",
  shopPhone: "01700000000",
  // Delivery charges (Save Reply example: Dhaka-r vitore 70, baire 120)
  deliveryInsideDhaka: 70,
  deliveryOutsideDhaka: 120,
  currency: "৳",
  // Demo login (login page-ei dekhano hoy)
  demoEmail: "admin@inboxbondhu.local",
  demoPassword: "demo1234",
  // Free-cost model: kono paid API key nei — AI holo local rule-based engine.
  aiMode: "local-free",
};
