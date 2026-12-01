// AI Inbox Flow — Products side category filter (shared helper).
// Category list products-er nijer category field theke ase — notun
// category (AI-assign ba user-er banano) nije thekei list-e ashe, kono
// hardcoded list noy. Count prottek category-r pashe. Search-er sathe
// mile chole (filter + search eksathe).
// Browser global `ProductCategories` + Node export (notif-row.js-er eki pattern).
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory();
  else root.ProductCategories = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  function normCat(p) {
    const c = String((p && p.category) || '').trim();
    return c || 'General';
  }
  function categoryCounts(products) {
    const counts = {};
    (Array.isArray(products) ? products : []).forEach(p => {
      if (p && p.deleted) return;
      const c = normCat(p);
      counts[c] = (counts[c] || 0) + 1;
    });
    return counts;
  }
  function sortedCategories(counts) {
    return Object.keys(counts || {}).sort((a, b) => (counts[b] - counts[a]) || a.localeCompare(b));
  }
  function filterByCategory(products, category) {
    const list = Array.isArray(products) ? products : [];
    if (!category || category === 'all') return list;
    return list.filter(p => normCat(p) === category);
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }
  function categoryListHtml(products, selected, extraCategories) {
    const counts = categoryCounts(products);
    (Array.isArray(extraCategories) ? extraCategories : []).forEach(c => {
      const name = String(c || '').trim();
      if (name && counts[name] === undefined) counts[name] = 0;
    });
    const cats = sortedCategories(counts);
    const total = (Array.isArray(products) ? products : []).filter(p => p && !p.deleted).length;
    const row = (value, label, n) =>
      `<button class="cat-row ${selected === value ? 'active' : ''}" data-cat="${esc(value)}"><span>${esc(label)}</span><span class="cat-count">${n}</span></button>`;
    return `<div class="cat-list">
      ${row('all', 'All products', total)}
      ${cats.map(c => row(c, c, counts[c])).join('')}
    </div>`;
  }
  return { normCat, categoryCounts, sortedCategories, filterByCategory, categoryListHtml };
});
