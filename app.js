(() => {
  const { DEFAULT_CATEGORIES, buildDefaultStaples } = window.KAIMONO_DATA;

  const STORAGE_KEYS = {
    STAPLES: 'kaimono_staples_v1',
    SHOPPING: 'kaimono_shopping_v1'
  };

  // アプリ状態
  const state = {
    categories: DEFAULT_CATEGORIES,
    staples: [],
    shopping: [],
    activeTab: 'catalog',
    selectedCategory: 'all',
    searchQuery: '',
    editStaplesMode: false,
    boughtCollapsed: false,
    undoPayload: null,
    toastTimer: null
  };

  // DOM要素
  const el = {
    headerSubtitle: document.getElementById('headerSubtitle'),
    shareBtn: document.getElementById('shareBtn'),
    settingsBtn: document.getElementById('settingsBtn'),

    viewCatalog: document.getElementById('view-catalog'),
    viewShopping: document.getElementById('view-shopping'),
    navCatalog: document.getElementById('navCatalog'),
    navShopping: document.getElementById('navShopping'),
    navShoppingBadge: document.getElementById('navShoppingBadge'),

    catalogSearch: document.getElementById('catalogSearch'),
    clearSearchBtn: document.getElementById('clearSearchBtn'),
    openAddStapleBtn: document.getElementById('openAddStapleBtn'),
    catalogCategoryChips: document.getElementById('catalogCategoryChips'),
    catalogHint: document.getElementById('catalogHint'),
    toggleEditStaplesBtn: document.getElementById('toggleEditStaplesBtn'),
    catalogQuickAdd: document.getElementById('catalogQuickAdd'),
    catalogList: document.getElementById('catalogList'),

    remainingBadge: document.getElementById('remainingBadge'),
    totalMeta: document.getElementById('totalMeta'),
    clearBoughtBtn: document.getElementById('clearBoughtBtn'),
    clearBoughtNote: document.getElementById('clearBoughtNote'),
    progressFill: document.getElementById('progressFill'),

    quickAddForm: document.getElementById('quickAddForm'),
    quickItemName: document.getElementById('quickItemName'),
    quickItemCategory: document.getElementById('quickItemCategory'),
    unboughtList: document.getElementById('unboughtList'),
    emptyShoppingState: document.getElementById('emptyShoppingState'),
    goToCatalogBtn: document.getElementById('goToCatalogBtn'),
    boughtSection: document.getElementById('boughtSection'),
    toggleBoughtBtn: document.getElementById('toggleBoughtBtn'),
    boughtCount: document.getElementById('boughtCount'),
    boughtChevron: document.getElementById('boughtChevron'),
    boughtList: document.getElementById('boughtList'),

    // モーダル類
    addStapleModal: document.getElementById('addStapleModal'),
    addStapleForm: document.getElementById('addStapleForm'),
    newStapleName: document.getElementById('newStapleName'),
    newStapleCategory: document.getElementById('newStapleCategory'),
    newStapleAlsoAdd: document.getElementById('newStapleAlsoAdd'),

    editItemModal: document.getElementById('editItemModal'),
    editItemForm: document.getElementById('editItemForm'),
    editItemId: document.getElementById('editItemId'),
    editItemName: document.getElementById('editItemName'),
    editItemCategory: document.getElementById('editItemCategory'),
    editItemNote: document.getElementById('editItemNote'),
    editQtyMinus: document.getElementById('editQtyMinus'),
    editQtyPlus: document.getElementById('editQtyPlus'),
    editQtyValue: document.getElementById('editQtyValue'),
    deleteShoppingItemBtn: document.getElementById('deleteShoppingItemBtn'),

    settingsModal: document.getElementById('settingsModal'),
    exportDataBtn: document.getElementById('exportDataBtn'),
    importDataInput: document.getElementById('importDataInput'),
    clearAllShoppingBtn: document.getElementById('clearAllShoppingBtn'),
    resetStaplesBtn: document.getElementById('resetStaplesBtn'),

    toast: document.getElementById('toast'),
    toastMessage: document.getElementById('toastMessage'),
    toastUndoBtn: document.getElementById('toastUndoBtn')
  };

  // --- 永続化 ---
  function loadState() {
    try {
      const savedStaples = localStorage.getItem(STORAGE_KEYS.STAPLES);
      state.staples = savedStaples ? JSON.parse(savedStaples) : buildDefaultStaples();
    } catch {
      state.staples = buildDefaultStaples();
    }

    try {
      const savedShopping = localStorage.getItem(STORAGE_KEYS.SHOPPING);
      state.shopping = savedShopping ? JSON.parse(savedShopping) : [];
    } catch {
      state.shopping = [];
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEYS.STAPLES, JSON.stringify(state.staples));
      localStorage.setItem(STORAGE_KEYS.SHOPPING, JSON.stringify(state.shopping));
    } catch (err) {
      console.warn('保存に失敗しました:', err);
    }
  }

  function generateId(prefix) {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function getCategory(id) {
    return state.categories.find((c) => c.id === id) || state.categories[state.categories.length - 1];
  }

  function findShoppingByStaple(stapleId) {
    return state.shopping.find((item) => item.stapleId === stapleId);
  }

  function findStapleById(stapleId) {
    if (!stapleId) return null;
    return state.staples.find((s) => s.id === stapleId) || null;
  }

  function getTodayDateString() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function formatLastPurchased(dateStr) {
    if (!dateStr || typeof dateStr !== 'string') return '';
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
    if (!match) return '';

    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const purchased = new Date(year, month - 1, day);
    if (Number.isNaN(purchased.getTime())) return '';

    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const diffDays = Math.round((today.getTime() - purchased.getTime()) / 86400000);

    const md = `${month}/${day}`;
    if (diffDays === 0) return `前回: ${md} (今日)`;
    if (diffDays === 1) return `前回: ${md} (昨日)`;
    if (diffDays > 1) return `前回: ${md} (${diffDays}日前)`;
    return `前回: ${md}`;
  }

  // --- トースト & 元に戻す ---
  function showToast(message, undoFn = null) {
    clearTimeout(state.toastTimer);
    el.toastMessage.textContent = message;
    state.undoPayload = undoFn;
    el.toastUndoBtn.classList.toggle('hidden', !undoFn);
    el.toast.classList.remove('hidden');

    state.toastTimer = setTimeout(() => {
      el.toast.classList.add('hidden');
      state.undoPayload = null;
    }, undoFn ? 5000 : 2800);
  }

  function snapshotState() {
    return {
      staples: JSON.parse(JSON.stringify(state.staples)),
      shopping: JSON.parse(JSON.stringify(state.shopping))
    };
  }

  function restoreSnapshot(snap) {
    state.staples = snap.staples;
    state.shopping = snap.shopping;
    saveState();
    renderAll();
  }

  // --- タブ切替 ---
  function setActiveTab(tab) {
    state.activeTab = tab;
    const isCatalog = tab === 'catalog';
    el.viewCatalog.classList.toggle('hidden', !isCatalog);
    el.viewShopping.classList.toggle('hidden', isCatalog);
    el.navCatalog.classList.toggle('active', isCatalog);
    el.navShopping.classList.toggle('active', !isCatalog);
    el.headerSubtitle.textContent = isCatalog
      ? '定番をチェックして買い物リストへ'
      : '買った物をタップで横線・買い忘れはそのまま残ります';
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  // --- セレクト初期化 ---
  function populateCategorySelects() {
    const selects = [el.quickItemCategory, el.newStapleCategory, el.editItemCategory];
    selects.forEach((select) => {
      select.innerHTML = '';
      state.categories.forEach((cat) => {
        const opt = document.createElement('option');
        opt.value = cat.id;
        opt.textContent = `${cat.icon} ${cat.label}`;
        select.appendChild(opt);
      });
    });
    el.quickItemCategory.value = 'other';
  }

  // --- 描画: バッジ ---
  function renderNavBadge() {
    const unboughtCount = state.shopping.filter((i) => !i.bought).length;
    if (unboughtCount > 0) {
      el.navShoppingBadge.textContent = unboughtCount > 99 ? '99+' : String(unboughtCount);
      el.navShoppingBadge.classList.remove('hidden');
    } else {
      el.navShoppingBadge.classList.add('hidden');
    }
  }

  // --- 描画: 定番カタログ ---
  function renderCatalog() {
    // ジャンルチップ
    el.catalogCategoryChips.innerHTML = '';
    const allChip = document.createElement('button');
    allChip.type = 'button';
    allChip.className = `cat-chip ${state.selectedCategory === 'all' ? 'active' : ''}`;
    const totalSelected = state.shopping.filter((i) => i.stapleId).length;
    allChip.innerHTML = `<span>すべて</span>${totalSelected > 0 ? `<span class="cat-chip-count">${totalSelected}</span>` : ''}`;
    allChip.addEventListener('click', () => {
      state.selectedCategory = 'all';
      renderCatalog();
    });
    el.catalogCategoryChips.appendChild(allChip);

    state.categories.forEach((cat) => {
      const catStaples = state.staples.filter((s) => s.categoryId === cat.id);
      if (catStaples.length === 0 && cat.id === 'other') return;

      const selectedInCat = catStaples.filter((s) => Boolean(findShoppingByStaple(s.id))).length;
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = `cat-chip ${state.selectedCategory === cat.id ? 'active' : ''}`;
      chip.innerHTML = `<span>${cat.icon} ${cat.label}</span>${selectedInCat > 0 ? `<span class="cat-chip-count">${selectedInCat}</span>` : ''}`;
      chip.addEventListener('click', () => {
        state.selectedCategory = cat.id;
        renderCatalog();
      });
      el.catalogCategoryChips.appendChild(chip);
    });

    // 編集モード表示
    el.toggleEditStaplesBtn.classList.toggle('active', state.editStaplesMode);
    el.toggleEditStaplesBtn.textContent = state.editStaplesMode ? '整理を完了' : '定番を整理';
    el.catalogHint.textContent = state.editStaplesMode
      ? '✕を押すと不要な定番を削除できます'
      : 'タップすると買い物リストに入ります';

    // 検索クリアボタン
    const q = state.searchQuery.trim();
    el.clearSearchBtn.classList.toggle('hidden', q.length === 0);

    // 検索語が完全一致しない場合、クイック追加バナーを表示
    const exactMatch = q && state.staples.some((s) => s.name === q);
    if (q && !exactMatch) {
      el.catalogQuickAdd.classList.remove('hidden');
      el.catalogQuickAdd.innerHTML = '';
      const span = document.createElement('span');
      span.className = 'quick-add-banner-text';
      span.textContent = `「${q}」を定番に新しく登録しますか？`;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn-primary-sm';
      btn.textContent = '＋ 定番に追加';
      btn.style.padding = '8px 14px';
      btn.addEventListener('click', () => openAddStapleModal(q));
      el.catalogQuickAdd.append(span, btn);
    } else {
      el.catalogQuickAdd.classList.add('hidden');
    }

    // カテゴリごとのカード描画
    el.catalogList.innerHTML = '';
    const qLower = q.toLowerCase();

    const targetCategories = state.selectedCategory === 'all'
      ? state.categories
      : state.categories.filter((c) => c.id === state.selectedCategory);

    let renderedCount = 0;

    targetCategories.forEach((cat) => {
      const items = state.staples.filter((s) => {
        if (s.categoryId !== cat.id) return false;
        if (!qLower) return true;
        return s.name.toLowerCase().includes(qLower);
      });

      if (items.length === 0) return;
      renderedCount += items.length;

      const card = document.createElement('section');
      card.className = 'category-card';

      const selectedCount = items.filter((s) => Boolean(findShoppingByStaple(s.id))).length;
      const header = document.createElement('div');
      header.className = 'category-card-header';
      header.innerHTML = `
        <h2 class="category-title"><span>${cat.icon}</span><span>${cat.label}</span></h2>
        ${selectedCount > 0 ? `<span class="category-badge">${selectedCount}点 選択中</span>` : ''}
      `;
      card.appendChild(header);

      const grid = document.createElement('div');
      grid.className = 'staple-grid';

      items.forEach((staple) => {
        const linked = findShoppingByStaple(staple.id);
        const isSelected = Boolean(linked);
        const isBought = Boolean(linked && linked.bought);

        const btn = document.createElement('div');
        btn.className = `staple-btn${isSelected ? ' selected' : ''}${isBought ? ' bought' : ''}`;
        btn.setAttribute('role', 'button');
        btn.setAttribute('tabindex', '0');
        btn.setAttribute('aria-pressed', String(isSelected));

        const check = document.createElement('span');
        check.className = 'staple-check';
        check.textContent = isSelected ? '✓' : '';

        const textWrap = document.createElement('span');
        textWrap.className = 'staple-text-wrap';

        const name = document.createElement('span');
        name.className = 'staple-name';
        name.textContent = staple.name;
        textWrap.appendChild(name);

        if (isSelected && staple.lastPurchasedDate) {
          const formatted = formatLastPurchased(staple.lastPurchasedDate);
          if (formatted) {
            const lastDateEl = document.createElement('span');
            lastDateEl.className = 'last-purchased-label';
            lastDateEl.textContent = formatted;
            textWrap.appendChild(lastDateEl);
          }
        }

        btn.append(check, textWrap);

        if (!state.editStaplesMode && linked && linked.qty > 1) {
          const qtyTag = document.createElement('span');
          qtyTag.className = 'staple-qty-tag';
          qtyTag.textContent = `×${linked.qty}`;
          btn.appendChild(qtyTag);
        }

        if (state.editStaplesMode) {
          const delBtn = document.createElement('button');
          delBtn.type = 'button';
          delBtn.className = 'staple-delete-btn';
          delBtn.textContent = '✕';
          delBtn.title = `${staple.name}を定番から削除`;
          delBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            deleteStaple(staple.id);
          });
          btn.appendChild(delBtn);
        }

        const handleToggle = () => {
          if (state.editStaplesMode) return;
          toggleStapleSelection(staple);
        };

        btn.addEventListener('click', handleToggle);
        btn.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleToggle();
          }
        });

        grid.appendChild(btn);
      });

      card.appendChild(grid);
      el.catalogList.appendChild(card);
    });

    if (renderedCount === 0) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.innerHTML = `
        <div class="empty-illustration">🔍</div>
        <h2>該当する定番が見つかりません</h2>
        <p>上の「＋ 定番に追加」からご家庭の定番アイテムを登録できます。</p>
      `;
      el.catalogList.appendChild(empty);
    }
  }

  // --- 描画: 買い物リスト ---
  function renderShopping() {
    const total = state.shopping.length;
    const boughtItems = state.shopping.filter((i) => i.bought);
    const unboughtItems = state.shopping.filter((i) => !i.bought);
    const boughtCount = boughtItems.length;
    const remainingCount = unboughtItems.length;

    // サマリーカード更新
    el.remainingBadge.textContent = total === 0
      ? 'リストは空です'
      : remainingCount === 0
        ? 'すべてカゴに入れました！'
        : `残り ${remainingCount} 点`;
    el.totalMeta.textContent = total > 0 ? `（全 ${total} 点・購入済 ${boughtCount} 点）` : '';

    const progress = total > 0 ? Math.round((boughtCount / total) * 100) : 0;
    el.progressFill.style.width = `${progress}%`;

    const hasBought = boughtCount > 0;
    el.clearBoughtBtn.classList.toggle('hidden', !hasBought);
    el.clearBoughtNote.classList.toggle('hidden', !hasBought);
    if (hasBought) {
      el.clearBoughtBtn.textContent = `買ったものだけクリア (${boughtCount})`;
    }

    // 空状態
    el.emptyShoppingState.classList.toggle('hidden', total > 0);

    // 未購入リスト（ジャンル別・売り場順）
    el.unboughtList.innerHTML = '';
    if (unboughtItems.length > 0) {
      state.categories.forEach((cat) => {
        const items = unboughtItems.filter((i) => i.categoryId === cat.id);
        if (items.length === 0) return;

        const groupCard = document.createElement('section');
        groupCard.className = 'shopping-group-card';

        const groupHeader = document.createElement('div');
        groupHeader.className = 'shopping-group-header';
        groupHeader.innerHTML = `<span>${cat.icon} ${cat.label}</span><span>${items.length}点</span>`;
        groupCard.appendChild(groupHeader);

        items.forEach((item) => {
          groupCard.appendChild(createShoppingRow(item));
        });

        el.unboughtList.appendChild(groupCard);
      });
    } else if (total > 0) {
      const doneCard = document.createElement('div');
      doneCard.className = 'empty-state';
      doneCard.innerHTML = `
        <div class="empty-illustration">🎉</div>
        <h2>お買いもの完了です！</h2>
        <p>上の「買ったものだけクリア」を押すと、次回に向けてリストがきれいになります。</p>
      `;
      el.unboughtList.appendChild(doneCard);
    }

    // 購入済みセクション
    el.boughtSection.classList.toggle('hidden', boughtCount === 0);
    el.boughtCount.textContent = String(boughtCount);
    el.boughtChevron.textContent = state.boughtCollapsed ? '▸' : '▾';
    el.toggleBoughtBtn.setAttribute('aria-expanded', String(!state.boughtCollapsed));
    el.boughtList.classList.toggle('hidden', state.boughtCollapsed);
    el.boughtList.innerHTML = '';

    if (boughtCount > 0 && !state.boughtCollapsed) {
      boughtItems.forEach((item) => {
        el.boughtList.appendChild(createShoppingRow(item));
      });
    }
  }

  function createShoppingRow(item) {
    const row = document.createElement('div');
    row.className = `shopping-row${item.bought ? ' is-bought' : ''}`;

    const mainBtn = document.createElement('button');
    mainBtn.type = 'button';
    mainBtn.className = 'shopping-row-main';
    mainBtn.addEventListener('click', () => toggleItemBought(item.id));

    const circle = document.createElement('span');
    circle.className = 'check-circle';
    circle.textContent = item.bought ? '✓' : '';

    const textWrap = document.createElement('span');
    textWrap.className = 'item-text-wrap';

    const nameEl = document.createElement('span');
    nameEl.className = 'item-name';
    nameEl.textContent = item.name;
    textWrap.appendChild(nameEl);

    const linkedStaple = findStapleById(item.stapleId);
    if (linkedStaple && linkedStaple.lastPurchasedDate) {
      const formatted = formatLastPurchased(linkedStaple.lastPurchasedDate);
      if (formatted) {
        const lastDateEl = document.createElement('span');
        lastDateEl.className = 'last-purchased-label';
        lastDateEl.textContent = formatted;
        textWrap.appendChild(lastDateEl);
      }
    }

    if (item.note) {
      const noteEl = document.createElement('span');
      noteEl.className = 'item-note';
      noteEl.textContent = `メモ：${item.note}`;
      textWrap.appendChild(noteEl);
    }

    mainBtn.append(circle, textWrap);

    const controls = document.createElement('div');
    controls.className = 'item-controls';

    if (!item.bought) {
      const stepper = document.createElement('div');
      stepper.className = 'qty-stepper';

      const minusBtn = document.createElement('button');
      minusBtn.type = 'button';
      minusBtn.className = 'qty-step-btn';
      minusBtn.textContent = '−';
      minusBtn.setAttribute('aria-label', `${item.name}の数量を減らす`);
      minusBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        adjustItemQty(item.id, -1);
      });

      const qtySpan = document.createElement('span');
      qtySpan.className = 'qty-num';
      qtySpan.textContent = String(item.qty || 1);

      const plusBtn = document.createElement('button');
      plusBtn.type = 'button';
      plusBtn.className = 'qty-step-btn';
      plusBtn.textContent = '＋';
      plusBtn.setAttribute('aria-label', `${item.name}の数量を増やす`);
      plusBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        adjustItemQty(item.id, 1);
      });

      stepper.append(minusBtn, qtySpan, plusBtn);
      controls.appendChild(stepper);
    } else if (item.qty > 1) {
      const qtyLabel = document.createElement('span');
      qtyLabel.className = 'staple-qty-tag';
      qtyLabel.textContent = `×${item.qty}`;
      controls.appendChild(qtyLabel);
    }

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'row-edit-btn';
    editBtn.textContent = '✎';
    editBtn.title = 'メモ・数量を編集';
    editBtn.setAttribute('aria-label', `${item.name}を編集`);
    editBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      openEditItemModal(item.id);
    });

    controls.appendChild(editBtn);
    row.append(mainBtn, controls);
    return row;
  }

  function renderAll() {
    renderNavBadge();
    renderCatalog();
    renderShopping();
  }

  // --- アクション ---
  function toggleStapleSelection(staple) {
    const existingIdx = state.shopping.findIndex((i) => i.stapleId === staple.id);
    if (existingIdx >= 0) {
      state.shopping.splice(existingIdx, 1);
    } else {
      state.shopping.push({
        id: generateId('shop'),
        stapleId: staple.id,
        name: staple.name,
        categoryId: staple.categoryId,
        qty: 1,
        note: '',
        bought: false,
        createdAt: Date.now()
      });
    }
    saveState();
    renderAll();
  }

  function deleteStaple(stapleId) {
    const target = state.staples.find((s) => s.id === stapleId);
    if (!target) return;
    const snap = snapshotState();
    state.staples = state.staples.filter((s) => s.id !== stapleId);
    saveState();
    renderAll();
    showToast(`「${target.name}」を定番から削除しました`, () => restoreSnapshot(snap));
  }

  function toggleItemBought(itemId) {
    const item = state.shopping.find((i) => i.id === itemId);
    if (!item) return;
    item.bought = !item.bought;
    saveState();
    renderAll();
  }

  function adjustItemQty(itemId, delta) {
    const item = state.shopping.find((i) => i.id === itemId);
    if (!item) return;
    const next = Math.max(1, Math.min(99, (item.qty || 1) + delta));
    item.qty = next;
    saveState();
    renderAll();
  }

  function clearBoughtItems() {
    const boughtItems = state.shopping.filter((i) => i.bought);
    const boughtCount = boughtItems.length;
    if (boughtCount === 0) return;

    const snap = snapshotState();
    const todayStr = getTodayDateString();
    boughtItems.forEach((item) => {
      if (!item.stapleId) return;
      const staple = findStapleById(item.stapleId);
      if (staple) {
        staple.lastPurchasedDate = todayStr;
      }
    });

    const remaining = state.shopping.filter((i) => !i.bought);
    state.shopping = remaining;
    saveState();
    renderAll();

    const msg = remaining.length > 0
      ? `購入済み${boughtCount}点をクリア（未購入${remaining.length}点は残しました）`
      : `購入済み${boughtCount}点をすべてクリアしました`;
    showToast(msg, () => restoreSnapshot(snap));
  }

  // --- モーダル制御 ---
  function openModal(modalEl) {
    modalEl.classList.remove('hidden');
  }

  function closeModal(modalEl) {
    modalEl.classList.add('hidden');
  }

  function openAddStapleModal(prefillName = '') {
    el.newStapleName.value = prefillName;
    el.newStapleCategory.value = state.selectedCategory !== 'all' ? state.selectedCategory : 'produce';
    el.newStapleAlsoAdd.checked = true;
    openModal(el.addStapleModal);
    setTimeout(() => el.newStapleName.focus(), 50);
  }

  function openEditItemModal(itemId) {
    const item = state.shopping.find((i) => i.id === itemId);
    if (!item) return;
    el.editItemId.value = item.id;
    el.editItemName.value = item.name;
    el.editItemCategory.value = item.categoryId;
    el.editItemNote.value = item.note || '';
    el.editQtyValue.textContent = String(item.qty || 1);
    openModal(el.editItemModal);
  }

  // --- 共有 / コピー ---
  async function shareShoppingList() {
    const unbought = state.shopping.filter((i) => !i.bought);
    if (unbought.length === 0) {
      showToast('共有する未購入アイテムがありません');
      return;
    }

    const lines = [`🛒 買い物リスト（残り${unbought.length}点）`];
    state.categories.forEach((cat) => {
      const items = unbought.filter((i) => i.categoryId === cat.id);
      if (items.length === 0) return;
      lines.push('');
      lines.push(`${cat.icon} ${cat.label}`);
      items.forEach((item) => {
        const qtyPart = item.qty > 1 ? ` ×${item.qty}` : '';
        const notePart = item.note ? `（${item.note}）` : '';
        lines.push(`・${item.name}${qtyPart}${notePart}`);
      });
    });

    const text = lines.join('\n');

    if (navigator.share) {
      try {
        await navigator.share({ title: 'いつもの買い物リスト', text });
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }

    try {
      await navigator.clipboard.writeText(text);
      showToast('リストをコピーしました（LINE等に貼れます）');
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      showToast('リストをコピーしました（LINE等に貼れます）');
    }
  }

  // --- バックアップ書き出し / 読み込み ---
  function exportBackup() {
    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      staples: state.staples,
      shopping: state.shopping
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kaimono-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('バックアップファイルを保存しました');
  }

  function importBackup(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!Array.isArray(parsed.staples) || !Array.isArray(parsed.shopping)) {
          throw new Error('Invalid format');
        }
        const snap = snapshotState();
        state.staples = parsed.staples;
        state.shopping = parsed.shopping;
        saveState();
        renderAll();
        closeModal(el.settingsModal);
        showToast('バックアップを読み込みました', () => restoreSnapshot(snap));
      } catch {
        showToast('ファイルの形式が正しくありません');
      }
    };
    reader.readAsText(file);
  }

  // --- イベント登録 ---
  function bindEvents() {
    el.navCatalog.addEventListener('click', () => setActiveTab('catalog'));
    el.navShopping.addEventListener('click', () => setActiveTab('shopping'));
    el.goToCatalogBtn.addEventListener('click', () => setActiveTab('catalog'));

    el.shareBtn.addEventListener('click', shareShoppingList);
    el.settingsBtn.addEventListener('click', () => openModal(el.settingsModal));

    // カタログ検索・追加・整理
    el.catalogSearch.addEventListener('input', (e) => {
      state.searchQuery = e.target.value;
      renderCatalog();
    });

    el.clearSearchBtn.addEventListener('click', () => {
      state.searchQuery = '';
      el.catalogSearch.value = '';
      renderCatalog();
      el.catalogSearch.focus();
    });

    el.openAddStapleBtn.addEventListener('click', () => openAddStapleModal(state.searchQuery.trim()));

    el.toggleEditStaplesBtn.addEventListener('click', () => {
      state.editStaplesMode = !state.editStaplesMode;
      renderCatalog();
    });

    // 定番追加フォーム
    el.addStapleForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = el.newStapleName.value.trim();
      const categoryId = el.newStapleCategory.value;
      if (!name) return;

      const existing = state.staples.find((s) => s.name === name && s.categoryId === categoryId);
      let staple = existing;
      if (!staple) {
        staple = {
          id: generateId('staple'),
          name,
          categoryId,
          isCustom: true
        };
        state.staples.push(staple);
      }

      if (el.newStapleAlsoAdd.checked && !findShoppingByStaple(staple.id)) {
        state.shopping.push({
          id: generateId('shop'),
          stapleId: staple.id,
          name: staple.name,
          categoryId: staple.categoryId,
          qty: 1,
          note: '',
          bought: false,
          createdAt: Date.now()
        });
      }

      state.searchQuery = '';
      el.catalogSearch.value = '';
      saveState();
      renderAll();
      closeModal(el.addStapleModal);
      showToast(`「${name}」を定番に登録しました`);
    });

    // 臨時アイテム追加フォーム
    el.quickAddForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = el.quickItemName.value.trim();
      if (!name) return;
      const categoryId = el.quickItemCategory.value || 'other';

      state.shopping.push({
        id: generateId('shop'),
        stapleId: null,
        name,
        categoryId,
        qty: 1,
        note: '',
        bought: false,
        createdAt: Date.now()
      });

      el.quickItemName.value = '';
      saveState();
      renderAll();
      showToast(`「${name}」を買い物リストに追加しました`);
    });

    // 購入済みクリア・折りたたみ
    el.clearBoughtBtn.addEventListener('click', clearBoughtItems);
    el.toggleBoughtBtn.addEventListener('click', () => {
      state.boughtCollapsed = !state.boughtCollapsed;
      renderShopping();
    });

    // 編集モーダル
    el.editQtyMinus.addEventListener('click', () => {
      const val = Math.max(1, Number(el.editQtyValue.textContent) - 1);
      el.editQtyValue.textContent = String(val);
    });
    el.editQtyPlus.addEventListener('click', () => {
      const val = Math.min(99, Number(el.editQtyValue.textContent) + 1);
      el.editQtyValue.textContent = String(val);
    });

    el.editItemForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const id = el.editItemId.value;
      const item = state.shopping.find((i) => i.id === id);
      if (!item) return;

      const name = el.editItemName.value.trim();
      if (!name) return;

      item.name = name;
      item.categoryId = el.editItemCategory.value;
      item.note = el.editItemNote.value.trim();
      item.qty = Math.max(1, Number(el.editQtyValue.textContent) || 1);

      saveState();
      renderAll();
      closeModal(el.editItemModal);
      showToast('変更を保存しました');
    });

    el.deleteShoppingItemBtn.addEventListener('click', () => {
      const id = el.editItemId.value;
      const target = state.shopping.find((i) => i.id === id);
      if (!target) return;
      const snap = snapshotState();
      state.shopping = state.shopping.filter((i) => i.id !== id);
      saveState();
      renderAll();
      closeModal(el.editItemModal);
      showToast(`「${target.name}」をリストから削除しました`, () => restoreSnapshot(snap));
    });

    // 設定モーダル
    el.exportDataBtn.addEventListener('click', exportBackup);
    el.importDataInput.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (file) importBackup(file);
      e.target.value = '';
    });

    el.clearAllShoppingBtn.addEventListener('click', () => {
      if (state.shopping.length === 0) {
        showToast('買い物リストはすでに空です');
        return;
      }
      const snap = snapshotState();
      state.shopping = [];
      saveState();
      renderAll();
      closeModal(el.settingsModal);
      showToast('買い物リストをすべて空にしました', () => restoreSnapshot(snap));
    });

    el.resetStaplesBtn.addEventListener('click', () => {
      const snap = snapshotState();
      state.staples = buildDefaultStaples();
      saveState();
      renderAll();
      closeModal(el.settingsModal);
      showToast('定番リストを初期状態に戻しました', () => restoreSnapshot(snap));
    });

    // モーダル閉じる共通
    document.querySelectorAll('[data-close]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = document.getElementById(btn.getAttribute('data-close'));
        if (target) closeModal(target);
      });
    });

    [el.addStapleModal, el.editItemModal, el.settingsModal].forEach((backdrop) => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) closeModal(backdrop);
      });
    });

    // トースト「元に戻す」
    el.toastUndoBtn.addEventListener('click', () => {
      if (typeof state.undoPayload === 'function') {
        const fn = state.undoPayload;
        state.undoPayload = null;
        el.toast.classList.add('hidden');
        fn();
        showToast('元に戻しました');
      }
    });
  }

  // --- PWA Service Worker 登録 ---
  function registerServiceWorker() {
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('./sw.js').catch(() => {
        // ローカル検証等で失敗してもアプリ動作には影響しない
      });
    }
  }

  // --- 初期化 ---
  function init() {
    loadState();
    populateCategorySelects();
    bindEvents();
    renderAll();

    // 未購入アイテムがあればすぐ買い物リストを表示、空なら定番から選ぶを表示
    const hasUnbought = state.shopping.some((i) => !i.bought);
    setActiveTab(hasUnbought ? 'shopping' : 'catalog');

    registerServiceWorker();
  }

  init();
})();
