/**
 * リアルタイム同期・家族共有・オフラインキャッシュ管理エンジン
 *
 * 動作モード:
 * 1. Supabase モード (config.js に supabaseUrl / supabaseAnonKey 設定時)
 *    - Supabase Anonymous Auth でスマホの再ログイン不要
 *    - PostgreSQL + Realtime で夫婦間リアルタイム同期
 *    - オフライン時は localStorage キャッシュから即座に表示し、復帰時に再同期
 * 2. ローカル・検証モード (Supabase 未設定時)
 *    - BroadcastChannel + storage イベント + 開発サーバー SSE (/api/sync/:code) で
 *      複数ウィンドウ間のリアルタイム同期を実現
 */
(() => {
  const PROFILE_KEY = 'kaimono_profile_v2';
  const LEGACY_KEYS = {
    STAPLES: 'kaimono_staples_v1',
    SHOPPING: 'kaimono_shopping_v1'
  };

  const CLIENT_ID = `cli_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  function randomCodePart(len = 4) {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let out = '';
    for (let i = 0; i < len; i++) {
      out += chars[Math.floor(Math.random() * chars.length)];
    }
    return out;
  }

  function generateInviteCode() {
    return `KMN-${randomCodePart(4)}-${randomCodePart(4)}`;
  }

  function normalizeInviteCode(code) {
    const raw = String(code || '').trim().toUpperCase();
    // 招待URLやLINEメッセージごと貼り付けられた場合でも KMN-XXXX-XXXX を自動抽出
    const match = /KMN-[A-Z0-9]{4}-[A-Z0-9]{4}/.exec(raw);
    if (match) return match[0];
    return raw.replace(/\s+/g, '');
  }

  function stateCacheKey(familyCode) {
    return `kaimono_family_state_v2_${normalizeInviteCode(familyCode)}`;
  }

  function normalizeShoppingItem(item) {
    let status = item.status;
    if (!status) {
      status = item.bought ? 'bought' : 'to_buy';
    }
    if (!['to_buy', 'bought', 'deferred'].includes(status)) {
      status = 'to_buy';
    }
    return {
      id: item.id,
      stapleId: item.stapleId ?? item.staple_id ?? null,
      name: item.name,
      categoryId: item.categoryId || item.category_id || 'other',
      qty: Math.max(1, Number(item.qty) || 1),
      note: item.note || '',
      status,
      updatedBy: item.updatedBy || item.updated_by || '',
      createdAt: item.createdAt || item.created_at || Date.now(),
      updatedAt: item.updatedAt || item.updated_at || Date.now()
    };
  }

  function normalizeStaple(staple) {
    return {
      id: staple.id,
      name: staple.name,
      categoryId: staple.categoryId || staple.category_id || 'other',
      isCustom: Boolean(staple.isCustom ?? staple.is_custom),
      lastPurchasedDate: staple.lastPurchasedDate ?? staple.last_purchased_date ?? null,
      updatedBy: staple.updatedBy || staple.updated_by || '',
      updatedAt: staple.updatedAt || staple.updated_at || 0
    };
  }

  function isLocalhost() {
    return location.hostname === '127.0.0.1' || location.hostname === 'localhost';
  }

  class KaimonoSyncEngine {
    constructor() {
      this.profile = this.loadProfile();
      this.mode = 'local'; // 'supabase' | 'local_realtime' | 'local' | 'offline'
      this.onRemoteUpdate = null;
      this.onStatusChange = null;
      this.bc = null;
      this.eventSource = null;
      this.supabase = null;
      this.realtimeChannel = null;
      this.currentUserId = null;
      this.members = [];
      this.lastRevision = 0;
      this.pendingSyncState = null;

      // 連打対策: デバウンス・直列化・差分同期・自己エコー抑止
      this.pushTimer = null;
      this.pullTimer = null;
      this.isPushing = false;
      this.queuedRecord = null;
      this.ignoreRealtimeUntil = 0;
      this.lastSynced = this.createEmptySyncedMaps();

      window.addEventListener('online', () => this.handleConnectivityChange(true));
      window.addEventListener('offline', () => this.handleConnectivityChange(false));
      window.addEventListener('storage', (e) => this.handleStorageEvent(e));
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') this.flushSupabasePushNow();
      });
      window.addEventListener('pagehide', () => this.flushSupabasePushNow());
    }

    createEmptySyncedMaps() {
      return {
        staples: new Map(),
        shopping: new Map(),
        purchaseLogs: new Map(),
        savedRecipes: new Map()
      };
    }

    recordSyncedSnapshot(data) {
      const maps = this.createEmptySyncedMaps();
      (data.staples || []).forEach((s) => maps.staples.set(s.id, JSON.stringify({
        name: s.name,
        categoryId: s.categoryId,
        isCustom: Boolean(s.isCustom),
        lastPurchasedDate: s.lastPurchasedDate || null
      })));
      (data.shopping || []).forEach((item) => maps.shopping.set(item.id, JSON.stringify({
        stapleId: item.stapleId || null,
        name: item.name,
        categoryId: item.categoryId,
        qty: item.qty || 1,
        note: item.note || '',
        status: item.status || 'to_buy'
      })));
      (data.purchaseLogs || []).forEach((log) => maps.purchaseLogs.set(log.id, JSON.stringify({
        name: log.name,
        categoryId: log.categoryId,
        purchasedDate: log.purchasedDate
      })));
      (data.savedRecipes || []).forEach((r) => maps.savedRecipes.set(r.id, JSON.stringify({
        title: r.title,
        timeMinutes: r.timeMinutes || null,
        searchKeywords: r.searchKeywords || ''
      })));
      this.lastSynced = maps;
    }

    loadProfile() {
      try {
        const raw = localStorage.getItem(PROFILE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && parsed.familyCode) {
            return {
              memberName: parsed.memberName || 'わたし',
              familyCode: normalizeInviteCode(parsed.familyCode),
              familyId: parsed.familyId || null,
              familyName: parsed.familyName || 'わが家の買い物リスト'
            };
          }
        }
      } catch {
        // ignore
      }

      const fresh = {
        memberName: 'わたし',
        familyCode: generateInviteCode(),
        familyId: null,
        familyName: 'わが家の買い物リスト'
      };
      this.saveProfile(fresh);
      return fresh;
    }

    saveProfile(profile = this.profile) {
      this.profile = profile;
      try {
        localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
      } catch {
        // ignore
      }
    }

    setStatus(mode) {
      this.mode = mode;
      if (typeof this.onStatusChange === 'function') {
        this.onStatusChange(this.getStatusInfo());
      }
    }

    getStatusInfo() {
      const memberCount = this.members.length > 0 ? this.members.length : 1;
      if (!navigator.onLine) {
        return { mode: 'offline', label: 'オフライン（端末保存）', online: false, memberCount };
      }
      if (this.mode === 'supabase') {
        return { mode: 'supabase', label: `同期中 (${memberCount}人)`, online: true, memberCount };
      }
      if (this.mode === 'local_realtime') {
        return { mode: 'local_realtime', label: '同期中（ローカル）', online: true, memberCount };
      }
      return { mode: 'local', label: '端末保存モード', online: true, memberCount };
    }

    getShareUrl() {
      const url = new URL(window.location.href);
      url.search = '';
      url.hash = '';
      url.searchParams.set('join', this.profile.familyCode);
      return url.toString();
    }

    readInviteCodeFromUrl() {
      const url = new URL(window.location.href);
      const joinCode = normalizeInviteCode(url.searchParams.get('join'));
      return joinCode || null;
    }

    syncUrlInviteCode() {
      // LINE内ブラウザから「Safari/Chromeで開く」や「ホーム画面に追加」しても
      // 同じ家族グループに確実に参加できるよう、URLに現在の招待コードを保持する
      if (!this.profile.familyCode) return;
      try {
        const url = new URL(window.location.href);
        if (url.searchParams.get('join') !== this.profile.familyCode) {
          url.searchParams.set('join', this.profile.familyCode);
          window.history.replaceState({}, '', url.toString());
        }
      } catch {
        // ignore
      }
    }

    loadCachedFamilyState(defaultStaplesBuilder) {
      const key = stateCacheKey(this.profile.familyCode);
      try {
        const raw = localStorage.getItem(key);
        if (raw) {
          const parsed = JSON.parse(raw);
          this.lastRevision = Number(parsed.revision) || 0;
          return {
            staples: Array.isArray(parsed.staples) ? parsed.staples.map(normalizeStaple) : defaultStaplesBuilder(),
            shopping: Array.isArray(parsed.shopping) ? parsed.shopping.map(normalizeShoppingItem) : [],
            purchaseLogs: Array.isArray(parsed.purchaseLogs) ? parsed.purchaseLogs : [],
            savedRecipes: Array.isArray(parsed.savedRecipes) ? parsed.savedRecipes : [],
            revision: this.lastRevision
          };
        }
      } catch {
        // fallback below
      }

      // 既存 v1 からのシームレス移行
      let staples = defaultStaplesBuilder();
      let shopping = [];
      try {
        const legacyStaples = localStorage.getItem(LEGACY_KEYS.STAPLES);
        if (legacyStaples) {
          const parsed = JSON.parse(legacyStaples);
          if (Array.isArray(parsed) && parsed.length > 0) {
            staples = parsed.map(normalizeStaple);
          }
        }
        const legacyShopping = localStorage.getItem(LEGACY_KEYS.SHOPPING);
        if (legacyShopping) {
          const parsed = JSON.parse(legacyShopping);
          if (Array.isArray(parsed)) {
            shopping = parsed.map(normalizeShoppingItem);
          }
        }
      } catch {
        // ignore
      }

      return {
        staples,
        shopping,
        purchaseLogs: [],
        savedRecipes: [],
        revision: 0
      };
    }

    saveCachedFamilyState(payload) {
      const key = stateCacheKey(this.profile.familyCode);
      const record = {
        staples: payload.staples,
        shopping: payload.shopping,
        purchaseLogs: payload.purchaseLogs || [],
        savedRecipes: payload.savedRecipes || [],
        revision: payload.revision || Date.now(),
        updatedAt: Date.now(),
        updatedBy: this.profile.memberName,
        senderId: CLIENT_ID
      };
      this.lastRevision = record.revision;
      try {
        localStorage.setItem(key, JSON.stringify(record));
      } catch (err) {
        console.warn('キャッシュ保存失敗:', err);
      }
      return record;
    }

    async init({ onRemoteUpdate, onStatusChange, onMembersChange, explicitJoinCode = null }) {
      this.onRemoteUpdate = onRemoteUpdate;
      this.onStatusChange = onStatusChange;
      this.onMembersChange = onMembersChange;
      this.explicitJoinCode = explicitJoinCode;

      const cfg = window.KAIMONO_CONFIG || {};
      if (cfg.supabaseUrl && cfg.supabaseAnonKey) {
        await this.initSupabase(cfg);
      } else {
        await this.initLocalRealtime();
      }
    }

    async initSupabase(cfg) {
      if (!navigator.onLine) {
        this.setStatus('offline');
        return;
      }
      try {
        if (!window.supabase || typeof window.supabase.createClient !== 'function') {
          await this.loadSupabaseSdk();
        }
        this.supabase = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
          auth: { persistSession: true, autoRefreshToken: true }
        });

        let session = (await this.supabase.auth.getSession()).data?.session;
        if (!session) {
          const { data: anonData, error: authErr } = await this.supabase.auth.signInAnonymously();
          if (authErr) throw authErr;
          session = anonData?.session;
        }
        this.currentUserId = session?.user?.id || null;

        let joinError = null;
        if (this.explicitJoinCode) {
          // 招待リンクからの参加: 失敗しても勝手に新規グループを作らずエラーを通知する
          const { data, error } = await this.supabase.rpc('join_family_by_code', {
            p_invite_code: this.explicitJoinCode,
            p_display_name: this.profile.memberName
          });
          if (!error && data && data[0]) {
            this.profile.familyId = data[0].family_id;
            this.profile.familyCode = data[0].invite_code;
            this.profile.familyName = data[0].name;
            this.saveProfile();
            this.syncUrlInviteCode();
          } else {
            joinError = new Error(`招待コード「${this.explicitJoinCode}」が見つかりませんでした`);
          }
        } else if (!this.profile.familyId) {
          const { data, error } = await this.supabase.rpc('join_family_by_code', {
            p_invite_code: this.profile.familyCode,
            p_display_name: this.profile.memberName
          });
          if (!error && data && data[0]) {
            this.profile.familyId = data[0].family_id;
            this.profile.familyCode = data[0].invite_code;
            this.profile.familyName = data[0].name;
            this.saveProfile();
          } else {
            const created = await this.supabase.rpc('create_family', {
              p_name: this.profile.familyName,
              p_display_name: this.profile.memberName
            });
            if (!created.error && created.data && created.data[0]) {
              this.profile.familyId = created.data[0].family_id;
              this.profile.familyCode = created.data[0].invite_code;
              this.profile.familyName = created.data[0].name;
              this.saveProfile();
            }
          }
          this.syncUrlInviteCode();
        } else {
          // 既存参加済みグループでも、現在の表示名を DB と確実に一致させる
          await this.syncMemberNameToSupabase();
          this.syncUrlInviteCode();
        }

        if (this.profile.familyId) {
          await this.pullFromSupabase();
          this.subscribeSupabaseRealtime();
          this.setStatus('supabase');
        } else {
          this.setStatus('local');
        }

        if (joinError) {
          throw joinError;
        }
      } catch (err) {
        if (err && String(err.message || '').includes('招待コード')) {
          throw err;
        }
        console.warn('Supabase接続失敗・オフライン/ローカルモードへフォールバック:', err);
        await this.initLocalRealtime();
      }
    }

    async syncMemberNameToSupabase() {
      if (!this.supabase || !this.profile.familyId || !this.currentUserId) return;
      try {
        await this.supabase
          .from('family_members')
          .update({ display_name: this.profile.memberName })
          .eq('family_id', this.profile.familyId)
          .eq('user_id', this.currentUserId);
      } catch (err) {
        console.warn('メンバー名同期失敗:', err);
      }
    }

    loadSupabaseSdk() {
      return new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js';
        script.async = true;
        script.onload = resolve;
        script.onerror = reject;
        document.head.appendChild(script);
      });
    }

    async pullFromSupabase() {
      if (!this.supabase || !this.profile.familyId) return null;
      const fid = this.profile.familyId;
      const [staplesRes, shoppingRes, logsRes, recipesRes, membersRes] = await Promise.all([
        this.supabase.from('staples').select('*').eq('family_id', fid),
        this.supabase.from('shopping_items').select('*').eq('family_id', fid),
        this.supabase.from('purchase_logs').select('*').eq('family_id', fid),
        this.supabase.from('saved_recipes').select('*').eq('family_id', fid).order('created_at', { ascending: false }),
        this.supabase.from('family_members').select('id, user_id, display_name, joined_at').eq('family_id', fid).order('joined_at', { ascending: true })
      ]);

      if (!membersRes.error && Array.isArray(membersRes.data)) {
        this.members = membersRes.data.map((m) => ({
          id: m.id,
          userId: m.user_id,
          displayName: m.display_name || 'メンバー',
          joinedAt: m.joined_at,
          isSelf: Boolean(this.currentUserId && m.user_id === this.currentUserId)
        }));
        if (typeof this.onMembersChange === 'function') {
          this.onMembersChange(this.members);
        }
        if (typeof this.onStatusChange === 'function') {
          this.onStatusChange(this.getStatusInfo());
        }
      }

      if (staplesRes.error || shoppingRes.error) return null;

      const remote = {
        staples: (staplesRes.data || []).map(normalizeStaple),
        shopping: (shoppingRes.data || []).map(normalizeShoppingItem),
        purchaseLogs: (logsRes.data || []).map((r) => ({
          id: r.id,
          stapleId: r.staple_id,
          name: r.name,
          categoryId: r.category_id,
          purchasedDate: r.purchased_date,
          updatedBy: r.updated_by || ''
        })),
        savedRecipes: (recipesRes.data || []).map((r) => ({
          id: r.id,
          title: r.title,
          timeMinutes: r.time_minutes,
          usedIngredients: r.used_ingredients || [],
          seasonings: r.seasonings || [],
          steps: r.steps || [],
          searchKeywords: r.search_keywords || '',
          sourceIngredients: r.source_ingredients || [],
          isFavorite: Boolean(r.is_favorite),
          createdBy: r.created_by || '',
          createdAt: r.created_at
        })),
        revision: Date.now()
      };

      if (remote.staples.length > 0 || remote.shopping.length > 0 || remote.purchaseLogs.length > 0 || remote.savedRecipes.length > 0) {
        // 送信待ちのローカル変更がある場合は古いリモート状態で上書きしない
        if (this.isPushing || this.queuedRecord || this.pushTimer) {
          return null;
        }
        this.recordSyncedSnapshot(remote);
        this.saveCachedFamilyState(remote);
        if (typeof this.onRemoteUpdate === 'function') {
          this.onRemoteUpdate(remote, { source: 'supabase' });
        }
      } else {
        this.recordSyncedSnapshot(remote);
      }
      return remote;
    }

    scheduleRealtimePull() {
      // 自分の書き込み直後のエコー通知やローカル変更待ち中は再取得しない
      if (this.isPushing || this.queuedRecord || this.pushTimer || Date.now() < this.ignoreRealtimeUntil) {
        return;
      }
      clearTimeout(this.pullTimer);
      this.pullTimer = setTimeout(() => {
        this.pullTimer = null;
        if (this.isPushing || this.queuedRecord || this.pushTimer || Date.now() < this.ignoreRealtimeUntil) {
          return;
        }
        this.pullFromSupabase();
      }, 280);
    }

    subscribeSupabaseRealtime() {
      if (!this.supabase || !this.profile.familyId) return;
      if (this.realtimeChannel) {
        this.supabase.removeChannel(this.realtimeChannel);
      }
      const fid = this.profile.familyId;
      this.realtimeChannel = this.supabase
        .channel(`family:${fid}`)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'staples', filter: `family_id=eq.${fid}` }, () => this.scheduleRealtimePull())
        .on('postgres_changes', { event: '*', schema: 'public', table: 'shopping_items', filter: `family_id=eq.${fid}` }, () => this.scheduleRealtimePull())
        .on('postgres_changes', { event: '*', schema: 'public', table: 'purchase_logs', filter: `family_id=eq.${fid}` }, () => this.scheduleRealtimePull())
        .on('postgres_changes', { event: '*', schema: 'public', table: 'saved_recipes', filter: `family_id=eq.${fid}` }, () => this.scheduleRealtimePull())
        .on('postgres_changes', { event: '*', schema: 'public', table: 'family_members', filter: `family_id=eq.${fid}` }, () => this.scheduleRealtimePull())
        .subscribe();
    }

    async initLocalRealtime() {
      this.cleanupLocalRealtime();

      if ('BroadcastChannel' in window) {
        this.bc = new BroadcastChannel('kaimono-family-sync-v2');
        this.bc.onmessage = (event) => {
          const msg = event.data;
          if (!msg || msg.senderId === CLIENT_ID) return;
          if (normalizeInviteCode(msg.familyCode) !== this.profile.familyCode) return;
          if (msg.revision && msg.revision <= this.lastRevision) return;
          this.applyRemotePayload(msg, 'broadcast');
        };
      }

      // ローカル検証サーバー (SSE + REST) が利用可能なら接続（別ブラウザコンテキスト間も同期）
      if (isLocalhost() && navigator.onLine) {
        try {
          const res = await fetch(`/api/sync/${encodeURIComponent(this.profile.familyCode)}`, { cache: 'no-store' });
          if (res.ok) {
            const remote = await res.json();
            if (remote && remote.data && (remote.data.revision || 0) > this.lastRevision) {
              this.applyRemotePayload(remote.data, 'dev_server');
            }
            this.connectDevSse();
            this.setStatus('local_realtime');
            return;
          }
        } catch {
          // 静的サーバーのみの場合は BroadcastChannel / storage 同期を使用
        }
      }

      this.setStatus(navigator.onLine ? 'local_realtime' : 'offline');
    }

    connectDevSse() {
      if (this.eventSource) {
        this.eventSource.close();
      }
      const es = new EventSource(`/api/sync/${encodeURIComponent(this.profile.familyCode)}/stream`);
      es.onmessage = (e) => {
        try {
          const data = JSON.parse(e.data);
          if (!data || data.senderId === CLIENT_ID) return;
          if (data.revision && data.revision <= this.lastRevision) return;
          this.applyRemotePayload(data, 'dev_sse');
        } catch {
          // ignore
        }
      };
      es.onerror = () => {
        // 自動再接続に任せる
      };
      this.eventSource = es;
    }

    cleanupLocalRealtime() {
      if (this.bc) {
        this.bc.close();
        this.bc = null;
      }
      if (this.eventSource) {
        this.eventSource.close();
        this.eventSource = null;
      }
    }

    handleStorageEvent(e) {
      if (e.key !== stateCacheKey(this.profile.familyCode) || !e.newValue) return;
      try {
        const parsed = JSON.parse(e.newValue);
        if (!parsed || parsed.senderId === CLIENT_ID) return;
        if (parsed.revision && parsed.revision <= this.lastRevision) return;
        this.applyRemotePayload(parsed, 'storage');
      } catch {
        // ignore
      }
    }

    applyRemotePayload(data, source) {
      const normalized = {
        staples: Array.isArray(data.staples) ? data.staples.map(normalizeStaple) : [],
        shopping: Array.isArray(data.shopping) ? data.shopping.map(normalizeShoppingItem) : [],
        purchaseLogs: Array.isArray(data.purchaseLogs) ? data.purchaseLogs : [],
        savedRecipes: Array.isArray(data.savedRecipes) ? data.savedRecipes : [],
        revision: Number(data.revision) || Date.now()
      };
      this.lastRevision = normalized.revision;
      try {
        localStorage.setItem(stateCacheKey(this.profile.familyCode), JSON.stringify({
          ...normalized,
          updatedBy: data.updatedBy || '',
          senderId: data.senderId || 'remote'
        }));
      } catch {
        // ignore
      }
      if (typeof this.onRemoteUpdate === 'function') {
        this.onRemoteUpdate(normalized, { source, updatedBy: data.updatedBy || '' });
      }
    }

    async pushState(payload) {
      const record = this.saveCachedFamilyState({
        ...payload,
        revision: Date.now()
      });

      if (!navigator.onLine) {
        this.pendingSyncState = record;
        this.setStatus('offline');
        return;
      }

      if (this.supabase && this.profile.familyId) {
        this.queuedRecord = record;
        this.ignoreRealtimeUntil = Date.now() + 2000;
        clearTimeout(this.pushTimer);
        this.pushTimer = setTimeout(() => {
          this.pushTimer = null;
          this.drainSupabasePushQueue();
        }, 350);
        return;
      }

      if (this.bc) {
        this.bc.postMessage({
          familyCode: this.profile.familyCode,
          ...record
        });
      }

      if (isLocalhost()) {
        fetch(`/api/sync/${encodeURIComponent(this.profile.familyCode)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(record)
        }).catch(() => {
          // 静的サーバー環境では無視
        });
      }
    }

    flushSupabasePushNow() {
      if (!this.supabase || !this.profile.familyId) return;
      if (this.pushTimer) {
        clearTimeout(this.pushTimer);
        this.pushTimer = null;
      }
      if (this.queuedRecord && !this.isPushing) {
        this.drainSupabasePushQueue();
      }
    }

    async drainSupabasePushQueue() {
      if (this.isPushing || !this.queuedRecord) return;
      this.isPushing = true;
      try {
        while (this.queuedRecord) {
          const next = this.queuedRecord;
          this.queuedRecord = null;
          this.ignoreRealtimeUntil = Date.now() + 2000;
          await this.pushToSupabaseDiff(next);
          this.ignoreRealtimeUntil = Date.now() + 1400;
        }
      } finally {
        this.isPushing = false;
      }
    }

    async pushToSupabaseDiff(record) {
      if (!this.supabase || !this.profile.familyId) return;
      const fid = this.profile.familyId;
      const by = this.profile.memberName;
      const nowIso = new Date().toISOString();
      const prev = this.lastSynced;

      try {
        // 1. Staples（変更・追加・削除があった行のみ同期）
        const nextStapleMap = new Map();
        const changedStaples = [];
        record.staples.forEach((s) => {
          const sig = JSON.stringify({
            name: s.name,
            categoryId: s.categoryId,
            isCustom: Boolean(s.isCustom),
            lastPurchasedDate: s.lastPurchasedDate || null
          });
          nextStapleMap.set(s.id, sig);
          if (prev.staples.get(s.id) !== sig) {
            changedStaples.push({
              id: s.id,
              family_id: fid,
              name: s.name,
              category_id: s.categoryId,
              is_custom: Boolean(s.isCustom),
              last_purchased_date: s.lastPurchasedDate || null,
              updated_by: s.updatedBy || by,
              updated_at: nowIso
            });
          }
        });
        const removedStapleIds = [];
        prev.staples.forEach((_, id) => {
          if (!nextStapleMap.has(id)) removedStapleIds.push(id);
        });

        // 2. Shopping items（変更・追加のみ upsert、削除されたIDのみ delete）
        const nextShoppingMap = new Map();
        const changedShopping = [];
        record.shopping.forEach((item) => {
          const sig = JSON.stringify({
            stapleId: item.stapleId || null,
            name: item.name,
            categoryId: item.categoryId,
            qty: item.qty || 1,
            note: item.note || '',
            status: item.status || 'to_buy'
          });
          nextShoppingMap.set(item.id, sig);
          if (prev.shopping.get(item.id) !== sig) {
            changedShopping.push({
              id: item.id,
              family_id: fid,
              staple_id: item.stapleId || null,
              name: item.name,
              category_id: item.categoryId,
              qty: item.qty || 1,
              note: item.note || '',
              status: item.status || 'to_buy',
              updated_by: item.updatedBy || by,
              updated_at: nowIso
            });
          }
        });
        const removedShoppingIds = [];
        prev.shopping.forEach((_, id) => {
          if (!nextShoppingMap.has(id)) removedShoppingIds.push(id);
        });

        // 3. Purchase logs（新規ログのみ upsert）
        const nextLogsMap = new Map();
        const changedLogs = [];
        (record.purchaseLogs || []).forEach((log) => {
          const sig = JSON.stringify({
            name: log.name,
            categoryId: log.categoryId,
            purchasedDate: log.purchasedDate
          });
          nextLogsMap.set(log.id, sig);
          if (prev.purchaseLogs.get(log.id) !== sig) {
            changedLogs.push({
              id: log.id,
              family_id: fid,
              staple_id: log.stapleId || null,
              name: log.name,
              category_id: log.categoryId,
              purchased_date: log.purchasedDate,
              updated_by: log.updatedBy || by
            });
          }
        });

        // 4. Saved recipes（変更・追加のみ upsert、削除されたIDのみ delete）
        const nextRecipesMap = new Map();
        const changedRecipes = [];
        (record.savedRecipes || []).forEach((r) => {
          const sig = JSON.stringify({
            title: r.title,
            timeMinutes: r.timeMinutes || null,
            searchKeywords: r.searchKeywords || ''
          });
          nextRecipesMap.set(r.id, sig);
          if (prev.savedRecipes.get(r.id) !== sig) {
            changedRecipes.push({
              id: r.id,
              family_id: fid,
              title: r.title,
              time_minutes: r.timeMinutes || null,
              used_ingredients: r.usedIngredients || [],
              seasonings: r.seasonings || [],
              steps: r.steps || [],
              search_keywords: r.searchKeywords || '',
              source_ingredients: r.sourceIngredients || [],
              is_favorite: true,
              created_by: r.createdBy || by
            });
          }
        });
        const removedRecipeIds = [];
        prev.savedRecipes.forEach((_, id) => {
          if (!nextRecipesMap.has(id)) removedRecipeIds.push(id);
        });

        const ops = [];
        if (changedStaples.length > 0) {
          ops.push(this.supabase.from('staples').upsert(changedStaples, { onConflict: 'family_id,id' }));
        }
        if (removedStapleIds.length > 0) {
          ops.push(this.supabase.from('staples').delete().eq('family_id', fid).in('id', removedStapleIds));
        }
        if (changedShopping.length > 0) {
          ops.push(this.supabase.from('shopping_items').upsert(changedShopping, { onConflict: 'family_id,id' }));
        }
        if (removedShoppingIds.length > 0) {
          ops.push(this.supabase.from('shopping_items').delete().eq('family_id', fid).in('id', removedShoppingIds));
        }
        if (changedLogs.length > 0) {
          ops.push(this.supabase.from('purchase_logs').upsert(changedLogs, { onConflict: 'family_id,id' }));
        }
        if (changedRecipes.length > 0) {
          ops.push(this.supabase.from('saved_recipes').upsert(changedRecipes, { onConflict: 'family_id,id' }));
        }
        if (removedRecipeIds.length > 0) {
          ops.push(this.supabase.from('saved_recipes').delete().eq('family_id', fid).in('id', removedRecipeIds));
        }

        if (ops.length > 0) {
          const results = await Promise.all(ops);
          const failed = results.find((r) => r && r.error);
          if (failed) throw failed.error;
        }

        this.lastSynced = {
          staples: nextStapleMap,
          shopping: nextShoppingMap,
          purchaseLogs: nextLogsMap,
          savedRecipes: nextRecipesMap
        };
      } catch (err) {
        console.warn('Supabaseへの同期失敗（オフラインキャッシュ保持）:', err);
        this.pendingSyncState = record;
      }
    }

    async joinFamily(inviteCode, defaultStaplesBuilder) {
      const normalized = normalizeInviteCode(inviteCode);
      if (!normalized || normalized.length < 4) {
        throw new Error('招待コードを入力してください');
      }

      clearTimeout(this.pushTimer);
      this.pushTimer = null;
      this.queuedRecord = null;
      this.lastSynced = this.createEmptySyncedMaps();

      if (this.supabase) {
        const { data, error } = await this.supabase.rpc('join_family_by_code', {
          p_invite_code: normalized,
          p_display_name: this.profile.memberName
        });
        if (error || !data || !data[0]) {
          throw new Error('招待コードが見つかりませんでした');
        }
        this.profile.familyId = data[0].family_id;
        this.profile.familyCode = data[0].invite_code;
        this.profile.familyName = data[0].name;
        this.saveProfile();
        this.syncUrlInviteCode();
        this.subscribeSupabaseRealtime();
        const remote = await this.pullFromSupabase();
        this.setStatus('supabase');
        return remote || this.loadCachedFamilyState(defaultStaplesBuilder);
      }

      this.profile.familyCode = normalized;
      this.profile.familyId = null;
      this.saveProfile();
      this.lastRevision = 0;

      // ローカル検証サーバーに既存データがあれば取得
      if (isLocalhost() && navigator.onLine) {
        try {
          const res = await fetch(`/api/sync/${encodeURIComponent(normalized)}`, { cache: 'no-store' });
          if (res.ok) {
            const remote = await res.json();
            if (remote && remote.data) {
              const stateData = {
                staples: (remote.data.staples || []).map(normalizeStaple),
                shopping: (remote.data.shopping || []).map(normalizeShoppingItem),
                purchaseLogs: remote.data.purchaseLogs || [],
                savedRecipes: remote.data.savedRecipes || [],
                revision: remote.data.revision || Date.now()
              };
              this.saveCachedFamilyState(stateData);
              await this.initLocalRealtime();
              return stateData;
            }
          }
        } catch {
          // ignore
        }
      }

      await this.initLocalRealtime();
      return this.loadCachedFamilyState(defaultStaplesBuilder);
    }

    async createNewFamily(familyName, defaultStaplesBuilder) {
      const cleanName = String(familyName || '').trim() || 'わが家の買い物リスト';
      clearTimeout(this.pushTimer);
      this.pushTimer = null;
      this.queuedRecord = null;
      this.lastSynced = this.createEmptySyncedMaps();
      if (this.supabase) {
        const { data, error } = await this.supabase.rpc('create_family', {
          p_name: cleanName,
          p_display_name: this.profile.memberName
        });
        if (error || !data || !data[0]) {
          throw new Error('新しい家族グループの作成に失敗しました');
        }
        this.profile.familyId = data[0].family_id;
        this.profile.familyCode = data[0].invite_code;
        this.profile.familyName = data[0].name;
        this.saveProfile();
        this.syncUrlInviteCode();
        this.subscribeSupabaseRealtime();
        await this.pullFromSupabase();
        this.setStatus('supabase');
      } else {
        this.profile.familyCode = generateInviteCode();
        this.profile.familyId = null;
        this.profile.familyName = cleanName;
        this.saveProfile();
        this.lastRevision = 0;
        await this.initLocalRealtime();
      }

      return {
        staples: defaultStaplesBuilder(),
        shopping: [],
        purchaseLogs: [],
        savedRecipes: [],
        revision: Date.now()
      };
    }

    async updateMemberName(name) {
      const clean = String(name || '').trim() || 'わたし';
      this.profile.memberName = clean;
      this.saveProfile();
      await this.syncMemberNameToSupabase();
      if (this.supabase && this.profile.familyId) {
        await this.pullFromSupabase();
      }
    }

    handleConnectivityChange(isOnline) {
      if (!isOnline) {
        this.setStatus('offline');
        return;
      }
      if (this.supabase) {
        this.setStatus('supabase');
        if (this.pendingSyncState) {
          const pending = this.pendingSyncState;
          this.pendingSyncState = null;
          this.queuedRecord = pending;
          this.drainSupabasePushQueue();
        } else {
          this.pullFromSupabase();
        }
      } else {
        this.initLocalRealtime().then(() => {
          if (this.pendingSyncState) {
            const pending = this.pendingSyncState;
            this.pendingSyncState = null;
            this.pushState(pending);
          }
        });
      }
    }
  }

  window.KAIMONO_SYNC = {
    engine: new KaimonoSyncEngine(),
    normalizeShoppingItem,
    normalizeStaple,
    normalizeInviteCode
  };
})();
