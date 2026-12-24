(() => {
  const dates = new Map(); // путь трека -> дата лайка

  function collect(text) {
    try {
      for (const item of JSON.parse(text).collection || []) {
        const media = item.track || item.playlist;
        if (item.created_at && media?.permalink_url) {
          dates.set(new URL(media.permalink_url).pathname, item.created_at);
        }
      }
    } catch {}
  }

  const isLikes = url => /\/users\/[^/]+\/(track_likes|likes)(\?|$)/.test(String(url));

  // Читаем ответы, которые сайт и так загружает
  const open = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (method, url, ...rest) {
    if (isLikes(url)) {
      this.addEventListener('load', () => {
        collect(this.responseType === 'json' ? JSON.stringify(this.response) : this.responseText);
      });
    }
    return open.call(this, method, url, ...rest);
  };

  const origFetch = window.fetch;
  window.fetch = async function (input, init) {
    const res = await origFetch.call(this, input, init);
    if (isLikes(input?.url || input)) res.clone().text().then(collect);
    return res;
  };

  // При переходе на другую страницу сбрасываем даты, чтобы не путать профили
  let path = location.pathname;
  function checkPath() {
    if (location.pathname !== path) {
      path = location.pathname;
      dates.clear();
      document.querySelectorAll('.sc-like-date').forEach(e => e.removeAttribute('title'));
    }
  }
  const push = history.pushState;
  history.pushState = function (...args) {
    push.apply(this, args);
    checkPath();
  };
  addEventListener('popstate', checkPath);

  const SELECTOR = 'a.soundTitle__title, a.playableTile__mainHeading, a.playableTile__heading, a.soundBadge__title, a.trackItem__trackTitle';

  const CARD = '.soundList__item, .badgeList__item, .soundBadgeList__item, .trackList__item';

  function paint() {
    if (!location.pathname.endsWith('/likes')) return;
    for (const link of document.querySelectorAll(SELECTOR)) {
      const date = dates.get(link.pathname);
      const heart = link.closest(CARD)?.querySelector('.sc-button-like');
      if (!date || !heart) continue;
      const text = 'В избранном с ' + new Date(date).toLocaleString('ru-RU', { dateStyle: 'medium', timeStyle: 'short' });
      if (heart.title !== text) {
        heart.title = text;
        heart.classList.add('sc-like-date');
      }
    }
  }

  setInterval(paint, 1000);
})();
