// AI Inbox Flow — multiple photos per product (shared helper).
// Ekta product-er onek chobi thakte pare: photos = JSON array (URL ba
// /uploads/ path). Prothom chobi-tai COVER — grid, Messenger card ar AI
// image match-e cover-i jay. Purono single-photo product-er photo field-i
// cover hisebe cholbe (photos khali thakle [photo] dhora hoy).
// Browser global `ProductPhotos` + Node export (notif-row.js-er eki pattern).
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory();
  else root.ProductPhotos = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  function photosOf(p) {
    // Chobi MANE asol chobi (URL ba /uploads/ path). '🛍️' sudhu display
    // placeholder — notun product-er photo field-e default hisebe thake,
    // kintu chobi-r list-e dhukle cover emoji hoye jeto ar reorder-e
    // length mismatch-e 400 dito (1 Dec full-site audit, P1).
    const isPhoto = (s) => /^\/|^https?:\/\//i.test(String(s || '').trim());
    if (!p) return [];
    try {
      const arr = JSON.parse(String(p.photos || ''));
      if (Array.isArray(arr)) {
        const list = arr.map(s => String(s || '').trim()).filter(s => s && isPhoto(s));
        if (list.length) return list;
      }
    } catch (_) {}
    const single = String((p && p.photo) || '').trim();
    return single && isPhoto(single) ? [single] : [];
  }
  function coverPhoto(p) {
    const list = photosOf(p);
    return list.length ? list[0] : '';
  }
  function photosJson(list) {
    const clean = (Array.isArray(list) ? list : []).map(s => String(s || '').trim()).filter(Boolean).slice(0, 10);
    return JSON.stringify(clean);
  }
  function addPhoto(list, url) {
    const clean = (Array.isArray(list) ? list : []).map(s => String(s || '').trim()).filter(Boolean);
    const u = String(url || '').trim();
    if (u && !clean.includes(u) && clean.length < 10) clean.push(u);
    return clean;
  }
  function removePhoto(list, url) {
    return (Array.isArray(list) ? list : []).filter(s => String(s) !== String(url));
  }
  function movePhoto(list, from, to) {
    const arr = (Array.isArray(list) ? list : []).slice();
    if (from < 0 || from >= arr.length || to < 0 || to >= arr.length) return arr;
    const [it] = arr.splice(from, 1);
    arr.splice(to, 0, it);
    return arr;
  }
  return { photosOf, coverPhoto, photosJson, addPhoto, removePhoto, movePhoto };
});
