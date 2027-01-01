(() => {
  const {
    DEFAULT_CATEGORIES,
    buildDefaultStaples,
    matchesStapleQuery,
    isExactStapleMatch
  } = window.KAIMONO_DATA;
  const { engine: syncEngine, normalizeShoppingItem, normalizeStaple } = window.KAIMONO_SYNC;
  const {
    PREFERENCE_OPTIONS,
    isFoodCategory,
    extractTodayFoodIngredients,
    buildExternalSearchLinks,
    fetchRecipeSuggestions
  } = window.KAIMONO_RECIPES;

  const state = {
    categories: DEFAULT_CATEGORIES,
    staples: [],
    shopping: [],
    purchaseLogs: [],
    savedRecipes: [],
    activeTab: 'shopping', // 'shopping' | 'deferred' | 'catalog'
    selectedCategory: 'all',
    searchQuery: '',
    editStaplesMode: false,
    boughtCollapsed: false,
    undoPayload: null,
    toastActionFn: null,
    toastTimer: null,

    // レシピモーダル状態
    recipeSubTab: 'suggest', // 'suggest' | 'saved'
    recipeIngredients: [], // [{ name, selected }]
    recipePreferences: new Set(),
    generatedRecipes: [],
    isGeneratingRecipes: false
  };

  const el = {
    syncStatusPill: document.getElementById('syncStatusPill'),
    syncDot: document.getElementById('syncDot'),
    syncStatusText: document.getElementById('syncStatusText'),
    openRecipeHeaderBtn: document.getElementById('openRecipeHeaderBtn'),
    recipeHeaderDot: document.getElementById('recipeHeaderDot'),
    familyShareBtn: document.getElementById('familyShareBtn'),
    shareBtn: document.getElementById('shareBtn'),
    settingsBtn: document.getElementById('settingsBtn'),

    viewShopping: document.getElementById('view-shopping'),
    viewDeferred: document.getElementById('view-deferred'),
    viewCatalog: document.getElementById('view-catalog'),
    navShopping: document.getElementById('navShopping'),
    navDeferred: document.getElementById('navDeferred'),
    navCatalog: document.getElementById('navCatalog'),
    navShoppingBadge: document.getElementById('navShoppingBadge'),
    navDeferredBadge: document.getElementById('navDeferredBadge'),

    remainingBadge: document.getElementById('remainingBadge'),
    totalMeta: document.getElementById('totalMeta'),
    finishShoppingBtn: document.getElementById('finishShoppingBtn'),
    clearBoughtNote: document.getElementById('clearBoughtNote'),
    progressFill: document.getElementById('progressFill'),

    todayRecipeBanner: document.getElementById('todayRecipeBanner'),
    todayRecipeBannerSub: document.getElementById('todayRecipeBannerSub'),
    openRecipeBannerBtn: document.getElementById('openRecipeBannerBtn'),

    quickAddForm: document.getElementById('quickAddForm'),
    quickItemName: document.getElementById('quickItemName'),
    quickItemCategory: document.getElementById('quickItemCategory'),
    unboughtList: document.getElementById('unboughtList'),
    emptyShoppingState: document.getElementById('emptyShoppingState'),
    goToCatalogBtn: document.getElementById('goToCatalogBtn'),
    goToDeferredFromEmptyBtn: document.getElementById('goToDeferredFromEmptyBtn'),

    boughtSection: document.getElementById('boughtSection'),
    toggleBoughtBtn: document.getElementById('toggleBoughtBtn'),
    openRecipeFromBoughtBtn: document.getElementById('openRecipeFromBoughtBtn'),
    boughtCount: document.getElementById('boughtCount'),
    boughtChevron: document.getElementById('boughtChevron'),
    boughtList: document.getElementById('boughtList'),

    deferredCountText: document.getElementById('deferredCountText'),
    restoreAllDeferredBtn: document.getElementById('restoreAllDeferredBtn'),
    deferredList: document.getElementById('deferredList'),
    emptyDeferredState: document.getElementById('emptyDeferredState'),

    catalogSearch: document.getElementById('catalogSearch'),
    clearSearchBtn: document.getElementById('clearSearchBtn'),
    openAddStapleBtn: document.getElementById('openAddStapleBtn'),
    catalogCategoryChips: document.getElementById('catalogCategoryChips'),
    catalogHint: document.getElementById('catalogHint'),
    toggleEditStaplesBtn: document.getElementById('toggleEditStaplesBtn'),
    catalogQuickAdd: document.getElementById('catalogQuickAdd'),
    catalogList: document.getElementById('catalogList'),

    // 買い物終了モーダル
    finishShoppingModal: document.getElementById('finishShoppingModal'),
    finishShoppingForm: document.getElementById('finishShoppingForm'),
    finishShoppingSummaryText: document.getElementById('finishShoppingSummaryText'),

    // レシピモーダル
    recipeModal: document.getElementById('recipeModal'),
    recipeTabSuggest: document.getElementById('recipeTabSuggest'),
    recipeTabSaved: document.getElementById('recipeTabSaved'),
    savedRecipesCount: document.getElementById('savedRecipesCount'),
    recipeSuggestPane: document.getElementById('recipeSuggestPane'),
    recipeSavedPane: document.getElementById('recipeSavedPane'),
    recipeIngredientChips: document.getElementById('recipeIngredientChips'),
    addManualIngredientForm: document.getElementById('addManualIngredientForm'),
    manualIngredientInput: document.getElementById('manualIngredientInput'),
    recipePreferenceChips: document.getElementById('recipePreferenceChips'),
    generateRecipesBtn: document.getElementById('generateRecipesBtn'),
    recipeApiNotice: document.getElementById('recipeApiNotice'),
    recipeResultsList: document.getElementById('recipeResultsList'),
    bulkSearchKeywordPreview: document.getElementById('bulkSearchKeywordPreview'),
    bulkExternalLinks: document.getElementById('bulkExternalLinks'),
    savedRecipesList: document.getElementById('savedRecipesList'),
    emptySavedRecipes: document.getElementById('emptySavedRecipes'),

    // 家族共有モーダル
    familyModal: document.getElementById('familyModal'),
    familyModalSyncStatus: document.getElementById('familyModalSyncStatus'),
    familyInviteCodeDisplay: document.getElementById('familyInviteCodeDisplay'),
    familyMembersCount: document.getElementById('familyMembersCount'),
    familyMembersList: document.getElementById('familyMembersList'),
    familyMembersHint: document.getElementById('familyMembersHint'),
    refreshFamilyBtn: document.getElementById('refreshFamilyBtn'),
    memberNameInput: document.getElementById('memberNameInput'),
    saveMemberNameBtn: document.getElementById('saveMemberNameBtn'),
    memberNameFeedback: document.getElementById('memberNameFeedback'),
    copyInviteLinkBtn: document.getElementById('copyInviteLinkBtn'),
    copyInviteCodeBtn: document.getElementById('copyInviteCodeBtn'),
    joinFamilyForm: document.getElementById('joinFamilyForm'),
    joinCodeInput: document.getElementById('joinCodeInput'),
    createNewFamilyBtn: document.getElementById('createNewFamilyBtn'),

    // 定番追加モーダル
    addStapleModal: document.getElementById('addStapleModal'),
    addStapleForm: document.getElementById('addStapleForm'),
    newStapleName: document.getElementById('newStapleName'),
    newStapleCategory: document.getElementById('newStapleCategory'),
    newStapleAlsoAdd: document.getElementById('newStapleAlsoAdd'),

    // アイテム編集モーダル
    editItemModal: document.getElementById('editItemModal'),
    editItemForm: document.getElementById('editItemForm'),
    editItemId: document.getElementById('editItemId'),
    editItemName: document.getElementById('editItemName'),
    editItemCategory: document.getElementById('editItemCategory'),
    editItemStatus: document.getElementById('editItemStatus'),
    editItemNote: document.getElementById('editItemNote'),
    editQtyMinus: document.getElementById('editQtyMinus'),
    editQtyPlus: document.getElementById('editQtyPlus'),
    editQtyValue: document.getElementById('editQtyValue'),
    editItemMetaInfo: document.getElementById('editItemMetaInfo'),
    deleteShoppingItemBtn: document.getElementById('deleteShoppingItemBtn'),

    // 設定モーダル
    settingsModal: document.getElementById('settingsModal'),
    exportDataBtn: document.getElementById('exportDataBtn'),
    importDataInput: document.getElementById('importDataInput'),
    clearAllShoppingBtn: document.getElementById('clearAllShoppingBtn'),
    resetStaplesBtn: document.getElementById('resetStaplesBtn'),

    toast: document.getElementById('toast'),
    toastMessage: document.getElementById('toastMessage'),
    toastActionBtn: document.getElementById('toastActionBtn'),
    toastUndoBtn: document.getElementById('toastUndoBtn')
  };

  // --- ユーティリティ ---
  function generateId(prefix) {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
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

  function findShoppingByStaple(stapleId) {
    return state.shopping.find((item) => item.stapleId === stapleId);
  }

  function findStapleById(stapleId) {
    if (!stapleId) return null;
    return state.staples.find((s) => s.id === stapleId) || null;
  }

  function persistAndSync() {
    // 7日以上前の購入ログは自動整理
    const today = getTodayDateString();
    state.purchaseLogs = (state.purchaseLogs || []).filter((log) => {
      if (!log.purchasedDate) return false;
      return log.purchasedDate >= today || log.purchasedDate === today;
    });

    syncEngine.pushState({
      staples: state.staples,
      shopping: state.shopping,
      purchaseLogs: state.purchaseLogs,
      savedRecipes: state.savedRecipes
    });
  }

  function snapshotState() {
    return {
      staples: JSON.parse(JSON.stringify(state.staples)),
      shopping: JSON.parse(JSON.stringify(state.shopping)),
      purchaseLogs: JSON.parse(JSON.stringify(state.purchaseLogs)),
      savedRecipes: JSON.parse(JSON.stringify(state.savedRecipes))
    };
  }

  function restoreSnapshot(snap) {
    state.staples = snap.staples;
    state.shopping = snap.shopping;
    state.purchaseLogs = snap.purchaseLogs || [];
    state.savedRecipes = snap.savedRecipes || [];
    persistAndSync();
    renderAll();
  }

  function showToast(message, options = {}) {
    clearTimeout(state.toastTimer);
    const undoFn = typeof options === 'function' ? options : options.undoFn || null;
    const actionLabel = typeof options === 'object' ? options.actionLabel : null;
    const actionFn = typeof options === 'object' ? options.actionFn : null;

    el.toastMessage.textContent = message;
    state.undoPayload = undoFn;
    state.toastActionFn = actionFn;

    el.toastUndoBtn.classList.toggle('hidden', !undoFn);
    if (actionLabel && actionFn) {
      el.toastActionBtn.textContent = actionLabel;
      el.toastActionBtn.classList.remove('hidden');
    } else {
      el.toastActionBtn.classList.add('hidden');
    }

    el.toast.classList.remove('hidden');
    state.toastTimer = setTimeout(() => {
      el.toast.classList.add('hidden');
      state.undoPayload = null;
      state.toastActionFn = null;
    }, undoFn || actionFn ? 5500 : 2800);
  }

  async function copyTextToClipboard(text) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
  }

  // --- タブ切替 ---
  function setActiveTab(tab) {
    state.activeTab = tab;
    el.viewShopping.classList.toggle('hidden', tab !== 'shopping');
    el.viewDeferred.classList.toggle('hidden', tab !== 'deferred');
    el.viewCatalog.classList.toggle('hidden', tab !== 'catalog');

    el.navShopping.classList.toggle('active', tab === 'shopping');
    el.navDeferred.classList.toggle('active', tab === 'deferred');
    el.navCatalog.classList.toggle('active', tab === 'catalog');
    renderActiveView();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function populateCategorySelects() {
    [el.quickItemCategory, el.newStapleCategory, el.editItemCategory].forEach((select) => {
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

  // --- 同期ステータス & メンバー一覧表示 ---
  function renderSyncStatus(statusInfo = syncEngine.getStatusInfo()) {
    el.syncStatusText.textContent = `${statusInfo.label}・${syncEngine.profile.memberName}`;
    el.syncDot.classList.toggle('offline', !statusInfo.online);
    el.familyModalSyncStatus.textContent = statusInfo.label;
    el.familyInviteCodeDisplay.textContent = syncEngine.profile.familyCode;
    el.memberNameInput.value = syncEngine.profile.memberName;
    renderFamilyMembers();
  }

  function renderFamilyMembers() {
    const members = syncEngine.members && syncEngine.members.length > 0
      ? syncEngine.members
      : [{ displayName: syncEngine.profile.memberName, isSelf: true }];

    el.familyMembersCount.textContent = String(members.length);
    el.familyMembersList.innerHTML = '';

    members.forEach((m) => {
      const chip = document.createElement('span');
      chip.className = `member-chip${m.isSelf ? ' is-self' : ''}`;
      const avatar = document.createElement('span');
      avatar.setAttribute('aria-hidden', 'true');
      avatar.textContent = '👤';
      const nameSpan = document.createElement('span');
      nameSpan.textContent = m.displayName || 'メンバー';
      chip.append(avatar, nameSpan);
      if (m.isSelf) {
        const selfTag = document.createElement('span');
        selfTag.className = 'member-self-tag';
        selfTag.textContent = 'あなた';
        chip.appendChild(selfTag);
      }
      el.familyMembersList.appendChild(chip);
    });

    if (members.length >= 2) {
      el.familyMembersHint.textContent = `✓ ${members.length}人でリアルタイム同期中です！`;
      el.familyMembersHint.classList.remove('is-solo');
    } else {
      el.familyMembersHint.textContent = '※ まだ1人だけのグループです。下の招待リンクまたはコードをパートナーに送って参加してもらってください。';
      el.familyMembersHint.classList.add('is-solo');
    }
  }

  // --- 描画: バッジ & レシピ導線 ---
  function renderBadgesAndRecipeCta() {
    const toBuyCount = state.shopping.filter((i) => i.status === 'to_buy').length;
    const deferredCount = state.shopping.filter((i) => i.status === 'deferred').length;

    if (toBuyCount > 0) {
      el.navShoppingBadge.textContent = toBuyCount > 99 ? '99+' : String(toBuyCount);
      el.navShoppingBadge.classList.remove('hidden');
    } else {
      el.navShoppingBadge.classList.add('hidden');
    }

    if (deferredCount > 0) {
      el.navDeferredBadge.textContent = deferredCount > 99 ? '99+' : String(deferredCount);
      el.navDeferredBadge.classList.remove('hidden');
    } else {
      el.navDeferredBadge.classList.add('hidden');
    }

    const todayFoods = extractTodayFoodIngredients(state.shopping, state.purchaseLogs, getTodayDateString());
    const hasTodayFoods = todayFoods.length > 0;
    el.recipeHeaderDot.classList.toggle('hidden', !hasTodayFoods);
    el.todayRecipeBanner.classList.toggle('hidden', !hasTodayFoods);
    el.openRecipeFromBoughtBtn.classList.toggle('hidden', !hasTodayFoods);
    if (hasTodayFoods) {
      const preview = todayFoods.slice(0, 4).map((f) => f.name).join('・');
      const suffix = todayFoods.length > 4 ? ` ほか${todayFoods.length - 4}品` : '';
      el.todayRecipeBannerSub.textContent = `${preview}${suffix}（計${todayFoods.length}品）`;
    }

    el.savedRecipesCount.textContent = String(state.savedRecipes.length);
  }

  // --- 描画: 今日買う（shopping） ---
  function renderShopping() {
    const toBuyItems = state.shopping.filter((i) => i.status === 'to_buy');
    const boughtItems = state.shopping.filter((i) => i.status === 'bought');
    const deferredCount = state.shopping.filter((i) => i.status === 'deferred').length;
    const activeTotal = toBuyItems.length + boughtItems.length;

    el.remainingBadge.textContent = activeTotal === 0
      ? '今日買うリストは空'
      : toBuyItems.length === 0
        ? 'すべてカゴに入れました！'
        : `残り ${toBuyItems.length} 点`;
    el.totalMeta.textContent = activeTotal > 0 ? `（全 ${activeTotal} 点・カゴ済 ${boughtItems.length} 点）` : '';

    const progress = activeTotal > 0 ? Math.round((boughtItems.length / activeTotal) * 100) : 0;
    el.progressFill.style.width = `${progress}%`;

    const hasBought = boughtItems.length > 0;
    el.finishShoppingBtn.classList.toggle('hidden', !hasBought);
    el.clearBoughtNote.classList.toggle('hidden', !hasBought);
    if (hasBought) {
      el.finishShoppingBtn.textContent = `買い物終了（${boughtItems.length}点を消す）`;
    }

    el.emptyShoppingState.classList.toggle('hidden', activeTotal > 0);
    el.goToDeferredFromEmptyBtn.classList.toggle('hidden', deferredCount === 0);
    if (deferredCount > 0) {
      el.goToDeferredFromEmptyBtn.textContent = `次回へを見る (${deferredCount})`;
    }

    el.unboughtList.innerHTML = '';
    if (toBuyItems.length > 0) {
      state.categories.forEach((cat) => {
        const items = toBuyItems.filter((i) => i.categoryId === cat.id);
        if (items.length === 0) return;

        const groupCard = document.createElement('section');
        groupCard.className = 'shopping-group-card';

        const groupHeader = document.createElement('div');
        groupHeader.className = 'shopping-group-header';
        groupHeader.innerHTML = `<span>${cat.icon} ${cat.label}</span><span>${items.length}点</span>`;
        groupCard.appendChild(groupHeader);

        items.forEach((item) => groupCard.appendChild(createShoppingRow(item, 'shopping')));
        el.unboughtList.appendChild(groupCard);
      });
    } else if (activeTotal > 0) {
      const doneCard = document.createElement('div');
      doneCard.className = 'empty-state';
      doneCard.innerHTML = `
        <div class="empty-illustration">🎉</div>
        <h2>お買いもの完了です！</h2>
        <p>上の「買い物終了」を押すと前回購入日が記録され、買った食材からおすすめレシピも見られます。</p>
      `;
      el.unboughtList.appendChild(doneCard);
    }

    // 購入済みセクション
    el.boughtSection.classList.toggle('hidden', boughtItems.length === 0);
    el.boughtCount.textContent = String(boughtItems.length);
    el.boughtChevron.textContent = state.boughtCollapsed ? '▸' : '▾';
    el.toggleBoughtBtn.setAttribute('aria-expanded', String(!state.boughtCollapsed));
    el.boughtList.classList.toggle('hidden', state.boughtCollapsed);
    el.boughtList.innerHTML = '';

    if (boughtItems.length > 0 && !state.boughtCollapsed) {
      boughtItems.forEach((item) => el.boughtList.appendChild(createShoppingRow(item, 'bought')));
    }
  }

  // --- 描画: 次回へ・買い忘れ（deferred） ---
  function renderDeferred() {
    const deferredItems = state.shopping.filter((i) => i.status === 'deferred');
    el.deferredCountText.textContent = deferredItems.length > 0
      ? `次回に回した・買い忘れアイテムが ${deferredItems.length} 点あります`
      : '保留・買い忘れの品目はありません';
    el.restoreAllDeferredBtn.classList.toggle('hidden', deferredItems.length === 0);
    el.emptyDeferredState.classList.toggle('hidden', deferredItems.length > 0);

    el.deferredList.innerHTML = '';
    if (deferredItems.length === 0) return;

    state.categories.forEach((cat) => {
      const items = deferredItems.filter((i) => i.categoryId === cat.id);
      if (items.length === 0) return;

      const groupCard = document.createElement('section');
      groupCard.className = 'shopping-group-card';

      const groupHeader = document.createElement('div');
      groupHeader.className = 'shopping-group-header';
      groupHeader.innerHTML = `<span>${cat.icon} ${cat.label}</span><span>${items.length}点</span>`;
      groupCard.appendChild(groupHeader);

      items.forEach((item) => groupCard.appendChild(createShoppingRow(item, 'deferred')));
      el.deferredList.appendChild(groupCard);
    });
  }

  function createShoppingRow(item, context) {
    const isBought = item.status === 'bought';
    const isDeferred = item.status === 'deferred';

    const row = document.createElement('div');
    row.className = `shopping-row${isBought ? ' is-bought' : ''}`;

    const mainBtn = document.createElement('button');
    mainBtn.type = 'button';
    mainBtn.className = 'shopping-row-main';
    mainBtn.addEventListener('click', () => {
      if (isDeferred) {
        moveItemStatus(item.id, 'to_buy');
      } else {
        toggleItemBought(item.id);
      }
    });

    if (!isDeferred) {
      const circle = document.createElement('span');
      circle.className = 'check-circle';
      circle.textContent = isBought ? '✓' : '';
      mainBtn.appendChild(circle);
    }

    const textWrap = document.createElement('span');
    textWrap.className = 'item-text-wrap';

    const nameEl = document.createElement('span');
    nameEl.className = 'item-name';
    nameEl.textContent = isDeferred && item.qty > 1 ? `${item.name} ×${item.qty}` : item.name;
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

    mainBtn.appendChild(textWrap);

    const controls = document.createElement('div');
    controls.className = 'item-controls';

    if (context === 'shopping') {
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

      const deferBtn = document.createElement('button');
      deferBtn.type = 'button';
      deferBtn.className = 'btn-defer-row';
      deferBtn.textContent = '次回へ';
      deferBtn.title = '次回へ・買い忘れリストに移動';
      deferBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        moveItemStatus(item.id, 'deferred');
      });
      controls.appendChild(deferBtn);
    } else if (context === 'deferred') {
      const restoreBtn = document.createElement('button');
      restoreBtn.type = 'button';
      restoreBtn.className = 'btn-restore-row';
      restoreBtn.textContent = '今日買うへ';
      restoreBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        moveItemStatus(item.id, 'to_buy');
      });
      controls.appendChild(restoreBtn);
    } else if (isBought && item.qty > 1) {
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

  // --- 描画: 定番から選ぶ（catalog） ---
  function renderCatalog() {
    el.catalogCategoryChips.innerHTML = '';
    const allChip = document.createElement('button');
    allChip.type = 'button';
    allChip.className = `cat-chip ${state.selectedCategory === 'all' ? 'active' : ''}`;
    allChip.dataset.chipCat = 'all';
    const totalSelected = state.shopping.filter((i) => i.stapleId && i.status !== 'deferred').length;
    allChip.innerHTML = `<span>すべて</span>${totalSelected > 0 ? `<span class="cat-chip-count">${totalSelected}</span>` : ''}`;
    allChip.addEventListener('click', () => {
      state.selectedCategory = 'all';
      renderCatalog();
    });
    el.catalogCategoryChips.appendChild(allChip);

    state.categories.forEach((cat) => {
      const catStaples = state.staples.filter((s) => s.categoryId === cat.id);
      if (catStaples.length === 0 && cat.id === 'other') return;

      const selectedInCat = catStaples.filter((s) => {
        const linked = findShoppingByStaple(s.id);
        return linked && linked.status !== 'deferred';
      }).length;

      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = `cat-chip ${state.selectedCategory === cat.id ? 'active' : ''}`;
      chip.dataset.chipCat = cat.id;
      chip.innerHTML = `<span>${cat.icon} ${cat.label}</span>${selectedInCat > 0 ? `<span class="cat-chip-count">${selectedInCat}</span>` : ''}`;
      chip.addEventListener('click', () => {
        state.selectedCategory = cat.id;
        renderCatalog();
      });
      el.catalogCategoryChips.appendChild(chip);
    });

    el.toggleEditStaplesBtn.classList.toggle('active', state.editStaplesMode);
    el.toggleEditStaplesBtn.textContent = state.editStaplesMode ? '整理を完了' : '定番を整理';
    el.catalogHint.textContent = state.editStaplesMode
      ? '✕を押すと不要な定番を削除できます'
      : 'タップすると「今日買う」リストに入ります';

    const q = state.searchQuery.trim();
    el.clearSearchBtn.classList.toggle('hidden', q.length === 0);

    const exactMatch = q && state.staples.some((s) => isExactStapleMatch(s, q));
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
      btn.addEventListener('click', () => openAddStapleModal(q));
      el.catalogQuickAdd.append(span, btn);
    } else {
      el.catalogQuickAdd.classList.add('hidden');
    }

    el.catalogList.innerHTML = '';
    const targetCategories = state.selectedCategory === 'all'
      ? state.categories
      : state.categories.filter((c) => c.id === state.selectedCategory);

    let renderedCount = 0;

    targetCategories.forEach((cat) => {
      const items = state.staples.filter((s) => {
        if (s.categoryId !== cat.id) return false;
        if (!q) return true;
        return matchesStapleQuery(s, q);
      });
      if (items.length === 0) return;
      renderedCount += items.length;

      const card = document.createElement('section');
      card.className = 'category-card';
      card.dataset.catId = cat.id;

      const selectedCount = items.filter((s) => {
        const linked = findShoppingByStaple(s.id);
        return linked && linked.status !== 'deferred';
      }).length;

      const header = document.createElement('div');
      header.className = 'category-card-header';
      header.innerHTML = `
        <h2 class="category-title"><span>${cat.icon}</span><span>${cat.label}</span></h2>
        <span class="category-badge${selectedCount > 0 ? '' : ' hidden'}" data-cat-badge="${cat.id}">${selectedCount}点 選択中</span>
      `;
      card.appendChild(header);

      const grid = document.createElement('div');
      grid.className = 'staple-grid';

      items.forEach((staple) => {
        const btn = document.createElement('div');
        btn.setAttribute('role', 'button');
        btn.setAttribute('tabindex', '0');
        btn.dataset.stapleId = staple.id;
        updateStapleChipElement(btn, staple);

        const handleToggle = () => {
          if (state.editStaplesMode) return;
          toggleStapleSelection(staple, btn);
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

  function updateStapleChipElement(btn, staple) {
    const linked = findShoppingByStaple(staple.id);
    const isDeferred = Boolean(linked && linked.status === 'deferred');
    const isSelected = Boolean(linked && linked.status !== 'deferred');
    const isBought = Boolean(linked && linked.status === 'bought');

    btn.className = `staple-btn${isSelected ? ' selected' : ''}${isBought ? ' bought' : ''}${isDeferred ? ' deferred' : ''}`;
    btn.setAttribute('aria-pressed', String(isSelected));
    btn.innerHTML = '';

    const check = document.createElement('span');
    check.className = 'staple-check';
    check.textContent = isSelected ? '✓' : isDeferred ? '次' : '';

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

    if (!state.editStaplesMode && isSelected && linked && linked.qty > 1) {
      const qtyTag = document.createElement('span');
      qtyTag.className = 'staple-qty-tag';
      qtyTag.textContent = `×${linked.qty}`;
      btn.appendChild(qtyTag);
    } else if (!state.editStaplesMode && isDeferred) {
      const defTag = document.createElement('span');
      defTag.className = 'staple-deferred-tag';
      defTag.textContent = '次回';
      btn.appendChild(defTag);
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
  }

  function updateCatalogCountsFast(categoryId) {
    // 該当カテゴリの選択中バッジのみ更新
    const badge = el.catalogList.querySelector(`[data-cat-badge="${categoryId}"]`);
    if (badge) {
      const count = state.staples.filter((s) => {
        if (s.categoryId !== categoryId) return false;
        const linked = findShoppingByStaple(s.id);
        return linked && linked.status !== 'deferred';
      }).length;
      badge.textContent = `${count}点 選択中`;
      badge.classList.toggle('hidden', count === 0);
    }

    // 上部ジャンルチップの件数を軽量更新
    const chips = el.catalogCategoryChips.querySelectorAll('.cat-chip');
    chips.forEach((chip) => {
      const chipCat = chip.dataset.chipCat;
      const count = chipCat === 'all'
        ? state.shopping.filter((i) => i.stapleId && i.status !== 'deferred').length
        : state.staples.filter((s) => {
            if (s.categoryId !== chipCat) return false;
            const linked = findShoppingByStaple(s.id);
            return linked && linked.status !== 'deferred';
          }).length;
      let countEl = chip.querySelector('.cat-chip-count');
      if (count > 0) {
        if (!countEl) {
          countEl = document.createElement('span');
          countEl.className = 'cat-chip-count';
          chip.appendChild(countEl);
        }
        countEl.textContent = String(count);
      } else if (countEl) {
        countEl.remove();
      }
    });
  }

  function renderActiveView() {
    renderBadgesAndRecipeCta();
    if (state.activeTab === 'shopping') renderShopping();
    else if (state.activeTab === 'deferred') renderDeferred();
    else if (state.activeTab === 'catalog') renderCatalog();
  }

  function renderAll() {
    renderSyncStatus();
    renderBadgesAndRecipeCta();
    renderShopping();
    renderDeferred();
    renderCatalog();
    if (!el.recipeModal.classList.contains('hidden')) {
      renderSavedRecipesList();
    }
  }

  // --- コアアクション ---
  function toggleStapleSelection(staple, chipEl = null) {
    const existingIdx = state.shopping.findIndex((i) => i.stapleId === staple.id);
    if (existingIdx >= 0) {
      const existing = state.shopping[existingIdx];
      if (existing.status === 'deferred') {
        existing.status = 'to_buy';
        existing.updatedBy = syncEngine.profile.memberName;
        existing.updatedAt = Date.now();
        showToast(`「${staple.name}」を次回へから「今日買う」に戻しました`);
      } else {
        state.shopping.splice(existingIdx, 1);
      }
    } else {
      state.shopping.push({
        id: generateId('shop'),
        stapleId: staple.id,
        name: staple.name,
        categoryId: staple.categoryId,
        qty: 1,
        note: '',
        status: 'to_buy',
        updatedBy: syncEngine.profile.memberName,
        createdAt: Date.now(),
        updatedAt: Date.now()
      });
    }
    // 先にタップ箇所のDOMだけを即時更新して連打ストレスをゼロに
    if (chipEl && state.activeTab === 'catalog') {
      updateStapleChipElement(chipEl, staple);
      updateCatalogCountsFast(staple.categoryId);
      renderBadgesAndRecipeCta();
    } else {
      renderActiveView();
    }
    persistAndSync();
  }

  function deleteStaple(stapleId) {
    const target = state.staples.find((s) => s.id === stapleId);
    if (!target) return;
    const snap = snapshotState();
    state.staples = state.staples.filter((s) => s.id !== stapleId);
    persistAndSync();
    renderAll();
    showToast(`「${target.name}」を定番から削除しました`, () => restoreSnapshot(snap));
  }

  function toggleItemBought(itemId) {
    const item = state.shopping.find((i) => i.id === itemId);
    if (!item) return;
    // 誤チェック時は lastPurchasedDate を上書きしない（買い物終了確定時のみ記録）
    item.status = item.status === 'bought' ? 'to_buy' : 'bought';
    item.updatedBy = syncEngine.profile.memberName;
    item.updatedAt = Date.now();
    renderActiveView();
    persistAndSync();
  }

  function moveItemStatus(itemId, nextStatus) {
    const item = state.shopping.find((i) => i.id === itemId);
    if (!item) return;
    const snap = snapshotState();
    item.status = nextStatus;
    item.updatedBy = syncEngine.profile.memberName;
    item.updatedAt = Date.now();
    renderActiveView();
    persistAndSync();

    const label = nextStatus === 'deferred'
      ? `「${item.name}」を「次回へ・買い忘れ」へ移動しました`
      : `「${item.name}」を「今日買う」に戻しました`;
    showToast(label, () => restoreSnapshot(snap));
  }

  function restoreAllDeferred() {
    const deferred = state.shopping.filter((i) => i.status === 'deferred');
    if (deferred.length === 0) return;
    const snap = snapshotState();
    deferred.forEach((item) => {
      item.status = 'to_buy';
      item.updatedBy = syncEngine.profile.memberName;
      item.updatedAt = Date.now();
    });
    persistAndSync();
    setActiveTab('shopping');
    showToast(`${deferred.length}点を「今日買う」に戻しました`, () => restoreSnapshot(snap));
  }

  function adjustItemQty(itemId, delta) {
    const item = state.shopping.find((i) => i.id === itemId);
    if (!item) return;
    item.qty = Math.max(1, Math.min(99, (item.qty || 1) + delta));
    item.updatedBy = syncEngine.profile.memberName;
    item.updatedAt = Date.now();
    renderActiveView();
    persistAndSync();
  }

  // --- 買い物終了（購入済みクリア・前回購入日記録・当日食品履歴保持・未購入品移動） ---
  function handleFinishShoppingClick() {
    const boughtItems = state.shopping.filter((i) => i.status === 'bought');
    const unboughtItems = state.shopping.filter((i) => i.status === 'to_buy');
    if (boughtItems.length === 0) return;

    if (unboughtItems.length > 0) {
      el.finishShoppingSummaryText.textContent = `購入済みの ${boughtItems.length} 点をクリアし、定番品の前回購入日を本日に記録します。まだ買っていない ${unboughtItems.length} 点はどうしますか？`;
      const deferRadio = el.finishShoppingForm.querySelector('input[value="defer"]');
      if (deferRadio) deferRadio.checked = true;
      openModal(el.finishShoppingModal);
    } else {
      executeFinishShopping('keep');
    }
  }

  function executeFinishShopping(unboughtAction) {
    const boughtItems = state.shopping.filter((i) => i.status === 'bought');
    if (boughtItems.length === 0) return;

    const snap = snapshotState();
    const todayStr = getTodayDateString();
    let recordedFoodCount = 0;

    boughtItems.forEach((item) => {
      // 定番品のみ前回購入日を更新（単発品は対象外）
      if (item.stapleId) {
        const staple = findStapleById(item.stapleId);
        if (staple) {
          staple.lastPurchasedDate = todayStr;
          staple.updatedBy = syncEngine.profile.memberName;
          staple.updatedAt = Date.now();
        }
      }
      // レシピ提案用に当日の食品購入履歴を一時保持（日用品は除外）
      if (isFoodCategory(item.categoryId)) {
        recordedFoodCount += 1;
        const alreadyLogged = state.purchaseLogs.some(
          (log) => log.purchasedDate === todayStr && log.name === item.name
        );
        if (!alreadyLogged) {
          state.purchaseLogs.push({
            id: generateId('log'),
            stapleId: item.stapleId || null,
            name: item.name,
            categoryId: item.categoryId,
            purchasedDate: todayStr,
            updatedBy: syncEngine.profile.memberName
          });
        }
      }
    });

    let deferredMoved = 0;
    state.shopping = state.shopping
      .filter((item) => item.status !== 'bought')
      .map((item) => {
        if (unboughtAction === 'defer' && item.status === 'to_buy') {
          deferredMoved += 1;
          return {
            ...item,
            status: 'deferred',
            updatedBy: syncEngine.profile.memberName,
            updatedAt: Date.now()
          };
        }
        return item;
      });

    persistAndSync();
    renderAll();

    const parts = [`購入済み${boughtItems.length}点を完了`];
    if (deferredMoved > 0) parts.push(`未購入${deferredMoved}点を次回へ移動`);

    showToast(parts.join('・'), {
      undoFn: () => restoreSnapshot(snap),
      actionLabel: recordedFoodCount > 0 ? '🍳 レシピを見る' : null,
      actionFn: recordedFoodCount > 0 ? () => openRecipeModal() : null
    });
  }

  // --- ハイブリッド型レシピ提案モーダル ---
  function openRecipeModal(initialSubTab = 'suggest') {
    const extracted = extractTodayFoodIngredients(state.shopping, state.purchaseLogs, getTodayDateString());
    const prevSelectedMap = new Map(state.recipeIngredients.map((i) => [i.name, i.selected]));

    // 抽出食材 + 以前手動追加した食材を統合
    const merged = [];
    const seen = new Set();
    extracted.forEach((f) => {
      seen.add(f.name);
      merged.push({
        name: f.name,
        selected: prevSelectedMap.has(f.name) ? prevSelectedMap.get(f.name) : true
      });
    });
    state.recipeIngredients.forEach((item) => {
      if (!seen.has(item.name) && item.manual) {
        seen.add(item.name);
        merged.push(item);
      }
    });

    state.recipeIngredients = merged;
    setRecipeSubTab(initialSubTab);
    renderRecipeModal();
    openModal(el.recipeModal);
  }

  function setRecipeSubTab(tab) {
    state.recipeSubTab = tab;
    el.recipeTabSuggest.classList.toggle('active', tab === 'suggest');
    el.recipeTabSaved.classList.toggle('active', tab === 'saved');
    el.recipeSuggestPane.classList.toggle('hidden', tab !== 'suggest');
    el.recipeSavedPane.classList.toggle('hidden', tab !== 'saved');
    if (tab === 'saved') {
      renderSavedRecipesList();
    }
  }

  function getSelectedIngredientNames() {
    return state.recipeIngredients.filter((i) => i.selected).map((i) => i.name);
  }

  function renderRecipeModal() {
    // 食材チップ
    el.recipeIngredientChips.innerHTML = '';
    if (state.recipeIngredients.length === 0) {
      const msg = document.createElement('p');
      msg.className = 'settings-desc';
      msg.textContent = '今日購入した食品がまだありません。買い物で食品をチェックするか、下の欄から食材を追加してください。';
      el.recipeIngredientChips.appendChild(msg);
    } else {
      state.recipeIngredients.forEach((ing) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = `toggle-chip${ing.selected ? ' active' : ''}`;
        chip.textContent = `${ing.selected ? '✓ ' : ''}${ing.name}`;
        chip.addEventListener('click', () => {
          ing.selected = !ing.selected;
          renderRecipeModal();
        });
        el.recipeIngredientChips.appendChild(chip);
      });
    }

    // 好みチップ
    el.recipePreferenceChips.innerHTML = '';
    PREFERENCE_OPTIONS.forEach((pref) => {
      const active = state.recipePreferences.has(pref);
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = `toggle-chip pref${active ? ' active' : ''}`;
      chip.textContent = `${active ? '✓ ' : ''}${pref}`;
      chip.addEventListener('click', () => {
        if (active) state.recipePreferences.delete(pref);
        else state.recipePreferences.add(pref);
        renderRecipeModal();
      });
      el.recipePreferenceChips.appendChild(chip);
    });

    // AIボタン状態
    const selectedNames = getSelectedIngredientNames();
    el.generateRecipesBtn.disabled = state.isGeneratingRecipes || selectedNames.length === 0;
    el.generateRecipesBtn.textContent = state.isGeneratingRecipes
      ? '✨ AIが献立を考えています...'
      : `✨ AIでおすすめ献立を提案（選択中 ${selectedNames.length}食材）`;

    // 生成済みレシピカード
    renderRecipeCards(el.recipeResultsList, state.generatedRecipes, false);

    // まとめて外部検索リンク（常時利用可能）
    el.bulkExternalLinks.innerHTML = '';
    if (selectedNames.length === 0) {
      el.bulkSearchKeywordPreview.textContent = '食材を1つ以上選ぶと外部サイトでまとめて検索できます';
    } else {
      const keyword = selectedNames.slice(0, 4).join(' ');
      el.bulkSearchKeywordPreview.textContent = `検索キーワード：「${keyword}」`;
      buildExternalSearchLinks(keyword).forEach((link) => {
        el.bulkExternalLinks.appendChild(createExternalLinkAnchor(link));
      });
    }

    renderSavedRecipesList();
  }

  function createExternalLinkAnchor(link) {
    const a = document.createElement('a');
    a.href = link.url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.className = `ext-link-btn ${link.className}`;
    a.textContent = `${link.label} ↗`;
    return a;
  }

  function isRecipeSaved(recipe) {
    return state.savedRecipes.some((r) => r.title === recipe.title);
  }

  function toggleSaveRecipe(recipe) {
    const idx = state.savedRecipes.findIndex((r) => r.title === recipe.title);
    if (idx >= 0) {
      state.savedRecipes.splice(idx, 1);
      showToast(`「${recipe.title}」を保存済みから外しました`);
    } else {
      state.savedRecipes.unshift({
        id: recipe.id || generateId('rcp'),
        title: recipe.title,
        timeMinutes: recipe.timeMinutes || 15,
        usedIngredients: recipe.usedIngredients || [],
        seasonings: recipe.seasonings || [],
        steps: recipe.steps || [],
        searchKeywords: recipe.searchKeywords || recipe.title,
        sourceIngredients: getSelectedIngredientNames(),
        isFavorite: true,
        createdBy: syncEngine.profile.memberName,
        createdAt: new Date().toISOString()
      });
      showToast(`「${recipe.title}」をお気に入り保存しました`);
    }
    persistAndSync();
    renderBadgesAndRecipeCta();
    renderRecipeModal();
  }

  function renderRecipeCards(container, recipes, isSavedView) {
    container.innerHTML = '';
    (recipes || []).forEach((recipe) => {
      const card = document.createElement('article');
      card.className = 'recipe-card';

      const top = document.createElement('div');
      top.className = 'recipe-card-top';

      const titleWrap = document.createElement('div');
      const titleEl = document.createElement('h4');
      titleEl.className = 'recipe-card-title';
      titleEl.textContent = recipe.title;
      titleWrap.appendChild(titleEl);

      if (recipe.timeMinutes) {
        const timeEl = document.createElement('span');
        timeEl.className = 'recipe-time-badge';
        timeEl.textContent = `⏱ 約${recipe.timeMinutes}分`;
        titleWrap.appendChild(timeEl);
      }

      const saved = isRecipeSaved(recipe);
      const favBtn = document.createElement('button');
      favBtn.type = 'button';
      favBtn.className = `btn-fav-recipe${saved ? ' saved' : ''}`;
      favBtn.textContent = isSavedView ? '★ 解除' : saved ? '★ 保存済み' : '☆ 保存';
      favBtn.addEventListener('click', () => toggleSaveRecipe(recipe));

      top.append(titleWrap, favBtn);
      card.appendChild(top);

      if (Array.isArray(recipe.usedIngredients) && recipe.usedIngredients.length > 0) {
        const used = document.createElement('div');
        used.className = 'recipe-meta-block';
        used.innerHTML = `<span class="recipe-meta-label">使う食材:</span>${escapeHtml(recipe.usedIngredients.join('、'))}`;
        card.appendChild(used);
      }

      if (Array.isArray(recipe.seasonings) && recipe.seasonings.length > 0) {
        const seas = document.createElement('div');
        seas.className = 'recipe-meta-block';
        seas.innerHTML = `<span class="recipe-meta-label">基本調味料:</span>${escapeHtml(recipe.seasonings.join('、'))}`;
        card.appendChild(seas);
      }

      if (Array.isArray(recipe.steps) && recipe.steps.length > 0) {
        const ol = document.createElement('ol');
        ol.className = 'recipe-steps';
        recipe.steps.forEach((step) => {
          const li = document.createElement('li');
          li.textContent = step;
          ol.appendChild(li);
        });
        card.appendChild(ol);
      }

      const keyword = recipe.searchKeywords || recipe.title;
      const extGrid = document.createElement('div');
      extGrid.className = 'ext-links-grid';
      buildExternalSearchLinks(keyword).forEach((link) => {
        extGrid.appendChild(createExternalLinkAnchor(link));
      });
      card.appendChild(extGrid);

      container.appendChild(card);
    });
  }

  function renderSavedRecipesList() {
    el.savedRecipesCount.textContent = String(state.savedRecipes.length);
    el.emptySavedRecipes.classList.toggle('hidden', state.savedRecipes.length > 0);
    renderRecipeCards(el.savedRecipesList, state.savedRecipes, true);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  async function handleGenerateRecipes() {
    const ingredients = getSelectedIngredientNames();
    if (ingredients.length === 0) return;

    state.isGeneratingRecipes = true;
    el.recipeApiNotice.classList.add('hidden');
    renderRecipeModal();

    try {
      const res = await fetchRecipeSuggestions({
        ingredients,
        preferences: Array.from(state.recipePreferences)
      });
      state.generatedRecipes = res.recipes;
      el.recipeApiNotice.classList.add('hidden');
    } catch (err) {
      el.recipeApiNotice.textContent = err.message || 'AIレシピ提案を取得できませんでした。下の外部レシピ検索リンクをご利用ください。';
      el.recipeApiNotice.classList.remove('hidden');
    } finally {
      state.isGeneratingRecipes = false;
      renderRecipeModal();
    }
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
    el.editItemStatus.value = item.status || 'to_buy';
    el.editItemNote.value = item.note || '';
    el.editQtyValue.textContent = String(item.qty || 1);

    if (item.updatedBy) {
      el.editItemMetaInfo.textContent = `最終更新者：${item.updatedBy}`;
      el.editItemMetaInfo.classList.remove('hidden');
    } else {
      el.editItemMetaInfo.classList.add('hidden');
    }
    openModal(el.editItemModal);
  }

  // --- LINE共有 / コピー ---
  async function shareShoppingList() {
    const toBuy = state.shopping.filter((i) => i.status === 'to_buy');
    if (toBuy.length === 0) {
      showToast('共有する未購入アイテムがありません');
      return;
    }

    const lines = [`🛒 買い物リスト（残り${toBuy.length}点）`];
    state.categories.forEach((cat) => {
      const items = toBuy.filter((i) => i.categoryId === cat.id);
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

    await copyTextToClipboard(text);
    showToast('リストをコピーしました（LINE等に貼れます）');
  }

  // --- バックアップ書き出し / 読み込み ---
  function exportBackup() {
    const payload = {
      version: 2,
      exportedAt: new Date().toISOString(),
      familyCode: syncEngine.profile.familyCode,
      staples: state.staples,
      shopping: state.shopping,
      purchaseLogs: state.purchaseLogs,
      savedRecipes: state.savedRecipes
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kaimono-backup-${getTodayDateString()}.json`;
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
        state.staples = parsed.staples.map(normalizeStaple);
        state.shopping = parsed.shopping.map(normalizeShoppingItem);
        state.purchaseLogs = Array.isArray(parsed.purchaseLogs) ? parsed.purchaseLogs : [];
        state.savedRecipes = Array.isArray(parsed.savedRecipes) ? parsed.savedRecipes : [];
        persistAndSync();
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
    el.navShopping.addEventListener('click', () => setActiveTab('shopping'));
    el.navDeferred.addEventListener('click', () => setActiveTab('deferred'));
    el.navCatalog.addEventListener('click', () => setActiveTab('catalog'));

    el.goToCatalogBtn.addEventListener('click', () => setActiveTab('catalog'));
    el.goToDeferredFromEmptyBtn.addEventListener('click', () => setActiveTab('deferred'));
    el.restoreAllDeferredBtn.addEventListener('click', restoreAllDeferred);

    el.syncStatusPill.addEventListener('click', () => {
      renderSyncStatus();
      openModal(el.familyModal);
      if (syncEngine.supabase && syncEngine.profile.familyId) {
        syncEngine.pullFromSupabase();
      }
    });
    el.familyShareBtn.addEventListener('click', () => {
      renderSyncStatus();
      openModal(el.familyModal);
      if (syncEngine.supabase && syncEngine.profile.familyId) {
        syncEngine.pullFromSupabase();
      }
    });
    el.refreshFamilyBtn.addEventListener('click', async () => {
      if (syncEngine.supabase && syncEngine.profile.familyId) {
        await syncEngine.pullFromSupabase();
        renderAll();
        showToast('最新データとメンバー一覧を更新しました');
      } else {
        renderSyncStatus();
        showToast('現在の状態を確認しました');
      }
    });
    el.openRecipeHeaderBtn.addEventListener('click', () => openRecipeModal('suggest'));
    el.openRecipeBannerBtn.addEventListener('click', () => openRecipeModal('suggest'));
    el.openRecipeFromBoughtBtn.addEventListener('click', () => openRecipeModal('suggest'));

    el.shareBtn.addEventListener('click', shareShoppingList);
    el.settingsBtn.addEventListener('click', () => openModal(el.settingsModal));

    // カタログ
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

    // 定番追加
    el.addStapleForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = el.newStapleName.value.trim();
      const categoryId = el.newStapleCategory.value;
      if (!name) return;

      let staple = state.staples.find((s) => s.name === name && s.categoryId === categoryId);
      if (!staple) {
        staple = {
          id: generateId('staple'),
          name,
          categoryId,
          isCustom: true,
          lastPurchasedDate: null,
          updatedBy: syncEngine.profile.memberName,
          updatedAt: Date.now()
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
          status: 'to_buy',
          updatedBy: syncEngine.profile.memberName,
          createdAt: Date.now(),
          updatedAt: Date.now()
        });
      }

      state.searchQuery = '';
      el.catalogSearch.value = '';
      persistAndSync();
      renderAll();
      closeModal(el.addStapleModal);
      showToast(`「${name}」を定番に登録しました`);
    });

    // 臨時アイテム追加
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
        status: 'to_buy',
        updatedBy: syncEngine.profile.memberName,
        createdAt: Date.now(),
        updatedAt: Date.now()
      });

      el.quickItemName.value = '';
      persistAndSync();
      renderAll();
      showToast(`「${name}」を今日買うリストに追加しました`);
    });

    // 買い物終了・購入済み折りたたみ
    el.finishShoppingBtn.addEventListener('click', handleFinishShoppingClick);
    el.finishShoppingForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const selected = el.finishShoppingForm.querySelector('input[name="unboughtAction"]:checked');
      const action = selected ? selected.value : 'defer';
      closeModal(el.finishShoppingModal);
      executeFinishShopping(action);
    });

    el.toggleBoughtBtn.addEventListener('click', () => {
      state.boughtCollapsed = !state.boughtCollapsed;
      renderShopping();
    });

    // レシピモーダル内イベント
    el.recipeTabSuggest.addEventListener('click', () => setRecipeSubTab('suggest'));
    el.recipeTabSaved.addEventListener('click', () => setRecipeSubTab('saved'));
    el.generateRecipesBtn.addEventListener('click', handleGenerateRecipes);
    el.addManualIngredientForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = el.manualIngredientInput.value.trim();
      if (!name) return;
      if (!state.recipeIngredients.some((i) => i.name === name)) {
        state.recipeIngredients.push({ name, selected: true, manual: true });
      }
      el.manualIngredientInput.value = '';
      renderRecipeModal();
    });

    // 家族共有モーダルイベント
    let memberNameFeedbackTimer = null;
    const handleSaveMemberName = async () => {
      const btn = el.saveMemberNameBtn;
      const fb = el.memberNameFeedback;
      clearTimeout(memberNameFeedbackTimer);

      btn.disabled = true;
      btn.classList.remove('is-saved');
      btn.classList.add('is-saving');
      btn.textContent = '保存中...';

      try {
        await syncEngine.updateMemberName(el.memberNameInput.value);
        renderSyncStatus();

        btn.classList.remove('is-saving');
        btn.classList.add('is-saved');
        btn.textContent = '✓ 保存済';
        fb.textContent = `✓ 「${syncEngine.profile.memberName}」として保存しました（メンバー一覧にも反映済み）`;
        fb.classList.remove('hidden');
        showToast(`表示名を「${syncEngine.profile.memberName}」に保存しました`);

        memberNameFeedbackTimer = setTimeout(() => {
          btn.classList.remove('is-saved');
          btn.textContent = '保存';
        }, 2200);
      } finally {
        btn.disabled = false;
        btn.classList.remove('is-saving');
      }
    };

    el.saveMemberNameBtn.addEventListener('click', handleSaveMemberName);
    el.memberNameInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleSaveMemberName();
      }
    });
    el.memberNameInput.addEventListener('input', () => {
      el.memberNameFeedback.classList.add('hidden');
      el.saveMemberNameBtn.classList.remove('is-saved');
      el.saveMemberNameBtn.textContent = '保存';
    });

    el.copyInviteLinkBtn.addEventListener('click', async () => {
      await copyTextToClipboard(syncEngine.getShareUrl());
      showToast('招待リンクをコピーしました（LINE等で送れます）');
    });

    el.copyInviteCodeBtn.addEventListener('click', async () => {
      await copyTextToClipboard(syncEngine.profile.familyCode);
      showToast(`招待コード「${syncEngine.profile.familyCode}」をコピーしました`);
    });

    el.joinFamilyForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const code = el.joinCodeInput.value.trim();
      if (!code) return;
      try {
        const loaded = await syncEngine.joinFamily(code, buildDefaultStaples);
        state.staples = loaded.staples.length > 0 ? loaded.staples : buildDefaultStaples();
        state.shopping = loaded.shopping;
        state.purchaseLogs = loaded.purchaseLogs || [];
        state.savedRecipes = loaded.savedRecipes || [];
        el.joinCodeInput.value = '';
        renderAll();
        closeModal(el.familyModal);
        showToast(`家族リスト（${syncEngine.profile.familyCode}）に参加しました`);
      } catch (err) {
        showToast(err.message || '参加できませんでした');
      }
    });

    el.createNewFamilyBtn.addEventListener('click', async () => {
      const ok = window.confirm('新しい招待コードを発行すると、現在のグループとは別の新しい空リストに切り替わります。よろしいですか？');
      if (!ok) return;
      try {
        const fresh = await syncEngine.createNewFamily('わが家の買い物リスト', buildDefaultStaples);
        state.staples = fresh.staples;
        state.shopping = fresh.shopping;
        state.purchaseLogs = fresh.purchaseLogs;
        state.savedRecipes = fresh.savedRecipes;
        persistAndSync();
        renderAll();
        showToast(`新しい招待コード ${syncEngine.profile.familyCode} を発行しました`);
      } catch (err) {
        showToast(err.message || '作成に失敗しました');
      }
    });

    // 編集モーダル
    el.editQtyMinus.addEventListener('click', () => {
      el.editQtyValue.textContent = String(Math.max(1, Number(el.editQtyValue.textContent) - 1));
    });
    el.editQtyPlus.addEventListener('click', () => {
      el.editQtyValue.textContent = String(Math.min(99, Number(el.editQtyValue.textContent) + 1));
    });

    el.editItemForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const item = state.shopping.find((i) => i.id === el.editItemId.value);
      if (!item) return;
      const name = el.editItemName.value.trim();
      if (!name) return;

      item.name = name;
      item.categoryId = el.editItemCategory.value;
      item.status = el.editItemStatus.value;
      item.note = el.editItemNote.value.trim();
      item.qty = Math.max(1, Number(el.editQtyValue.textContent) || 1);
      item.updatedBy = syncEngine.profile.memberName;
      item.updatedAt = Date.now();

      persistAndSync();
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
      persistAndSync();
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
      persistAndSync();
      renderAll();
      closeModal(el.settingsModal);
      showToast('買い物リストをすべて空にしました', () => restoreSnapshot(snap));
    });

    el.resetStaplesBtn.addEventListener('click', () => {
      const snap = snapshotState();
      state.staples = buildDefaultStaples();
      persistAndSync();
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

    [
      el.finishShoppingModal,
      el.recipeModal,
      el.familyModal,
      el.addStapleModal,
      el.editItemModal,
      el.settingsModal
    ].forEach((backdrop) => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) closeModal(backdrop);
      });
    });

    el.toastActionBtn.addEventListener('click', () => {
      if (typeof state.toastActionFn === 'function') {
        const fn = state.toastActionFn;
        el.toast.classList.add('hidden');
        fn();
      }
    });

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

  function registerServiceWorker() {
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }

  async function init() {
    populateCategorySelects();
    bindEvents();

    // URL の ?join=CODE を確認（LINEブラウザ→Safari移動でも失われないよう URL は消さない）
    const inviteCodeFromUrl = syncEngine.readInviteCodeFromUrl();
    const isSwitchingByUrl = Boolean(inviteCodeFromUrl && inviteCodeFromUrl !== syncEngine.profile.familyCode);

    // まずローカルキャッシュから即座に描画（オフライン・電波弱でも止まらない）
    const cached = syncEngine.loadCachedFamilyState(buildDefaultStaples);
    state.staples = cached.staples.length > 0 ? cached.staples : buildDefaultStaples();
    state.shopping = cached.shopping;
    state.purchaseLogs = cached.purchaseLogs;
    state.savedRecipes = cached.savedRecipes;
    renderAll();

    const hasActiveShopping = state.shopping.some((i) => i.status === 'to_buy' || i.status === 'bought');
    setActiveTab(hasActiveShopping ? 'shopping' : 'catalog');

    // リアルタイム同期初期化
    try {
      await syncEngine.init({
        explicitJoinCode: isSwitchingByUrl ? inviteCodeFromUrl : null,
        onStatusChange: (statusInfo) => renderSyncStatus(statusInfo),
        onMembersChange: () => renderFamilyMembers(),
        onRemoteUpdate: (remote, meta) => {
          if (remote.staples && remote.staples.length > 0) {
            state.staples = remote.staples;
          }
          state.shopping = remote.shopping || [];
          state.purchaseLogs = remote.purchaseLogs || [];
          state.savedRecipes = remote.savedRecipes || [];
          renderAll();
          if (meta && meta.updatedBy && meta.updatedBy !== syncEngine.profile.memberName) {
            showToast(`${meta.updatedBy}さんがリストを更新しました`);
          }
        }
      });

      if (isSwitchingByUrl) {
        showToast(`家族リスト（${syncEngine.profile.familyCode}）に参加しました！`);
      }
    } catch (err) {
      showToast(err.message || '招待コードでの参加に失敗しました');
    }

    registerServiceWorker();
  }

  init();
})();
