/* 旅遊分帳系統：幣別設定、預設資料結構與範例測試資料 */
(function (global) {
  'use strict';

  var app = (global.TravelSplit = global.TravelSplit || {});

  // 支援的幣別與顯示格式
  var CURRENCIES = {
    JPY: { code: 'JPY', name: '日圓', symbol: '¥', decimals: 0 },
    TWD: { code: 'TWD', name: '新台幣', symbol: 'NT$', decimals: 0 },
    USD: { code: 'USD', name: '美元', symbol: 'US$', decimals: 2 },
    EUR: { code: 'EUR', name: '歐元', symbol: '€', decimals: 2 },
    KRW: { code: 'KRW', name: '韓元', symbol: '₩', decimals: 0 }
  };

  // 範例旅程 ID（一鍵載入時用來識別與覆寫範例資料）
  var SAMPLE_TRIP_ID = 'trip-tokyo-newyear-2026';

  /**
   * 產生簡易且唯一的識別碼
   */
  function generateId(prefix) {
    var safePrefix = prefix || 'item';
    var randomPart = Math.random().toString(36).slice(2, 8);
    return safePrefix + '-' + Date.now().toString(36) + '-' + randomPart;
  }

  /**
   * 取得支援幣別清單陣列，供下拉選單渲染使用
   */
  function getCurrencyList() {
    return Object.keys(CURRENCIES).map(function (code) {
      return CURRENCIES[code];
    });
  }

  /**
   * 取得幣別資訊，找不到時退回日圓設定
   */
  function getCurrencyMeta(code) {
    return CURRENCIES[code] || CURRENCIES.JPY;
  }

  /**
   * 格式化金額：加上千分位逗號與對應幣別符號
   */
  function formatMoney(amount, currencyCode) {
    var meta = getCurrencyMeta(currencyCode);
    var value = Number(amount);
    if (!Number.isFinite(value)) {
      value = 0;
    }

    var absFormatted = new Intl.NumberFormat('zh-TW', {
      minimumFractionDigits: meta.decimals,
      maximumFractionDigits: meta.decimals
    }).format(Math.abs(value));

    return (value < 0 ? '-' : '') + meta.symbol + absFormatted;
  }

  /**
   * 建立應用程式預設空白狀態
   */
  function createDefaultState() {
    return {
      version: 1,
      activeTripId: null,
      trips: [],
      auth: {
        isLoggedIn: false,
        user: null
      },
      cardSettings: {
        foreignFeeRate: 1.5,
        cashbackRate: 3.0
      },
      updatedAt: null
    };
  }

  /**
   * 建立 PRD 指定的「日本東京跨年」範例測試資料（回傳全新物件避免汙染原始範本）
   */
  function createSampleTrip() {
    return {
      id: SAMPLE_TRIP_ID,
      name: '日本東京跨年',
      startDate: '2026-12-26',
      endDate: '2027-01-03',
      baseCurrency: 'JPY',
      exchangeRates: {
        JPY: 1
      },
      members: [
        { id: 'member-1', name: '我自己', email: '' },
        { id: 'member-2', name: 'Weichi', email: 'willy117@gmail.com' },
        { id: 'member-3', name: '吉伊', email: '' },
        { id: 'member-4', name: '兔兔', email: '' },
        { id: 'member-5', name: '小八', email: '' }
      ],
      expenses: [
        {
          id: 'expense-1',
          date: '2026-12-26',
          title: '成田特快車票',
          payerId: 'member-2',
          amount: 15700,
          currency: 'JPY',
          exchangeRate: 1,
          participantIds: ['member-1', 'member-2', 'member-3', 'member-4', 'member-5'],
          isCardPayment: false,
          foreignFeeRate: 1.5,
          cashbackRate: 3.0
        },
        {
          id: 'expense-2',
          date: '2026-12-28',
          title: '敘敘院燒肉',
          payerId: 'member-4',
          amount: 35500,
          currency: 'JPY',
          exchangeRate: 1,
          participantIds: ['member-1', 'member-2', 'member-3', 'member-4', 'member-5'],
          isCardPayment: false,
          foreignFeeRate: 1.5,
          cashbackRate: 3.0
        },
        {
          id: 'expense-3',
          date: '2026-12-29',
          title: '富士山娃娃',
          payerId: 'member-3',
          amount: 20500,
          currency: 'JPY',
          exchangeRate: 1,
          participantIds: ['member-1', 'member-4', 'member-3', 'member-5'],
          isCardPayment: false,
          foreignFeeRate: 1.5,
          cashbackRate: 3.0
        },
        {
          id: 'expense-4',
          date: '2026-12-31',
          title: '迪士尼樂園門票',
          payerId: 'member-4',
          amount: 39800,
          currency: 'JPY',
          exchangeRate: 1,
          participantIds: ['member-4', 'member-3', 'member-1', 'member-2'],
          isCardPayment: false,
          foreignFeeRate: 1.5,
          cashbackRate: 3.0
        },
        {
          id: 'expense-5',
          date: '2027-01-01',
          title: '開運御守',
          payerId: 'member-1',
          amount: 5000,
          currency: 'JPY',
          exchangeRate: 1,
          participantIds: ['member-1', 'member-2'],
          isCardPayment: false,
          foreignFeeRate: 1.5,
          cashbackRate: 3.0
        }
      ]
    };
  }

  app.data = {
    CURRENCIES: CURRENCIES,
    SAMPLE_TRIP_ID: SAMPLE_TRIP_ID,
    generateId: generateId,
    getCurrencyList: getCurrencyList,
    getCurrencyMeta: getCurrencyMeta,
    formatMoney: formatMoney,
    createDefaultState: createDefaultState,
    createSampleTrip: createSampleTrip
  };
})(window);
