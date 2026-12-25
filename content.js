(() => {
  const KEY = 'sc-like-dates';
  let saved = [];
  try { saved = JSON.parse(localStorage.getItem(KEY) || '[]').map(([page, list]) => [page, new Map(list)]); } catch {}
  const pages = new Map(saved);
  const save = () => {
    try { localStorage.setItem(KEY, JSON.stringify([...pages].map(([page, map]) => [page, [...map]]))); } catch {}
  }; // даты отдельно для каждой страницы
  const datesFor = page => pages.get(page) || pages.set(page, new Map()).get(page); // путь трека -> дата лайка

  function collect(text, page) {
    try {
      for (const item of JSON.parse(text).collection || []) {
        const media = item.track || item.playlist;
        if (item.created_at && media?.permalink_url) {
          datesFor(page).set(new URL(media.permalink_url).pathname, item.created_at);
        }
      }
      save();
    } catch {}
  }

  const isLikes = url => /\/users\/[^/]+\/(track_likes|likes)(\?|$)/.test(String(url));

  // Читаем ответы, которые сайт и так загружает
  const open = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (method, url, ...rest) {
    if (isLikes(url)) {
      const page = location.pathname;
      this.addEventListener('load', () => {
        collect(this.responseType === 'json' ? JSON.stringify(this.response) : this.responseText, page);
      });
    }
    return open.call(this, method, url, ...rest);
  };

  const origFetch = window.fetch;
  window.fetch = async function (input, init) {
    const page = location.pathname;
    const res = await origFetch.call(this, input, init);
    if (isLikes(input?.url || input)) res.clone().text().then(text => collect(text, page));
    return res;
  };

  // При переходе на другую страницу сбрасываем даты, чтобы не путать профили
  let path = location.pathname;
  function checkPath() {
    if (location.pathname !== path) {
      path = location.pathname;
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
      const date = datesFor(location.pathname).get(link.pathname);
      const heart = link.closest(CARD)?.querySelector('.sc-button-like');
      if (!date || !heart) continue;
      const text = 'В избранном с ' + new Date(date).toLocaleString('ru-RU', { dateStyle: 'medium', timeStyle: 'short' });
      // Ставим один раз: дальше подсказку показывает сам сайт
      if (heart.dataset.scDate !== text) {
        heart.dataset.scDate = text;
        heart.title = text;
        heart.classList.add('sc-like-date');
      }
    }
  }

  setInterval(paint, 1000);
})();
