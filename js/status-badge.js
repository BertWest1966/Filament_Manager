(() => {
  const VERSION = '11.1.9';

  if (typeof state !== 'undefined') state.appVersion = VERSION;
  if (document.title.includes('11.1.8')) {
    document.title = document.title.replaceAll('11.1.8', VERSION);
  }
  document.querySelectorAll('span').forEach(el => {
    if (el.textContent.trim() === 'Versie 11.1.8') {
      el.textContent = `Versie ${VERSION}`;
    }
  });

  const stockList = document.getElementById('stockList');
  if (!stockList) return;

  const style = document.createElement('style');
  style.textContent = `
    .stock-status-badge {
      display: inline-block;
      margin-left: 6px;
      padding: 2px 7px;
      border: 1px solid #d5d9e0;
      border-radius: 999px;
      background: #eef1f4;
      color: #596273;
      font-size: 10px;
      font-weight: 700;
      line-height: 1.4;
      letter-spacing: .02em;
      text-transform: uppercase;
      vertical-align: middle;
      white-space: nowrap;
    }
  `;
  document.head.appendChild(style);

  function showInactiveSpoolBadges() {
    if (typeof state === 'undefined' || !Array.isArray(state.spools)) return;

    stockList.querySelectorAll('.item-row').forEach(row => {
      const meta = row.querySelector('.item-meta');
      if (!meta) return;

      const number = (meta.textContent.match(/\bS\d+\b/i) || [])[0];
      if (!number) return;

      const spool = state.spools.find(item =>
        String(item.number || '').trim().toUpperCase() === number.toUpperCase()
      );
      const existingBadge = meta.querySelector('.stock-status-badge');

      if (spool && spool.status === 'inactive') {
        if (!existingBadge) {
          const badge = document.createElement('span');
          badge.className = 'stock-status-badge';
          badge.textContent = 'Buiten gebruik';
          meta.append(document.createTextNode(' '), badge);
        }
      } else if (existingBadge) {
        existingBadge.remove();
      }
    });
  }

  const observer = new MutationObserver(showInactiveSpoolBadges);
  observer.observe(stockList, { childList: true, subtree: true });
  showInactiveSpoolBadges();
})();
