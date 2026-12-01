'use strict';

function initializeCatalog() {
  const filters = document.querySelector('[data-filters]');
  const cards = Array.from(document.querySelectorAll('article[data-format]'));
  if (filters && cards.length) {
    const buttons = Array.from(filters.querySelectorAll('[data-filter]'));
    const status = document.querySelector('#filter-status, .filter-status');

    function showFormat(format) {
      let count = 0;
      for (const card of cards) {
        card.hidden = format !== 'all' && card.dataset.format !== format;
        if (!card.hidden) count++;
      }
      for (const button of buttons) {
        button.setAttribute('aria-pressed', String(button.dataset.filter === format));
      }
      if (status) {
        status.textContent = count === 1 ? '1 activity shown.' : count + ' activities shown.';
      }
    }

    function revealAnchor(hash) {
      if (!hash) return;
      const target = document.getElementById(hash.slice(1));
      if (hash === '#phone-games') {
        showFormat('all');
      } else if (hash === '#printable-lesson') {
        showFormat('printable');
      } else if (target) {
        const card = target.closest('article[data-format]');
        if (card && card.hidden) {
          showFormat(card.dataset.format);
        } else if (!card && cards.some(item => item.hidden && target.contains(item))) {
          showFormat('all');
        }
      }
    }

    showFormat('all');
    filters.hidden = false;
    filters.addEventListener('click', event => {
      const button = event.target.closest('[data-filter]');
      if (button && filters.contains(button)) showFormat(button.dataset.filter);
    });

    // Reveal the target before the browser follows even a repeated same-page link.
    document.addEventListener('click', event => {
      const link = event.target.closest('a[href^="#"]');
      if (link && !event.defaultPrevented) revealAnchor(link.hash);
    });
    function followLocation() {
      revealAnchor(location.hash);
      const target = document.getElementById(location.hash.slice(1));
      if (target) target.scrollIntoView({ block: 'start' });
    }
    if (location.hash) followLocation();
    window.addEventListener('hashchange', followLocation);
  }

  const dialog = document.getElementById('play-viewer');
  if (!dialog || typeof dialog.showModal !== 'function') return;

  const title = dialog.querySelector('#viewer-title');
  const count = dialog.querySelector('#viewer-count');
  const image = dialog.querySelector('#viewer-image');
  const caption = dialog.querySelector('#viewer-caption');
  const previous = dialog.querySelector('#viewer-prev');
  const next = dialog.querySelector('#viewer-next');
  const close = dialog.querySelector('#viewer-close');
  if (![title, count, image, caption, previous, next, close].every(Boolean)) return;

  let opener;
  let images = [];
  let position = 0;

  function displayImage(index) {
    position = (index + images.length) % images.length;
    const shot = images[position];
    image.alt = shot.alt;
    image.src = shot.src;
    caption.textContent = shot.caption;
    count.textContent = (position + 1) + ' of ' + images.length;
  }

  document.addEventListener('click', event => {
    const link = event.target.closest('a.screenshot');
    if (!link || event.defaultPrevented || event.button !== 0 ||
        event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const heading = link.closest('article')?.querySelector('h2');
    if (!heading) return;

    event.preventDefault();
    opener = link;
    title.textContent = heading.textContent.trim();
    const firstAlt = link.querySelector('img')?.alt || link.dataset.caption || title.textContent;
    images = [{ src: link.href, alt: firstAlt, caption: link.dataset.caption || firstAlt }];
    if (link.dataset.secondSrc) {
      const secondCaption = link.dataset.secondCaption || title.textContent;
      images.push({ src: link.dataset.secondSrc, alt: secondCaption, caption: secondCaption });
    }
    previous.hidden = next.hidden = images.length < 2;
    displayImage(0);
    dialog.showModal();
    close.focus({ preventScroll: true });
  });

  previous.addEventListener('click', () => displayImage(position - 1));
  next.addEventListener('click', () => displayImage(position + 1));
  dialog.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      displayImage(position + (event.key === 'ArrowLeft' ? -1 : 1));
    }
  });
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX >= bounds.right ||
        event.clientY < bounds.top || event.clientY >= bounds.bottom) dialog.close();
  });
  dialog.addEventListener('close', () => opener?.focus({ preventScroll: true }));
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initializeCatalog, { once: true });
} else {
  initializeCatalog();
}
