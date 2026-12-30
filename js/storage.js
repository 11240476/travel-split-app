/* 旅遊分帳系統：本機 LocalStorage 儲存與授權白名單層 */
(function (global) {
  'use strict';

  var app = (global.TravelSplit = global.TravelSplit || {});
  var STORAGE_KEY = 'travel_split_app_state_v1';

  // 允許登入存取的白名單（不會直接顯示在前端介面上）
  var ALLOWED_EMAILS = ['willy117@gmail.com'];

  /**
   * 檢查瀏覽器是否可使用 LocalStorage
   */
  function isAvailable() {
    try {
      var testKey = '__travel_split_storage_test__';
      global.localStorage.setItem(testKey, '1');
      global.localStorage.removeItem(testKey);
      return true;
    } catch (err) {
      return false;
    }
  }

  /**
   * 正規化並補齊狀態欄位，避免舊資料或殘缺資料造成錯誤
   */
  function normalizeState(raw) {
    var base = app.data.createDefaultState();
    if (!raw || typeof raw !== 'object') {
      return base;
    }

    var trips = Array.isArray(raw.trips) ? raw.trips : [];
    var activeTripId =
      typeof raw.activeTripId === 'string' &&
      trips.some(function (t) { return t && t.id === raw.activeTripId; })
        ? raw.activeTripId
        : (trips.length > 0 && trips[0] ? trips[0].id : null);

    var cardSettings = raw.cardSettings && typeof raw.cardSettings === 'object'
      ? {
          foreignFeeRate: Number.isFinite(Number(raw.cardSettings.foreignFeeRate))
            ? Number(raw.cardSettings.foreignFeeRate)
            : base.cardSettings.foreignFeeRate,
          cashbackRate: Number.isFinite(Number(raw.cardSettings.cashbackRate))
            ? Number(raw.cardSettings.cashbackRate)
            : base.cardSettings.cashbackRate
        }
      : base.cardSettings;

    var auth = raw.auth && typeof raw.auth === 'object'
      ? {
          isLoggedIn: Boolean(raw.auth.isLoggedIn),
          user: raw.auth.user || null
        }
      : base.auth;

    return {
      version: 1,
      activeTripId: activeTripId,
      trips: trips,
      auth: auth,
      cardSettings: cardSettings,
      updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : null
    };
  }

  /**
   * 從 LocalStorage 讀取狀態
   */
  function loadState() {
    if (!isAvailable()) {
      return app.data.createDefaultState();
    }

    try {
      var text = global.localStorage.getItem(STORAGE_KEY);
      if (!text) {
        return app.data.createDefaultState();
      }
      return normalizeState(JSON.parse(text));
    } catch (err) {
      return app.data.createDefaultState();
    }
  }

  /**
   * 將狀態寫入 LocalStorage
   */
  function saveState(state) {
    var next = normalizeState(state);
    next.updatedAt = new Date().toISOString();

    if (!isAvailable()) {
      return {
        ok: false,
        state: next,
        error: '瀏覽器目前不支援或已停用 LocalStorage，資料無法持久化保存。'
      };
    }

    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      return { ok: true, state: next };
    } catch (err) {
      return {
        ok: false,
        state: next,
        error: '寫入本機儲存失敗，請確認瀏覽器儲存空間是否已滿。'
      };
    }
  }

  /**
   * 取得目前啟用中的旅程
   */
  function getActiveTrip(state) {
    if (!state || !Array.isArray(state.trips)) {
      return null;
    }
    return (
      state.trips.find(function (trip) {
        return trip && trip.id === state.activeTripId;
      }) || null
    );
  }

  /**
   * 載入或重設「日本東京跨年」範例測試資料並保存
   */
  function loadSampleTrip(state) {
    var next = normalizeState(state);
    var sample = app.data.createSampleTrip();
    var existingIndex = next.trips.findIndex(function (trip) {
      return trip && trip.id === sample.id;
    });

    if (existingIndex >= 0) {
      next.trips[existingIndex] = sample;
    } else {
      next.trips.push(sample);
    }
    next.activeTripId = sample.id;

    return saveState(next);
  }

  /**
   * 清除本機儲存資料並回傳預設狀態
   */
  function clearState() {
    if (isAvailable()) {
      try {
        global.localStorage.removeItem(STORAGE_KEY);
      } catch (err) {
        // 忽略移除失敗，仍回傳空白狀態
      }
    }
    return app.data.createDefaultState();
  }

  /**
   * 檢查輸入的 Email 是否在允許存取的白名單內
   */
  function isEmailAllowed(email) {
    if (typeof email !== 'string') {
      return false;
    }
    var normalized = email.trim().toLowerCase();
    return ALLOWED_EMAILS.indexOf(normalized) !== -1;
  }

  /**
   * 檢查 Email 是否具備存取權限（系統授權白名單，或任一已建立旅程成員的綁定 Email）
   */
  function checkEmailAccess(email, state) {
    if (typeof email !== 'string') {
      return { allowed: false, role: null };
    }
    var normalized = email.trim().toLowerCase();
    if (!normalized) {
      return { allowed: false, role: null };
    }
    if (isEmailAllowed(normalized)) {
      return { allowed: true, role: 'authorized' };
    }

    var trips = state && Array.isArray(state.trips) ? state.trips : [];
    var isTripMember = trips.some(function (trip) {
      var members = trip && Array.isArray(trip.members) ? trip.members : [];
      return members.some(function (member) {
        return member && typeof member.email === 'string' &&
          member.email.trim().toLowerCase() === normalized;
      });
    });

    if (isTripMember) {
      return { allowed: true, role: 'member' };
    }
    return { allowed: false, role: null };
  }

  /**
   * 將通過驗證的 Google 帳號登入狀態持久化至 LocalStorage
   */
  function loginUser(state, email, displayName, photoURL, uid) {
    var next = normalizeState(state);
    var normalizedEmail = String(email || '').trim().toLowerCase();
    var access = checkEmailAccess(normalizedEmail, next);

    if (!access.allowed) {
      return {
        ok: false,
        state: next,
        error: '此 Email 尚未在授權白名單或任何旅程成員名單中，無法存取旅程資料。'
      };
    }

    var finalName = String(displayName || '').trim();
    if (!finalName) {
      finalName = normalizedEmail.split('@')[0] || '旅伴';
    }

    next.auth = {
      isLoggedIn: true,
      user: {
        uid: String(uid || ''),
        name: finalName,
        email: normalizedEmail,
        photoURL: String(photoURL || ''),
        role: access.role,
        loginAt: new Date().toISOString()
      }
    };

    return saveState(next);
  }

  /**
   * 登出並清除登入狀態（保留本機旅程與支出資料）
   */
  function logoutUser(state) {
    var next = normalizeState(state);
    next.auth = {
      isLoggedIn: false,
      user: null
    };
    return saveState(next);
  }

  app.storage = {
    STORAGE_KEY: STORAGE_KEY,
    isAvailable: isAvailable,
    loadState: loadState,
    saveState: saveState,
    getActiveTrip: getActiveTrip,
    loadSampleTrip: loadSampleTrip,
    clearState: clearState,
    isEmailAllowed: isEmailAllowed,
    checkEmailAccess: checkEmailAccess,
    loginUser: loginUser,
    logoutUser: logoutUser
  };
})(window);
