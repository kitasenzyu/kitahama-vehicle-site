(() => {
  const menuButton = document.querySelector('.menu-toggle');
  const nav = document.querySelector('.global-nav');

  if (menuButton && nav) {
    menuButton.addEventListener('click', () => {
      const isOpen = nav.classList.toggle('open');
      menuButton.setAttribute('aria-expanded', String(isOpen));
      menuButton.setAttribute('aria-label', isOpen ? 'メニューを閉じる' : 'メニューを開く');
    });

    nav.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        nav.classList.remove('open');
        menuButton.setAttribute('aria-expanded', 'false');
        menuButton.setAttribute('aria-label', 'メニューを開く');
      });
    });
  }

  const year = document.getElementById('year');
  if (year) year.textContent = new Date().getFullYear();

  const escapeText = (value) => String(value ?? '');
  const make = (tag, className, text) => {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = escapeText(text);
    return element;
  };

  async function loadProducts() {
    // GitHub Pages のリポジトリ配下でも正しい場所を参照できるよう、
    // 現在のHTMLと同じフォルダーを基準にURLを組み立てます。
    const dataUrl = new URL('./products.json', document.baseURI);
    const response = await fetch(dataUrl, { cache: 'no-store' });
    if (!response.ok) throw new Error(`products.json の読み込みに失敗しました (${response.status})`);
    const items = await response.json();
    if (!Array.isArray(items)) throw new Error('products.json は作品情報の配列にしてください。');
    return items;
  }

  function productLoadErrorMessage(error) {
    if (window.location.protocol === 'file:') {
      return 'HTMLをダブルクリックして開いているため、作品情報を読み込めません。フォルダー内の「start-local-preview.bat」をダブルクリックして開き直してください。';
    }
    return `作品情報を読み込めませんでした。products.json が index.html と同じフォルダーにあるか確認してください。 (${error.message || error})`;
  }

  function productUrl(item) {
    return `product.html?id=${encodeURIComponent(item.id)}`;
  }

  function statusElement(item) {
    return make('span', `status status-${item.status || 'preparing'}`, item.statusLabel || '準備中');
  }

  function appendArtworkPlaceholder(art, item) {
    const foot = art.querySelector('.product-art-foot');
    const add = (element) => foot ? art.insertBefore(element, foot) : art.append(element);
    add(make('div', 'product-art-type', item.artTitle || item.name));
    if (item.artSubtitle) add(make('div', 'product-art-sub', item.artSubtitle));
    add(make('div', 'product-art-rail'));
  }

  function artworkImagePath(item, imageType) {
    // listImage はトップページ・作品一覧用、detailImage は作品詳細用。
    // 片方が未設定の場合や旧形式の image だけがある場合も表示できるようにします。
    if (imageType === 'detail') {
      return item.detailImage || item.image || item.listImage || '';
    }
    return item.listImage || item.image || item.detailImage || '';
  }

  function artwork(item, number, isFeatured = false, imageType = 'list') {
    const art = make('div', 'product-art');
    const label = make('div', 'product-art-label');
    label.textContent = `${isFeatured ? 'FEATURED WORK' : 'WORK'} / ${String(number || item.featuredOrder || 1).padStart(3, '0')}`;
    art.append(label);

    const imagePath = artworkImagePath(item, imageType);
    if (imagePath) {
      const image = make('img', 'product-art-image');
      image.src = new URL(imagePath, document.baseURI).href;
      image.alt = `${item.name} イメージ`;
      image.addEventListener('error', () => {
        image.remove();
        appendArtworkPlaceholder(art, item);
      }, { once: true });
      art.append(image);
    } else {
      appendArtworkPlaceholder(art, item);
    }

    const foot = make('div', 'product-art-foot');
    foot.append(make('span', '', 'REALTRAINMOD'));
    foot.append(make('span', '', item.sequence || ''));
    art.append(foot);
    return art;
  }

  function metaList(item) {
    const list = make('dl', 'product-meta');
    const rows = [
      ['対応タイトル', item.game || '未登録'],
      ['対象MOD', item.mod || '未登録'],
      ['公開状況', null]
    ];
    rows.forEach(([label, value]) => {
      const row = make('div');
      row.append(make('dt', '', label));
      const dd = make('dd');
      if (label === '公開状況') dd.append(statusElement(item));
      else dd.textContent = value;
      row.append(dd);
      list.append(row);
    });
    return list;
  }

  function actionLink(item, className = 'button button-outline') {
    if (item.status === 'available' && item.releaseUrl) {
      const link = make('a', className, 'ダウンロード');
      link.href = item.releaseUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      return link;
    }
    const link = make('span', `${className} disabled-button`, 'ダウンロード準備中');
    link.setAttribute('aria-disabled', 'true');
    return link;
  }

  function productCard(item, number, isFeatured = false) {
    const article = make('article', 'product-card');
    const artLink = make('a', 'product-art-link');
    artLink.href = productUrl(item);
    artLink.setAttribute('aria-label', `${item.name}の詳細`);
    artLink.append(artwork(item, number, isFeatured, 'list'));
    article.append(artLink);

    const info = make('div', 'product-info');
    info.append(make('p', 'product-category', item.categoryEn || item.category || 'KITAHAMA VEHICLE'));
    const heading = make('h3');
    const titleLink = make('a', '', item.name);
    titleLink.href = productUrl(item);
    heading.append(titleLink);
    info.append(heading);
    info.append(make('p', 'product-description', item.description || '作品の紹介情報は準備中です。'));
    info.append(metaList(item));
    info.append(actionLink(item));
    article.append(info);
    return article;
  }

  function showMessage(target, message, className = 'empty-message') {
    target.replaceChildren(make('p', className, message));
  }

  async function renderHome() {
    const target = document.getElementById('featured-products');
    if (!target) return;
    try {
      const items = await loadProducts();
      const featured = items
        .filter((item) => item.featured === true)
        .sort((a, b) => (a.featuredOrder || 999) - (b.featuredOrder || 999))
        .slice(0, 2);
      target.replaceChildren();
      if (!featured.length) {
        showMessage(target, '代表作品は準備中です。');
        return;
      }
      featured.forEach((item, index) => target.append(productCard(item, index + 1, true)));
    } catch (error) {
      showMessage(target, productLoadErrorMessage(error));
      console.error(error);
    }
  }

  async function renderCatalog() {
    const target = document.getElementById('product-list');
    if (!target) return;
    const search = document.getElementById('product-search');
    const categoryTarget = document.getElementById('product-categories');
    try {
      const items = await loadProducts();
      const categories = ['すべて', ...new Set(items.map((item) => item.category).filter(Boolean))];
      let selectedCategory = 'すべて';
      let searchText = '';

      function drawCategories() {
        categoryTarget.replaceChildren();
        categories.forEach((category) => {
          const button = make('button', `category-filter${category === selectedCategory ? ' active' : ''}`, category);
          button.type = 'button';
          button.setAttribute('aria-pressed', String(category === selectedCategory));
          button.addEventListener('click', () => {
            selectedCategory = category;
            drawCategories();
            drawItems();
          });
          categoryTarget.append(button);
        });
      }

      function drawItems() {
        const filtered = items.filter((item) => {
          const matchesCategory = selectedCategory === 'すべて' || item.category === selectedCategory;
          const haystack = `${item.name} ${item.description || ''} ${item.category || ''} ${item.mod || ''}`.toLowerCase();
          return matchesCategory && haystack.includes(searchText.toLowerCase());
        });
        target.replaceChildren();
        if (!filtered.length) {
          showMessage(target, items.length ? '条件に一致する作品はありません。' : '作品はまだ登録されていません。');
          return;
        }
        filtered.forEach((item, index) => target.append(productCard(item, index + 1, false)));
      }

      search?.addEventListener('input', () => {
        searchText = search.value.trim();
        drawItems();
      });
      drawCategories();
      drawItems();
    } catch (error) {
      showMessage(target, productLoadErrorMessage(error));
      console.error(error);
    }
  }


  function galleryEntries(item) {
    if (!Array.isArray(item.gallery)) return [];
    return item.gallery.map((entry) => {
      if (typeof entry === 'string') {
        return { src: entry, caption: '', alt: item.name || '作品画像' };
      }
      if (!entry || typeof entry !== 'object') return null;
      const src = entry.src || entry.image || '';
      if (!src) return null;
      const caption = entry.caption || '';
      return {
        src,
        caption,
        alt: entry.alt || caption || `${item.name || '作品'}の画像`
      };
    }).filter(Boolean);
  }

  function createGallery(item) {
    const entries = galleryEntries(item);
    if (!entries.length) return null;

    const section = make('section', 'product-gallery');
    section.setAttribute('aria-label', `${item.name}の画像ギャラリー`);

    const heading = make('div', 'product-gallery-heading');
    const headingCopy = make('div');
    headingCopy.append(make('p', 'eyebrow', 'GALLERY'));
    headingCopy.append(make('h2', '', '画像ギャラリー'));
    heading.append(headingCopy);
    heading.append(make('p', 'section-intro', `${entries.length}枚の画像を掲載しています。画像を選択すると拡大表示できます。`));
    section.append(heading);

    const grid = make('div', 'product-gallery-grid');
    const dialog = make('dialog', 'product-gallery-lightbox');
    dialog.setAttribute('aria-label', `${item.name}の画像拡大表示`);

    const panel = make('div', 'product-gallery-lightbox-panel');
    const topbar = make('div', 'product-gallery-lightbox-topbar');
    const closeButton = make('button', 'product-gallery-close', '×');
    closeButton.type = 'button';
    closeButton.setAttribute('aria-label', '拡大表示を閉じる');
    topbar.append(closeButton);
    panel.append(topbar);

    const stage = make('div', 'product-gallery-lightbox-stage');
    const previousButton = make('button', 'product-gallery-nav product-gallery-previous', '‹');
    previousButton.type = 'button';
    previousButton.setAttribute('aria-label', '前の画像');
    const fullImage = make('img', 'product-gallery-full-image');
    fullImage.alt = '';
    const nextButton = make('button', 'product-gallery-nav product-gallery-next', '›');
    nextButton.type = 'button';
    nextButton.setAttribute('aria-label', '次の画像');
    stage.append(previousButton, fullImage, nextButton);
    panel.append(stage);

    const footer = make('div', 'product-gallery-lightbox-footer');
    const caption = make('p', 'product-gallery-lightbox-caption');
    const counter = make('p', 'product-gallery-lightbox-counter');
    counter.setAttribute('aria-live', 'polite');
    footer.append(caption, counter);
    panel.append(footer);
    dialog.append(panel);

    let currentIndex = 0;
    let lastTrigger = null;

    function showImage(index) {
      currentIndex = (index + entries.length) % entries.length;
      const entry = entries[currentIndex];
      fullImage.src = new URL(entry.src, document.baseURI).href;
      fullImage.alt = entry.alt;
      caption.textContent = entry.caption;
      caption.hidden = !entry.caption;
      counter.textContent = `${currentIndex + 1} / ${entries.length}`;
      const hasMultiple = entries.length > 1;
      previousButton.hidden = !hasMultiple;
      nextButton.hidden = !hasMultiple;
    }

    function openImage(index, trigger) {
      lastTrigger = trigger;
      showImage(index);
      if (!dialog.open) dialog.showModal();
    }

    function closeGallery() {
      if (dialog.open) dialog.close();
    }

    previousButton.addEventListener('click', () => showImage(currentIndex - 1));
    nextButton.addEventListener('click', () => showImage(currentIndex + 1));
    closeButton.addEventListener('click', closeGallery);
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) closeGallery();
    });
    dialog.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowLeft' && entries.length > 1) {
        event.preventDefault();
        showImage(currentIndex - 1);
      } else if (event.key === 'ArrowRight' && entries.length > 1) {
        event.preventDefault();
        showImage(currentIndex + 1);
      }
    });
    dialog.addEventListener('close', () => {
      if (lastTrigger && lastTrigger.isConnected) lastTrigger.focus();
    });

    entries.forEach((entry, index) => {
      const figure = make('figure', 'product-gallery-item');
      const button = make('button', 'product-gallery-thumb');
      button.type = 'button';
      button.setAttribute('aria-label', `${entry.alt}を拡大表示`);
      const image = make('img');
      image.src = new URL(entry.src, document.baseURI).href;
      image.alt = entry.alt;
      image.loading = 'lazy';
      image.addEventListener('error', () => {
        figure.remove();
      }, { once: true });
      button.append(image);
      button.addEventListener('click', () => openImage(index, button));
      figure.append(button);
      if (entry.caption) figure.append(make('figcaption', 'product-gallery-caption', entry.caption));
      grid.append(figure);
    });

    section.append(grid);
    section.append(dialog);
    return section;
  }

  async function renderDetail() {
    const target = document.getElementById('product-detail');
    if (!target) return;
    try {
      const id = new URLSearchParams(window.location.search).get('id');
      const items = await loadProducts();
      const item = items.find((entry) => entry.id === id);
      if (!item) {
        showMessage(target, '指定された作品が見つかりませんでした。作品一覧から選び直してください。');
        return;
      }

      document.title = `${item.name} | 北浜車両`;
      const layout = make('div', 'product-detail-layout');
      layout.append(artwork(item, item.featuredOrder || 1, item.featured === true, 'detail'));
      const info = make('div', 'product-detail-info');
      info.append(make('p', 'product-category', item.categoryEn || item.category || 'KITAHAMA VEHICLE'));
      info.append(make('h1', '', item.name));
      info.append(make('p', 'product-description', item.description || '作品の紹介情報は準備中です。'));
      info.append(metaList(item));
      info.append(actionLink(item));
      layout.append(info);
      target.replaceChildren(layout);
      const gallery = createGallery(item);
      if (gallery) target.append(gallery);

      const updates = document.getElementById('product-updates');
      if (updates) {
        updates.replaceChildren();
        if (Array.isArray(item.updates) && item.updates.length) {
          item.updates.forEach((entry) => {
            const row = make('div', 'update-row');
            row.append(make('time', '', entry.date || ''));
            row.append(make('p', '', entry.text || ''));
            updates.append(row);
          });
        } else {
          showMessage(updates, '更新情報はありません。');
        }
      }
    } catch (error) {
      showMessage(target, productLoadErrorMessage(error));
      console.error(error);
    }
  }

  const page = document.body.dataset.page;
  if (page === 'home') renderHome();
  if (page === 'catalog') renderCatalog();
  if (page === 'detail') renderDetail();
})();
