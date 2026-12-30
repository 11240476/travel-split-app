/* 旅遊分帳系統：Firebase Google 登入 + LocalStorage 儲存（旅程與成員、支出與回饋試算、分帳結算與最簡轉帳建議） */
(function (global) {
  'use strict';

  var app = global.TravelSplit;
  var state = null;
  var editingTripId = null;
  var editingMemberId = null;
  var editingExpenseId = null;
  var firebaseBound = false;
  var isHandlingPopupLogin = false;
  var elements = {};

  function cacheElements() {
    elements.storageBadge = document.getElementById('storageBadge');
    elements.headerUserBar = document.getElementById('headerUserBar');
    elements.headerUserAvatar = document.getElementById('headerUserAvatar');
    elements.headerUserName = document.getElementById('headerUserName');
    elements.headerUserRole = document.getElementById('headerUserRole');
    elements.logoutBtn = document.getElementById('logoutBtn');
    elements.feedbackBanner = document.getElementById('feedbackBanner');

    // 登入區與主工作區
    elements.loginSection = document.getElementById('loginSection');
    elements.loginStatusText = document.getElementById('loginStatusText');
    elements.googleLoginBtn = document.getElementById('googleLoginBtn');
    elements.googleLoginBtnText = document.getElementById('googleLoginBtnText');
    elements.loginFormError = document.getElementById('loginFormError');
    elements.appWorkspace = document.getElementById('appWorkspace');

    // 旅程工具列與按鈕
    elements.loadSampleBtn = document.getElementById('loadSampleBtn');
    elements.clearDataBtn = document.getElementById('clearDataBtn');
    elements.tripSelect = document.getElementById('tripSelect');
    elements.newTripBtn = document.getElementById('newTripBtn');
    elements.editTripBtn = document.getElementById('editTripBtn');
    elements.deleteTripBtn = document.getElementById('deleteTripBtn');

    // 旅程表單
    elements.tripForm = document.getElementById('tripForm');
    elements.tripFormTitle = document.getElementById('tripFormTitle');
    elements.tripNameInput = document.getElementById('tripNameInput');
    elements.tripStartInput = document.getElementById('tripStartInput');
    elements.tripEndInput = document.getElementById('tripEndInput');
    elements.tripCurrencySelect = document.getElementById('tripCurrencySelect');
    elements.tripFormError = document.getElementById('tripFormError');
    elements.cancelTripFormBtn = document.getElementById('cancelTripFormBtn');

    // 旅程摘要與空狀態
    elements.emptyState = document.getElementById('emptyState');
    elements.tripSummary = document.getElementById('tripSummary');
    elements.previewTripName = document.getElementById('previewTripName');
    elements.previewTripDate = document.getElementById('previewTripDate');
    elements.previewTripCurrency = document.getElementById('previewTripCurrency');
    elements.previewTripCounts = document.getElementById('previewTripCounts');
    elements.lastUpdatedText = document.getElementById('lastUpdatedText');

    // 成員管理
    elements.memberSection = document.getElementById('memberSection');
    elements.memberForm = document.getElementById('memberForm');
    elements.memberFormTitle = document.getElementById('memberFormTitle');
    elements.memberNameInput = document.getElementById('memberNameInput');
    elements.memberEmailInput = document.getElementById('memberEmailInput');
    elements.memberSubmitBtn = document.getElementById('memberSubmitBtn');
    elements.cancelMemberEditBtn = document.getElementById('cancelMemberEditBtn');
    elements.memberFormError = document.getElementById('memberFormError');
    elements.memberEmptyState = document.getElementById('memberEmptyState');
    elements.memberListWrap = document.getElementById('memberListWrap');
    elements.memberTableBody = document.getElementById('memberTableBody');

    // 支出記帳與信用卡回饋設定
    elements.expenseSection = document.getElementById('expenseSection');
    elements.expenseTotalBadge = document.getElementById('expenseTotalBadge');
    elements.cardFeeRateInput = document.getElementById('cardFeeRateInput');
    elements.cardCashbackRateInput = document.getElementById('cardCashbackRateInput');
    elements.cardNetRateText = document.getElementById('cardNetRateText');
    elements.expenseNoMemberNotice = document.getElementById('expenseNoMemberNotice');
    elements.expenseForm = document.getElementById('expenseForm');
    elements.expenseFormTitle = document.getElementById('expenseFormTitle');
    elements.expenseDateInput = document.getElementById('expenseDateInput');
    elements.expenseTitleInput = document.getElementById('expenseTitleInput');
    elements.expensePayerSelect = document.getElementById('expensePayerSelect');
    elements.expenseAmountInput = document.getElementById('expenseAmountInput');
    elements.expenseCurrencySelect = document.getElementById('expenseCurrencySelect');
    elements.exchangeRateRow = document.getElementById('exchangeRateRow');
    elements.rateFromCode = document.getElementById('rateFromCode');
    elements.rateToCode = document.getElementById('rateToCode');
    elements.expenseRateInput = document.getElementById('expenseRateInput');
    elements.convertedPreviewText = document.getElementById('convertedPreviewText');
    elements.selectAllParticipantsBtn = document.getElementById('selectAllParticipantsBtn');
    elements.clearParticipantsBtn = document.getElementById('clearParticipantsBtn');
    elements.expenseParticipantsList = document.getElementById('expenseParticipantsList');
    elements.expenseCardCheckbox = document.getElementById('expenseCardCheckbox');
    elements.liveSplitText = document.getElementById('liveSplitText');
    elements.liveSplitDetailText = document.getElementById('liveSplitDetailText');
    elements.liveCardPreview = document.getElementById('liveCardPreview');
    elements.liveFeeText = document.getElementById('liveFeeText');
    elements.liveCashbackText = document.getElementById('liveCashbackText');
    elements.liveNetText = document.getElementById('liveNetText');
    elements.liveCardNote = document.getElementById('liveCardNote');
    elements.expenseFormError = document.getElementById('expenseFormError');
    elements.expenseSubmitBtn = document.getElementById('expenseSubmitBtn');
    elements.cancelExpenseEditBtn = document.getElementById('cancelExpenseEditBtn');
    elements.expenseEmptyState = document.getElementById('expenseEmptyState');
    elements.expenseTableWrap = document.getElementById('expenseTableWrap');
    elements.expenseTableBody = document.getElementById('expenseTableBody');

    // 分帳結算與最簡轉帳建議
    elements.settlementSection = document.getElementById('settlementSection');
    elements.settlementBalanceBadge = document.getElementById('settlementBalanceBadge');
    elements.settlementEmptyState = document.getElementById('settlementEmptyState');
    elements.settlementContent = document.getElementById('settlementContent');
    elements.settlementTotalExpense = document.getElementById('settlementTotalExpense');
    elements.settlementCheckTotals = document.getElementById('settlementCheckTotals');
    elements.settlementTransferCount = document.getElementById('settlementTransferCount');
    elements.settlementTableBody = document.getElementById('settlementTableBody');
    elements.copySettlementBtn = document.getElementById('copySettlementBtn');
    elements.transferList = document.getElementById('transferList');
    elements.settlementSettledText = document.getElementById('settlementSettledText');
  }

  function showFeedback(message, type) {
    elements.feedbackBanner.textContent = message;
    elements.feedbackBanner.className = 'feedback-banner is-' + (type || 'success');
    elements.feedbackBanner.hidden = false;
  }

  function showInlineError(el, message) {
    if (!message) {
      el.textContent = '';
      el.hidden = true;
      return;
    }
    el.textContent = message;
    el.hidden = false;
  }

  function cloneState(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function persistState(nextState, successMessage) {
    var result = app.storage.saveState(nextState);
    state = result.state;
    renderAll();

    if (result.ok) {
      if (successMessage) {
        showFeedback(successMessage, 'success');
      }
      return true;
    }

    showFeedback(result.error, 'error');
    return false;
  }

  function renderStorageBadge() {
    if (app.storage.isAvailable()) {
      elements.storageBadge.textContent = '本機儲存正常（LocalStorage）';
      elements.storageBadge.className = 'status-badge is-ok';
    } else {
      elements.storageBadge.textContent = '本機儲存不可用';
      elements.storageBadge.className = 'status-badge is-warn';
    }
  }

  function populateCurrencySelects() {
    var list = app.data.getCurrencyList();
    [elements.tripCurrencySelect, elements.expenseCurrencySelect].forEach(function (selectEl) {
      selectEl.textContent = '';
      list.forEach(function (meta) {
        var option = document.createElement('option');
        option.value = meta.code;
        option.textContent = meta.name + '（' + meta.code + '）';
        selectEl.appendChild(option);
      });
    });
  }

  function formatDisplayDate(isoDate) {
    if (typeof isoDate !== 'string' || !isoDate) {
      return '—';
    }
    return isoDate.replace(/-/g, '/');
  }

  function formatTimestamp(isoString) {
    if (!isoString) {
      return '';
    }
    var date = new Date(isoString);
    if (Number.isNaN(date.getTime())) {
      return '';
    }
    return '最後儲存時間：' + date.toLocaleString('zh-TW', { hour12: false });
  }

  function getTodayIso() {
    var now = new Date();
    var year = now.getFullYear();
    var month = String(now.getMonth() + 1).padStart(2, '0');
    var day = String(now.getDate()).padStart(2, '0');
    return year + '-' + month + '-' + day;
  }

  function isValidEmailFormat(email) {
    if (!email) {
      return true;
    }
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  function countMemberExpenses(trip, memberId) {
    var expenses = Array.isArray(trip.expenses) ? trip.expenses : [];
    return expenses.reduce(function (count, expense) {
      var isPayer = expense.payerId === memberId;
      var isParticipant =
        Array.isArray(expense.participantIds) &&
        expense.participantIds.indexOf(memberId) !== -1;
      return count + (isPayer || isParticipant ? 1 : 0);
    }, 0);
  }

  function getSelectedParticipantIds() {
    var checked = elements.expenseParticipantsList.querySelectorAll('input[type="checkbox"]:checked');
    return Array.prototype.map.call(checked, function (input) {
      return input.value;
    });
  }

  function syncParticipantChipStyles() {
    var chips = elements.expenseParticipantsList.querySelectorAll('.checkbox-chip');
    Array.prototype.forEach.call(chips, function (chip) {
      var input = chip.querySelector('input[type="checkbox"]');
      chip.classList.toggle('is-checked', Boolean(input && input.checked));
    });
  }

  function getActiveCardRates() {
    var fee = Number(state.cardSettings.foreignFeeRate);
    var cb = Number(state.cardSettings.cashbackRate);
    return {
      foreignFeeRate: Number.isFinite(fee) && fee >= 0 ? fee : 0,
      cashbackRate: Number.isFinite(cb) && cb >= 0 ? cb : 0
    };
  }

  /* ==================== 渲染函式 ==================== */

  function renderTripSelector(activeTrip) {
    var trips = Array.isArray(state.trips) ? state.trips : [];
    elements.tripSelect.textContent = '';

    if (trips.length === 0) {
      var emptyOpt = document.createElement('option');
      emptyOpt.value = '';
      emptyOpt.textContent = '尚未建立旅程';
      elements.tripSelect.appendChild(emptyOpt);
      elements.tripSelect.disabled = true;
      elements.editTripBtn.disabled = true;
      elements.deleteTripBtn.disabled = true;
      return;
    }

    trips.forEach(function (trip) {
      var opt = document.createElement('option');
      opt.value = trip.id;
      opt.textContent = trip.name + '（' + trip.baseCurrency + '）';
      elements.tripSelect.appendChild(opt);
    });

    elements.tripSelect.disabled = false;
    elements.tripSelect.value = activeTrip ? activeTrip.id : '';
    elements.editTripBtn.disabled = !activeTrip;
    elements.deleteTripBtn.disabled = !activeTrip;
  }

  function renderTripSummary(trip) {
    if (!trip) {
      elements.emptyState.hidden = false;
      elements.tripSummary.hidden = true;
      return;
    }

    elements.emptyState.hidden = true;
    elements.tripSummary.hidden = false;

    var currencyMeta = app.data.getCurrencyMeta(trip.baseCurrency);
    var members = Array.isArray(trip.members) ? trip.members : [];
    var expenses = Array.isArray(trip.expenses) ? trip.expenses : [];

    elements.previewTripName.textContent = trip.name;
    elements.previewTripDate.textContent =
      formatDisplayDate(trip.startDate) + ' 至 ' + formatDisplayDate(trip.endDate);
    elements.previewTripCurrency.textContent = currencyMeta.name + '（' + currencyMeta.code + '）';
    elements.previewTripCounts.textContent = members.length + ' 人／' + expenses.length + ' 筆';
    elements.lastUpdatedText.textContent = formatTimestamp(state.updatedAt);
  }

  function renderMembers(trip) {
    if (!trip) {
      elements.memberSection.hidden = true;
      return;
    }

    elements.memberSection.hidden = false;
    var members = Array.isArray(trip.members) ? trip.members : [];

    if (members.length === 0) {
      elements.memberEmptyState.hidden = false;
      elements.memberListWrap.hidden = true;
      return;
    }

    elements.memberEmptyState.hidden = true;
    elements.memberListWrap.hidden = false;
    elements.memberTableBody.textContent = '';

    members.forEach(function (member) {
      var tr = document.createElement('tr');
      var linkedCount = countMemberExpenses(trip, member.id);

      var tdName = document.createElement('td');
      var nameStrong = document.createElement('strong');
      nameStrong.textContent = member.name;
      tdName.appendChild(nameStrong);

      var tdEmail = document.createElement('td');
      if (member.email) {
        tdEmail.textContent = member.email;
      } else {
        tdEmail.textContent = '未綁定';
        tdEmail.className = 'muted-cell';
      }

      var tdCount = document.createElement('td');
      tdCount.className = 'text-right';
      var badge = document.createElement('span');
      badge.className = 'badge-count' + (linkedCount > 0 ? ' is-used' : '');
      badge.textContent = linkedCount + ' 筆';
      tdCount.appendChild(badge);

      var tdActions = document.createElement('td');
      tdActions.className = 'text-right';
      var actionGroup = document.createElement('div');
      actionGroup.className = 'table-actions';

      var editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'btn btn-secondary btn-sm';
      editBtn.textContent = '編輯';
      editBtn.setAttribute('data-action', 'edit-member');
      editBtn.setAttribute('data-member-id', member.id);

      var deleteBtn = document.createElement('button');
      deleteBtn.type = 'button';
      deleteBtn.className = 'btn btn-danger-outline btn-sm';
      deleteBtn.textContent = '刪除';
      deleteBtn.setAttribute('data-action', 'delete-member');
      deleteBtn.setAttribute('data-member-id', member.id);

      actionGroup.appendChild(editBtn);
      actionGroup.appendChild(deleteBtn);
      tdActions.appendChild(actionGroup);

      tr.appendChild(tdName);
      tr.appendChild(tdEmail);
      tr.appendChild(tdCount);
      tr.appendChild(tdActions);
      elements.memberTableBody.appendChild(tr);
    });
  }

  function renderCardSettings() {
    var rates = getActiveCardRates();
    if (document.activeElement !== elements.cardFeeRateInput) {
      elements.cardFeeRateInput.value = String(rates.foreignFeeRate);
    }
    if (document.activeElement !== elements.cardCashbackRateInput) {
      elements.cardCashbackRateInput.value = String(rates.cashbackRate);
    }

    var netRate = rates.cashbackRate - rates.foreignFeeRate;
    var sign = netRate > 0 ? '+' : '';
    elements.cardNetRateText.textContent = sign + netRate.toFixed(2) + '%';
    elements.cardNetRateText.classList.toggle('is-negative', netRate < 0);
  }

  function renderExpenseFormOptions(trip) {
    var members = Array.isArray(trip.members) ? trip.members : [];
    var prevPayer = elements.expensePayerSelect.value;
    var prevSelectedIds = getSelectedParticipantIds();
    var hasPrevCheckboxes = elements.expenseParticipantsList.children.length > 0;

    // 付款人選單
    elements.expensePayerSelect.textContent = '';
    members.forEach(function (member) {
      var opt = document.createElement('option');
      opt.value = member.id;
      opt.textContent = member.name;
      elements.expensePayerSelect.appendChild(opt);
    });

    if (prevPayer && members.some(function (m) { return m.id === prevPayer; })) {
      elements.expensePayerSelect.value = prevPayer;
    }

    // 分攤對象多選框
    elements.expenseParticipantsList.textContent = '';
    members.forEach(function (member) {
      var label = document.createElement('label');
      label.className = 'checkbox-chip';

      var input = document.createElement('input');
      input.type = 'checkbox';
      input.value = member.id;
      if (editingExpenseId || hasPrevCheckboxes) {
        input.checked = prevSelectedIds.indexOf(member.id) !== -1;
      } else {
        input.checked = true;
      }

      var textSpan = document.createElement('span');
      textSpan.textContent = member.name;

      label.appendChild(input);
      label.appendChild(textSpan);
      elements.expenseParticipantsList.appendChild(label);
    });

    syncParticipantChipStyles();

    // 若非編輯狀態且日期尚未填寫，預設為旅程開始日期或今日
    if (!editingExpenseId && !elements.expenseDateInput.value) {
      elements.expenseDateInput.value = trip.startDate || getTodayIso();
    }
    if (!editingExpenseId && !elements.expenseCurrencySelect.value) {
      elements.expenseCurrencySelect.value = trip.baseCurrency || 'JPY';
    }
  }

  function updateExpenseLivePreview() {
    var activeTrip = app.storage.getActiveTrip(state);
    if (!activeTrip) {
      return;
    }

    var baseCurrency = activeTrip.baseCurrency || 'JPY';
    var currency = elements.expenseCurrencySelect.value || baseCurrency;
    var isForeign = currency !== baseCurrency;
    var amount = Number(elements.expenseAmountInput.value);
    var rate = isForeign ? Number(elements.expenseRateInput.value) : 1;

    // 顯示或隱藏手動匯率欄位
    elements.exchangeRateRow.hidden = !isForeign;
    if (isForeign) {
      elements.rateFromCode.textContent = currency;
      elements.rateToCode.textContent = baseCurrency;
      if (Number.isFinite(amount) && amount > 0 && Number.isFinite(rate) && rate > 0) {
        var converted = app.calc.convertToBaseCurrency(amount, currency, baseCurrency, rate);
        var convertedRounded = app.calc.roundByCurrency(converted, baseCurrency);
        elements.convertedPreviewText.textContent =
          '換算主要幣別：≈ ' + app.data.formatMoney(convertedRounded, baseCurrency);
      } else {
        elements.convertedPreviewText.textContent = '請輸入大於 0 的匯率與金額以預覽換算';
      }
    }

    // 即時人均分攤試算
    var participantIds = getSelectedParticipantIds();
    var payerId = elements.expensePayerSelect.value;
    var members = Array.isArray(activeTrip.members) ? activeTrip.members : [];
    var memberMap = {};
    members.forEach(function (m) { memberMap[m.id] = m.name; });

    if (!Number.isFinite(amount) || amount <= 0 || participantIds.length === 0) {
      elements.liveSplitText.textContent = '請輸入金額並選擇分攤對象';
      elements.liveSplitDetailText.hidden = true;
    } else if (isForeign && (!Number.isFinite(rate) || rate <= 0)) {
      elements.liveSplitText.textContent = '請輸入有效手動匯率以計算主要幣別分攤';
      elements.liveSplitDetailText.hidden = true;
    } else {
      var origSplit = app.calc.calculateExpenseSplit(amount, participantIds, payerId);
      var splitSummary =
        participantIds.length +
        ' 人分攤，每人約 ' +
        app.data.formatMoney(Math.round(origSplit.averageExact), currency);

      if (isForeign) {
        var baseAmount = app.calc.convertToBaseCurrency(amount, currency, baseCurrency, rate);
        var baseSplit = app.calc.calculateExpenseSplit(baseAmount, participantIds, payerId);
        splitSummary +=
          '（≈ ' + app.data.formatMoney(baseSplit.baseShare, baseCurrency) + '／人）';
        if (baseSplit.remainder !== 0) {
          var absNameBase = memberMap[baseSplit.absorberId] || '付款人';
          elements.liveSplitDetailText.textContent =
            '依主要幣別整數四捨五入：差額 ' +
            (baseSplit.remainder > 0 ? '+' : '') +
            app.data.formatMoney(baseSplit.remainder, baseCurrency) +
            ' 由「' + absNameBase + '」吸收（實際應付 ' +
            app.data.formatMoney(baseSplit.shares[baseSplit.absorberId], baseCurrency) + '）。';
          elements.liveSplitDetailText.hidden = false;
        } else {
          elements.liveSplitDetailText.hidden = true;
        }
      } else if (origSplit.remainder !== 0) {
        var absName = memberMap[origSplit.absorberId] || '付款人';
        elements.liveSplitDetailText.textContent =
          '整數四捨五入：差額 ' +
          (origSplit.remainder > 0 ? '+' : '') +
          app.data.formatMoney(origSplit.remainder, currency) +
          ' 由「' + absName + '」吸收（實際應付 ' +
          app.data.formatMoney(origSplit.shares[origSplit.absorberId], currency) + '）。';
        elements.liveSplitDetailText.hidden = false;
      } else {
        elements.liveSplitDetailText.hidden = true;
      }

      elements.liveSplitText.textContent = splitSummary;
    }

    // 即時刷卡海外回饋試算
    var isCard = elements.expenseCardCheckbox.checked;
    elements.liveCardPreview.hidden = !isCard;
    elements.liveCardNote.hidden = !isCard;

    if (isCard) {
      var cardRates = getActiveCardRates();
      var reward = app.calc.calculateCardReward(
        amount > 0 ? amount : 0,
        cardRates.foreignFeeRate,
        cardRates.cashbackRate,
        currency
      );
      elements.liveFeeText.textContent =
        '+' + app.data.formatMoney(reward.foreignFee, currency) +
        '（' + cardRates.foreignFeeRate + '%）';
      elements.liveCashbackText.textContent =
        '-' + app.data.formatMoney(reward.cashback, currency) +
        '（' + cardRates.cashbackRate + '%）';
      elements.liveNetText.textContent = app.data.formatMoney(reward.netExpense, currency);
    }
  }

  function renderExpenses(trip) {
    if (!trip) {
      elements.expenseSection.hidden = true;
      return;
    }

    elements.expenseSection.hidden = false;
    renderCardSettings();

    var members = Array.isArray(trip.members) ? trip.members : [];
    var expenses = Array.isArray(trip.expenses) ? trip.expenses : [];
    var baseCurrency = trip.baseCurrency || 'JPY';

    // 計算旅程總支出（換算成主要幣別）
    var totalBase = expenses.reduce(function (sum, expense) {
      var converted = app.calc.convertToBaseCurrency(
        expense.amount,
        expense.currency,
        baseCurrency,
        expense.exchangeRate
      );
      return sum + Math.round(converted);
    }, 0);
    elements.expenseTotalBadge.textContent =
      '總支出（' + baseCurrency + '）：' + app.data.formatMoney(totalBase, baseCurrency);

    if (members.length === 0) {
      elements.expenseNoMemberNotice.hidden = false;
      elements.expenseForm.hidden = true;
    } else {
      elements.expenseNoMemberNotice.hidden = true;
      elements.expenseForm.hidden = false;
      renderExpenseFormOptions(trip);
      updateExpenseLivePreview();
    }

    if (expenses.length === 0) {
      elements.expenseEmptyState.hidden = false;
      elements.expenseTableWrap.hidden = true;
      return;
    }

    elements.expenseEmptyState.hidden = true;
    elements.expenseTableWrap.hidden = false;

    var memberMap = {};
    members.forEach(function (member) {
      memberMap[member.id] = member.name;
    });

    elements.expenseTableBody.textContent = '';
    expenses.forEach(function (expense) {
      var tr = document.createElement('tr');
      var isForeign = expense.currency && expense.currency !== baseCurrency;
      var baseAmount = app.calc.convertToBaseCurrency(
        expense.amount,
        expense.currency,
        baseCurrency,
        expense.exchangeRate
      );

      // 日期
      var tdDate = document.createElement('td');
      tdDate.textContent = formatDisplayDate(expense.date).slice(5);

      // 項目（含刷卡回饋試算小字）
      var tdTitle = document.createElement('td');
      var titleText = document.createElement('span');
      titleText.textContent = expense.title;
      tdTitle.appendChild(titleText);

      if (expense.isCardPayment) {
        var cardTag = document.createElement('span');
        cardTag.className = 'tag-inline';
        cardTag.textContent = '刷卡';
        tdTitle.appendChild(cardTag);

        var feeRate = Number.isFinite(Number(expense.foreignFeeRate))
          ? Number(expense.foreignFeeRate)
          : state.cardSettings.foreignFeeRate;
        var cbRate = Number.isFinite(Number(expense.cashbackRate))
          ? Number(expense.cashbackRate)
          : state.cardSettings.cashbackRate;
        var reward = app.calc.calculateCardReward(expense.amount, feeRate, cbRate, expense.currency);

        var rewardSub = document.createElement('span');
        rewardSub.className = 'cell-subtext';
        rewardSub.textContent =
          '手續費 ' + app.data.formatMoney(reward.foreignFee, expense.currency) +
          '｜回饋 ' + app.data.formatMoney(reward.cashback, expense.currency) +
          '｜淨支出 ' + app.data.formatMoney(reward.netExpense, expense.currency);
        tdTitle.appendChild(rewardSub);
      }

      // 付款人
      var tdPayer = document.createElement('td');
      tdPayer.textContent = memberMap[expense.payerId] || '未指定';

      // 金額（非主要幣別附換算參考）
      var tdAmount = document.createElement('td');
      tdAmount.className = 'text-right';
      var amountMain = document.createElement('strong');
      amountMain.textContent = app.data.formatMoney(expense.amount, expense.currency);
      tdAmount.appendChild(amountMain);

      if (isForeign) {
        var convertedSub = document.createElement('span');
        convertedSub.className = 'cell-subtext';
        convertedSub.textContent =
          '≈ ' + app.data.formatMoney(Math.round(baseAmount), baseCurrency) +
          '（匯率 ' + expense.exchangeRate + '）';
        tdAmount.appendChild(convertedSub);
      }

      // 分攤對象與人均
      var tdParticipants = document.createElement('td');
      var participantIds = Array.isArray(expense.participantIds) ? expense.participantIds : [];
      var labelNames =
        members.length > 0 && participantIds.length === members.length
          ? '全部 ' + members.length + ' 人'
          : participantIds.map(function (id) { return memberMap[id] || '已移除成員'; }).join('、');
      tdParticipants.textContent = labelNames;

      if (participantIds.length > 0) {
        var splitInfo = app.calc.calculateExpenseSplit(baseAmount, participantIds, expense.payerId);
        var splitSub = document.createElement('span');
        splitSub.className = 'cell-subtext';
        splitSub.textContent =
          '人均 ' + app.data.formatMoney(splitInfo.baseShare, baseCurrency) +
          (splitInfo.remainder !== 0 ? '（差額由付款人吸收）' : '');
        tdParticipants.appendChild(splitSub);
      }

      // 操作按鈕
      var tdActions = document.createElement('td');
      tdActions.className = 'text-right';
      var actionGroup = document.createElement('div');
      actionGroup.className = 'table-actions';

      var editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'btn btn-secondary btn-sm';
      editBtn.textContent = '編輯';
      editBtn.setAttribute('data-action', 'edit-expense');
      editBtn.setAttribute('data-expense-id', expense.id);

      var deleteBtn = document.createElement('button');
      deleteBtn.type = 'button';
      deleteBtn.className = 'btn btn-danger-outline btn-sm';
      deleteBtn.textContent = '刪除';
      deleteBtn.setAttribute('data-action', 'delete-expense');
      deleteBtn.setAttribute('data-expense-id', expense.id);

      actionGroup.appendChild(editBtn);
      actionGroup.appendChild(deleteBtn);
      tdActions.appendChild(actionGroup);

      tr.appendChild(tdDate);
      tr.appendChild(tdTitle);
      tr.appendChild(tdPayer);
      tr.appendChild(tdAmount);
      tr.appendChild(tdParticipants);
      tr.appendChild(tdActions);
      elements.expenseTableBody.appendChild(tr);
    });
  }

  function formatSignedMoney(amount, currencyCode) {
    if (amount > 0) {
      return '+' + app.data.formatMoney(amount, currencyCode);
    }
    return app.data.formatMoney(amount, currencyCode);
  }

  function renderSettlement(trip) {
    if (!trip) {
      elements.settlementSection.hidden = true;
      return;
    }

    elements.settlementSection.hidden = false;
    var settlement = app.calc.calculateTripSettlement(trip);
    var currency = settlement.baseCurrency;

    elements.settlementBalanceBadge.textContent =
      '淨額總和：' + formatSignedMoney(settlement.netSum, currency) +
      (settlement.isBalanced ? '（已平衡）' : '（未平衡，請檢查資料）');
    elements.settlementBalanceBadge.className =
      'status-badge ' + (settlement.isBalanced ? 'is-ok' : 'is-warn');

    if (settlement.members.length === 0 || settlement.totalExpenses === 0) {
      elements.settlementEmptyState.hidden = false;
      elements.settlementContent.hidden = true;
      return;
    }

    elements.settlementEmptyState.hidden = true;
    elements.settlementContent.hidden = false;

    elements.settlementTotalExpense.textContent = app.data.formatMoney(settlement.totalExpenses, currency);
    elements.settlementCheckTotals.textContent =
      app.data.formatMoney(settlement.totalPaid, currency) +
      '／' +
      app.data.formatMoney(settlement.totalOwed, currency);
    elements.settlementTransferCount.textContent =
      settlement.transfers.length > 0 ? settlement.transfers.length + ' 筆' : '已結清';

    // 繪製成員結算明細表
    elements.settlementTableBody.textContent = '';
    settlement.members.forEach(function (member) {
      var tr = document.createElement('tr');

      var tdName = document.createElement('td');
      var nameStrong = document.createElement('strong');
      nameStrong.textContent = member.name;
      tdName.appendChild(nameStrong);

      var tdPaid = document.createElement('td');
      tdPaid.className = 'text-right';
      tdPaid.textContent = app.data.formatMoney(member.paid, currency);

      var tdOwed = document.createElement('td');
      tdOwed.className = 'text-right';
      tdOwed.textContent = app.data.formatMoney(member.owed, currency);

      var tdNet = document.createElement('td');
      tdNet.className = 'text-right';
      var netSpan = document.createElement('span');
      netSpan.className =
        'net-amount ' +
        (member.net > 0 ? 'is-positive' : (member.net < 0 ? 'is-negative' : 'is-zero'));
      netSpan.textContent = formatSignedMoney(member.net, currency);
      tdNet.appendChild(netSpan);

      var tdStatus = document.createElement('td');
      tdStatus.className = 'text-right';
      var pill = document.createElement('span');
      if (member.net > 0) {
        pill.className = 'status-pill is-receive';
        pill.textContent = '應收';
      } else if (member.net < 0) {
        pill.className = 'status-pill is-pay';
        pill.textContent = '應付';
      } else {
        pill.className = 'status-pill is-settled';
        pill.textContent = '已結清';
      }
      tdStatus.appendChild(pill);

      tr.appendChild(tdName);
      tr.appendChild(tdPaid);
      tr.appendChild(tdOwed);
      tr.appendChild(tdNet);
      tr.appendChild(tdStatus);
      elements.settlementTableBody.appendChild(tr);
    });

    // 繪製最簡轉帳建議
    elements.transferList.textContent = '';
    if (settlement.transfers.length === 0) {
      elements.settlementSettledText.hidden = false;
      elements.copySettlementBtn.disabled = false;
    } else {
      elements.settlementSettledText.hidden = true;
      elements.copySettlementBtn.disabled = false;
      settlement.transfers.forEach(function (tx, index) {
        var row = document.createElement('div');
        row.className = 'transfer-item';

        var route = document.createElement('div');
        route.className = 'transfer-route';

        var idxBadge = document.createElement('span');
        idxBadge.className = 'transfer-index';
        idxBadge.textContent = String(index + 1);

        var fromStrong = document.createElement('strong');
        fromStrong.textContent = tx.fromName;

        var arrow = document.createElement('span');
        arrow.className = 'transfer-arrow';
        arrow.textContent = '轉給 →';

        var toStrong = document.createElement('strong');
        toStrong.textContent = tx.toName;

        route.appendChild(idxBadge);
        route.appendChild(fromStrong);
        route.appendChild(arrow);
        route.appendChild(toStrong);

        var amountSpan = document.createElement('span');
        amountSpan.className = 'transfer-amount';
        amountSpan.textContent = app.data.formatMoney(tx.amount, currency);

        row.appendChild(route);
        row.appendChild(amountSpan);
        elements.transferList.appendChild(row);
      });
    }
  }

  function buildSettlementShareText(trip) {
    var settlement = app.calc.calculateTripSettlement(trip);
    var currency = settlement.baseCurrency;
    var lines = [];
    lines.push('【' + trip.name + '】分帳結算');
    lines.push('總支出：' + app.data.formatMoney(settlement.totalExpenses, currency) + '（主要幣別：' + currency + '）');
    lines.push('');
    lines.push('各成員淨額：');
    settlement.members.forEach(function (m) {
      var label = m.net > 0 ? '應收' : (m.net < 0 ? '應付' : '已結清');
      lines.push(
        '- ' + m.name + '：代墊 ' + app.data.formatMoney(m.paid, currency) +
        '／應付 ' + app.data.formatMoney(m.owed, currency) +
        '／淨額 ' + formatSignedMoney(m.net, currency) + '（' + label + '）'
      );
    });
    lines.push('');
    lines.push('最簡轉帳建議：');
    if (settlement.transfers.length === 0) {
      lines.push('所有成員已結清，無需轉帳。');
    } else {
      settlement.transfers.forEach(function (tx, i) {
        lines.push((i + 1) + '. ' + tx.fromName + ' → ' + tx.toName + '：' + app.data.formatMoney(tx.amount, currency));
      });
    }
    return lines.join('\n');
  }

  function handleCopySettlement() {
    var activeTrip = app.storage.getActiveTrip(state);
    if (!activeTrip) {
      return;
    }
    var text = buildSettlementShareText(activeTrip);

    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(text).then(function () {
        showFeedback('已複製結算文字，可直接貼上分享。', 'success');
      }).catch(function () {
        fallbackCopyText(text);
      });
    } else {
      fallbackCopyText(text);
    }
  }

  function fallbackCopyText(text) {
    var textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', 'readonly');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    try {
      document.execCommand('copy');
      showFeedback('已複製結算文字，可直接貼上分享。', 'success');
    } catch (err) {
      showFeedback('目前瀏覽器不支援自動複製，請手動選取結算內容。', 'error');
    }
    document.body.removeChild(textarea);
  }

  function renderAuthView() {
    var auth = state && state.auth ? state.auth : { isLoggedIn: false, user: null };
    var loggedIn = Boolean(auth.isLoggedIn && auth.user && auth.user.email);

    elements.headerUserBar.hidden = !loggedIn;
    elements.loginSection.hidden = loggedIn;
    elements.appWorkspace.hidden = !loggedIn;

    if (loggedIn) {
      var displayName = auth.user.name || auth.user.email.split('@')[0] || '旅伴';
      elements.headerUserName.textContent = displayName;
      elements.headerUserAvatar.textContent = '';
      if (auth.user.photoURL) {
        var avatarImg = document.createElement('img');
        avatarImg.src = auth.user.photoURL;
        avatarImg.alt = displayName;
        avatarImg.referrerPolicy = 'no-referrer';
        avatarImg.addEventListener('error', function () {
          elements.headerUserAvatar.textContent = displayName.charAt(0).toUpperCase();
        });
        elements.headerUserAvatar.appendChild(avatarImg);
      } else {
        elements.headerUserAvatar.textContent = displayName.charAt(0).toUpperCase();
      }
      elements.headerUserRole.textContent =
        auth.user.role === 'authorized' ? '授權帳號・已登入' : '旅程成員・已登入';
    }

    return loggedIn;
  }

  function renderAll() {
    var loggedIn = renderAuthView();
    if (!loggedIn) {
      return;
    }
    var activeTrip = app.storage.getActiveTrip(state);
    renderTripSelector(activeTrip);
    renderTripSummary(activeTrip);
    renderMembers(activeTrip);
    renderExpenses(activeTrip);
    renderSettlement(activeTrip);
  }

  /* ==================== 旅程表單操作 ==================== */

  function openTripForm(mode) {
    showInlineError(elements.tripFormError, '');

    if (mode === 'edit') {
      var activeTrip = app.storage.getActiveTrip(state);
      if (!activeTrip) {
        return;
      }
      editingTripId = activeTrip.id;
      elements.tripFormTitle.textContent = '編輯旅程';
      elements.tripNameInput.value = activeTrip.name;
      elements.tripStartInput.value = activeTrip.startDate || '';
      elements.tripEndInput.value = activeTrip.endDate || '';
      elements.tripCurrencySelect.value = activeTrip.baseCurrency || 'JPY';
    } else {
      editingTripId = null;
      elements.tripFormTitle.textContent = '新增旅程';
      elements.tripNameInput.value = '';
      var today = getTodayIso();
      elements.tripStartInput.value = today;
      elements.tripEndInput.value = today;
      elements.tripCurrencySelect.value = 'JPY';
    }

    elements.tripForm.hidden = false;
    elements.tripNameInput.focus();
  }

  function closeTripForm() {
    editingTripId = null;
    showInlineError(elements.tripFormError, '');
    elements.tripForm.hidden = true;
  }

  function handleTripFormSubmit(event) {
    event.preventDefault();

    var name = elements.tripNameInput.value.trim();
    var startDate = elements.tripStartInput.value;
    var endDate = elements.tripEndInput.value;
    var baseCurrency = elements.tripCurrencySelect.value;

    if (!name) {
      showInlineError(elements.tripFormError, '請輸入旅程名稱。');
      return;
    }
    if (!startDate || !endDate) {
      showInlineError(elements.tripFormError, '請選擇開始日期與結束日期。');
      return;
    }
    if (endDate < startDate) {
      showInlineError(elements.tripFormError, '結束日期不可早於開始日期。');
      return;
    }

    var next = cloneState(state);

    if (editingTripId) {
      var target = next.trips.find(function (trip) { return trip.id === editingTripId; });
      if (!target) {
        showInlineError(elements.tripFormError, '找不到要編輯的旅程，請重新選擇。');
        return;
      }
      target.name = name;
      target.startDate = startDate;
      target.endDate = endDate;
      target.baseCurrency = baseCurrency;
      target.exchangeRates = target.exchangeRates && typeof target.exchangeRates === 'object'
        ? target.exchangeRates
        : {};
      target.exchangeRates[baseCurrency] = 1;

      closeTripForm();
      persistState(next, '已更新旅程「' + name + '」。');
    } else {
      var newTrip = {
        id: app.data.generateId('trip'),
        name: name,
        startDate: startDate,
        endDate: endDate,
        baseCurrency: baseCurrency,
        exchangeRates: {},
        members: [],
        expenses: []
      };
      newTrip.exchangeRates[baseCurrency] = 1;

      next.trips.push(newTrip);
      next.activeTripId = newTrip.id;

      resetMemberForm();
      resetExpenseForm(true);
      closeTripForm();
      persistState(next, '已建立新旅程「' + name + '」。');
    }
  }

  function handleTripSwitch() {
    var selectedId = elements.tripSelect.value;
    if (!selectedId || selectedId === state.activeTripId) {
      return;
    }
    closeTripForm();
    resetMemberForm();
    resetExpenseForm(true);

    var next = cloneState(state);
    next.activeTripId = selectedId;
    var activeTrip = app.storage.getActiveTrip(next);
    persistState(next, activeTrip ? '已切換至旅程「' + activeTrip.name + '」。' : '');
  }

  function handleDeleteTrip() {
    var activeTrip = app.storage.getActiveTrip(state);
    if (!activeTrip) {
      return;
    }
    var confirmMessage =
      '確定要刪除旅程「' + activeTrip.name + '」嗎？\n此動作將一併移除該旅程的成員與支出紀錄，且無法復原。';
    if (!global.confirm(confirmMessage)) {
      return;
    }

    var next = cloneState(state);
    next.trips = next.trips.filter(function (trip) { return trip.id !== activeTrip.id; });
    next.activeTripId = next.trips.length > 0 ? next.trips[0].id : null;

    closeTripForm();
    resetMemberForm();
    resetExpenseForm(true);
    persistState(next, '已刪除旅程「' + activeTrip.name + '」。');
  }

  /* ==================== 成員表單操作 ==================== */

  function resetMemberForm() {
    editingMemberId = null;
    elements.memberFormTitle.textContent = '新增成員';
    elements.memberSubmitBtn.textContent = '新增成員';
    elements.cancelMemberEditBtn.hidden = true;
    elements.memberNameInput.value = '';
    elements.memberEmailInput.value = '';
    showInlineError(elements.memberFormError, '');
  }

  function startEditMember(memberId) {
    var activeTrip = app.storage.getActiveTrip(state);
    if (!activeTrip) {
      return;
    }
    var member = (activeTrip.members || []).find(function (m) { return m.id === memberId; });
    if (!member) {
      return;
    }

    editingMemberId = member.id;
    elements.memberFormTitle.textContent = '編輯成員';
    elements.memberSubmitBtn.textContent = '儲存變更';
    elements.cancelMemberEditBtn.hidden = false;
    elements.memberNameInput.value = member.name;
    elements.memberEmailInput.value = member.email || '';
    showInlineError(elements.memberFormError, '');
    elements.memberNameInput.focus();
  }

  function handleMemberFormSubmit(event) {
    event.preventDefault();

    var activeTrip = app.storage.getActiveTrip(state);
    if (!activeTrip) {
      showInlineError(elements.memberFormError, '請先建立或選擇一個旅程。');
      return;
    }

    var name = elements.memberNameInput.value.trim();
    var email = elements.memberEmailInput.value.trim();

    if (!name) {
      showInlineError(elements.memberFormError, '請輸入成員姓名。');
      return;
    }
    if (!isValidEmailFormat(email)) {
      showInlineError(elements.memberFormError, 'Email 格式不正確，請重新輸入或留白。');
      return;
    }

    var normalizedName = name.toLowerCase();
    var isDuplicate = (activeTrip.members || []).some(function (m) {
      return m.id !== editingMemberId && m.name.trim().toLowerCase() === normalizedName;
    });
    if (isDuplicate) {
      showInlineError(elements.memberFormError, '此旅程已存在相同姓名的成員，請改用其他名稱。');
      return;
    }

    var next = cloneState(state);
    var targetTrip = app.storage.getActiveTrip(next);
    if (!Array.isArray(targetTrip.members)) {
      targetTrip.members = [];
    }

    if (editingMemberId) {
      var targetMember = targetTrip.members.find(function (m) { return m.id === editingMemberId; });
      if (!targetMember) {
        showInlineError(elements.memberFormError, '找不到要編輯的成員，請重試。');
        return;
      }
      targetMember.name = name;
      targetMember.email = email;
      resetMemberForm();
      persistState(next, '已更新成員「' + name + '」。');
    } else {
      targetTrip.members.push({
        id: app.data.generateId('member'),
        name: name,
        email: email
      });
      resetMemberForm();
      persistState(next, '已新增成員「' + name + '」。');
    }
  }

  function handleMemberTableClick(event) {
    var button = event.target.closest('button[data-action]');
    if (!button) {
      return;
    }

    var action = button.getAttribute('data-action');
    var memberId = button.getAttribute('data-member-id');
    if (action === 'edit-member') {
      startEditMember(memberId);
      return;
    }
    if (action === 'delete-member') {
      handleDeleteMember(memberId);
    }
  }

  function handleDeleteMember(memberId) {
    var activeTrip = app.storage.getActiveTrip(state);
    if (!activeTrip) {
      return;
    }
    var member = (activeTrip.members || []).find(function (m) { return m.id === memberId; });
    if (!member) {
      return;
    }

    var linkedCount = countMemberExpenses(activeTrip, member.id);
    if (linkedCount > 0) {
      showFeedback(
        '無法刪除成員「' + member.name + '」：該成員目前已關聯 ' + linkedCount + ' 筆支出（付款人或分攤對象），請先調整相關支出後再刪除。',
        'error'
      );
      return;
    }

    if (!global.confirm('確定要刪除成員「' + member.name + '」嗎？')) {
      return;
    }

    var next = cloneState(state);
    var targetTrip = app.storage.getActiveTrip(next);
    targetTrip.members = (targetTrip.members || []).filter(function (m) { return m.id !== memberId; });

    if (editingMemberId === memberId) {
      resetMemberForm();
    }
    persistState(next, '已刪除成員「' + member.name + '」。');
  }

  /* ==================== 信用卡設定與支出表單操作 ==================== */

  function handleCardSettingsChange() {
    var feeVal = Number(elements.cardFeeRateInput.value);
    var cbVal = Number(elements.cardCashbackRateInput.value);
    var next = cloneState(state);

    next.cardSettings = {
      foreignFeeRate: Number.isFinite(feeVal) && feeVal >= 0 ? Math.min(feeVal, 20) : 0,
      cashbackRate: Number.isFinite(cbVal) && cbVal >= 0 ? Math.min(cbVal, 30) : 0
    };

    var result = app.storage.saveState(next);
    state = result.state;
    renderCardSettings();
    updateExpenseLivePreview();
    renderExpenses(app.storage.getActiveTrip(state));
  }

  function resetExpenseForm(clearOptions) {
    editingExpenseId = null;
    var activeTrip = app.storage.getActiveTrip(state);

    elements.expenseFormTitle.textContent = '記一筆支出';
    elements.expenseSubmitBtn.textContent = '新增支出';
    elements.cancelExpenseEditBtn.hidden = true;
    elements.expenseDateInput.value = activeTrip ? (activeTrip.startDate || getTodayIso()) : getTodayIso();
    elements.expenseTitleInput.value = '';
    elements.expenseAmountInput.value = '';
    elements.expenseCurrencySelect.value = activeTrip ? (activeTrip.baseCurrency || 'JPY') : 'JPY';
    elements.expenseRateInput.value = '';
    elements.expenseCardCheckbox.checked = false;

    if (clearOptions) {
      // 切換或重設旅程時清空選項，讓下次渲染預設全選新旅程的成員
      elements.expensePayerSelect.textContent = '';
      elements.expenseParticipantsList.textContent = '';
    } else {
      // 同一旅程新增／取消後，預設全選分攤對象
      var inputs = elements.expenseParticipantsList.querySelectorAll('input[type="checkbox"]');
      Array.prototype.forEach.call(inputs, function (input) {
        input.checked = true;
      });
      syncParticipantChipStyles();
    }

    showInlineError(elements.expenseFormError, '');
    updateExpenseLivePreview();
  }

  function prefillExchangeRate() {
    var activeTrip = app.storage.getActiveTrip(state);
    if (!activeTrip) {
      return;
    }
    var currency = elements.expenseCurrencySelect.value;
    if (currency === activeTrip.baseCurrency) {
      elements.expenseRateInput.value = '1';
      return;
    }
    var cached = activeTrip.exchangeRates && Number(activeTrip.exchangeRates[currency]);
    if (Number.isFinite(cached) && cached > 0) {
      elements.expenseRateInput.value = String(cached);
    } else if (!editingExpenseId) {
      elements.expenseRateInput.value = '';
    }
  }

  function startEditExpense(expenseId) {
    var activeTrip = app.storage.getActiveTrip(state);
    if (!activeTrip) {
      return;
    }
    var expense = (activeTrip.expenses || []).find(function (e) { return e.id === expenseId; });
    if (!expense) {
      return;
    }

    editingExpenseId = expense.id;
    elements.expenseFormTitle.textContent = '編輯支出';
    elements.expenseSubmitBtn.textContent = '儲存變更';
    elements.cancelExpenseEditBtn.hidden = false;

    elements.expenseDateInput.value = expense.date || '';
    elements.expenseTitleInput.value = expense.title || '';
    elements.expensePayerSelect.value = expense.payerId || '';
    elements.expenseAmountInput.value = String(expense.amount);
    elements.expenseCurrencySelect.value = expense.currency || activeTrip.baseCurrency;
    elements.expenseRateInput.value =
      expense.currency !== activeTrip.baseCurrency ? String(expense.exchangeRate || '') : '1';
    elements.expenseCardCheckbox.checked = Boolean(expense.isCardPayment);

    var participantIds = Array.isArray(expense.participantIds) ? expense.participantIds : [];
    var inputs = elements.expenseParticipantsList.querySelectorAll('input[type="checkbox"]');
    Array.prototype.forEach.call(inputs, function (input) {
      input.checked = participantIds.indexOf(input.value) !== -1;
    });
    syncParticipantChipStyles();
    showInlineError(elements.expenseFormError, '');
    updateExpenseLivePreview();
    elements.expenseTitleInput.focus();
  }

  function handleExpenseFormSubmit(event) {
    event.preventDefault();

    var activeTrip = app.storage.getActiveTrip(state);
    if (!activeTrip) {
      showInlineError(elements.expenseFormError, '請先建立或選擇一個旅程。');
      return;
    }
    if (!Array.isArray(activeTrip.members) || activeTrip.members.length === 0) {
      showInlineError(elements.expenseFormError, '請先新增至少 1 位成員後再記帳。');
      return;
    }

    var date = elements.expenseDateInput.value;
    var title = elements.expenseTitleInput.value.trim();
    var payerId = elements.expensePayerSelect.value;
    var amount = Number(elements.expenseAmountInput.value);
    var currency = elements.expenseCurrencySelect.value || activeTrip.baseCurrency;
    var isForeign = currency !== activeTrip.baseCurrency;
    var exchangeRate = isForeign ? Number(elements.expenseRateInput.value) : 1;
    var participantIds = getSelectedParticipantIds();
    var isCardPayment = elements.expenseCardCheckbox.checked;

    if (!date) {
      showInlineError(elements.expenseFormError, '請選擇支出日期。');
      return;
    }
    if (!title) {
      showInlineError(elements.expenseFormError, '請輸入支出項目名稱。');
      return;
    }
    if (!payerId) {
      showInlineError(elements.expenseFormError, '請選擇付款人。');
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      showInlineError(elements.expenseFormError, '請輸入大於 0 的正確金額。');
      return;
    }
    if (isForeign && (!Number.isFinite(exchangeRate) || exchangeRate <= 0)) {
      showInlineError(elements.expenseFormError, '支出幣別與旅程主要幣別不同，請輸入大於 0 的手動匯率。');
      return;
    }
    if (participantIds.length === 0) {
      showInlineError(elements.expenseFormError, '請至少勾選 1 位分攤對象。');
      return;
    }

    var cardRates = getActiveCardRates();
    var next = cloneState(state);
    var targetTrip = app.storage.getActiveTrip(next);
    if (!Array.isArray(targetTrip.expenses)) {
      targetTrip.expenses = [];
    }
    if (!targetTrip.exchangeRates || typeof targetTrip.exchangeRates !== 'object') {
      targetTrip.exchangeRates = {};
    }
    targetTrip.exchangeRates[targetTrip.baseCurrency] = 1;
    if (isForeign) {
      targetTrip.exchangeRates[currency] = exchangeRate;
    }

    var payload = {
      date: date,
      title: title,
      payerId: payerId,
      amount: app.calc.roundByCurrency(amount, currency),
      currency: currency,
      exchangeRate: isForeign ? exchangeRate : 1,
      participantIds: participantIds,
      isCardPayment: isCardPayment,
      foreignFeeRate: cardRates.foreignFeeRate,
      cashbackRate: cardRates.cashbackRate
    };

    if (editingExpenseId) {
      var idx = targetTrip.expenses.findIndex(function (e) { return e.id === editingExpenseId; });
      if (idx === -1) {
        showInlineError(elements.expenseFormError, '找不到要編輯的支出紀錄，請重試。');
        return;
      }
      payload.id = editingExpenseId;
      targetTrip.expenses[idx] = payload;
      resetExpenseForm();
      persistState(next, '已更新支出「' + title + '」。');
    } else {
      payload.id = app.data.generateId('expense');
      targetTrip.expenses.push(payload);
      resetExpenseForm();
      persistState(next, '已新增支出「' + title + '」。');
    }
  }

  function handleExpenseTableClick(event) {
    var button = event.target.closest('button[data-action]');
    if (!button) {
      return;
    }

    var action = button.getAttribute('data-action');
    var expenseId = button.getAttribute('data-expense-id');
    if (action === 'edit-expense') {
      startEditExpense(expenseId);
      return;
    }
    if (action === 'delete-expense') {
      handleDeleteExpense(expenseId);
    }
  }

  function handleDeleteExpense(expenseId) {
    var activeTrip = app.storage.getActiveTrip(state);
    if (!activeTrip) {
      return;
    }
    var expense = (activeTrip.expenses || []).find(function (e) { return e.id === expenseId; });
    if (!expense) {
      return;
    }
    if (!global.confirm('確定要刪除支出「' + expense.title + '」嗎？')) {
      return;
    }

    var next = cloneState(state);
    var targetTrip = app.storage.getActiveTrip(next);
    targetTrip.expenses = (targetTrip.expenses || []).filter(function (e) { return e.id !== expenseId; });

    if (editingExpenseId === expenseId) {
      resetExpenseForm();
    }
    persistState(next, '已刪除支出「' + expense.title + '」。');
  }

  function setAllParticipants(checked) {
    var inputs = elements.expenseParticipantsList.querySelectorAll('input[type="checkbox"]');
    Array.prototype.forEach.call(inputs, function (input) {
      input.checked = checked;
    });
    syncParticipantChipStyles();
    updateExpenseLivePreview();
  }

  /* ==================== 範例資料與清除 ==================== */

  function handleLoadSample() {
    closeTripForm();
    resetMemberForm();
    var result = app.storage.loadSampleTrip(state);
    state = result.state;
    resetExpenseForm(true);
    renderAll();

    if (result.ok) {
      showFeedback('已載入「日本東京跨年」範例資料（5 位成員、5 筆支出），並儲存至 LocalStorage。', 'success');
    } else {
      showFeedback(result.error, 'error');
    }
  }

  function handleClearData() {
    if (!global.confirm('確定要清除本機儲存的所有旅程、成員與支出資料嗎？此動作無法復原（登入狀態將保留）。')) {
      return;
    }
    closeTripForm();
    resetMemberForm();
    var currentAuth = state && state.auth ? cloneState(state.auth) : { isLoggedIn: false, user: null };
    var fresh = app.storage.clearState();
    fresh.auth = currentAuth;
    resetExpenseForm(true);
    persistState(fresh, '已清除本機儲存的旅程與支出資料。');
  }

  /* ==================== Firebase Google 登入與登出 ==================== */

  function setLoginButtonLoading(isLoading) {
    elements.googleLoginBtn.disabled = Boolean(isLoading);
    elements.googleLoginBtnText.textContent = isLoading ? '正在登入…' : '使用 Google 帳號登入';
  }

  function mapFirebaseAuthError(error) {
    var code = error && error.code ? error.code : '';
    switch (code) {
      case 'auth/popup-closed-by-user':
        return '已取消 Google 登入視窗。';
      case 'auth/cancelled-popup-request':
        return '';
      case 'auth/popup-blocked':
        return '瀏覽器封鎖了登入彈出視窗，請允許彈出視窗後再試一次。';
      case 'auth/unauthorized-domain':
        return '目前網域尚未加入 Firebase Authentication 授權網域，請於 localhost 或 GitHub Pages 網域開啟。';
      case 'auth/operation-not-allowed':
        return 'Firebase 專案尚未啟用 Google 登入方式，請至 Firebase Console 開啟。';
      case 'auth/network-request-failed':
        return '網路連線失敗，請確認網路狀態後再試一次。';
      default:
        return 'Google 登入失敗，請稍後再試。' + (code ? '（' + code + '）' : '');
    }
  }

  function applyFirebaseUser(fbUser, showWelcome) {
    if (!fbUser || !fbUser.email) {
      var outRes = app.storage.logoutUser(state);
      state = outRes.state;
      renderAll();
      return { ok: false };
    }

    var loginRes = app.storage.loginUser(
      state,
      fbUser.email,
      fbUser.displayName,
      fbUser.photoURL,
      fbUser.uid
    );

    if (!loginRes.ok) {
      var deniedMsg = loginRes.error || '此帳號無權限存取旅程資料。';
      if (app.firebase && typeof app.firebase.signOutGoogle === 'function') {
        app.firebase.signOutGoogle().catch(function () {});
      }
      var clearedRes = app.storage.logoutUser(state);
      state = clearedRes.state;
      renderAll();
      showInlineError(elements.loginFormError, deniedMsg);
      return { ok: false, error: deniedMsg };
    }

    state = loginRes.state;
    showInlineError(elements.loginFormError, '');
    renderAll();
    if (showWelcome) {
      showFeedback('歡迎回來，' + state.auth.user.name + '！已透過 Google 帳號登入。', 'success');
    }
    return { ok: true };
  }

  function bindFirebaseAuth() {
    if (firebaseBound || !app.firebase) {
      return;
    }
    firebaseBound = true;
    elements.loginStatusText.textContent = '請點擊下方按鈕以 Google 帳號登入';
    elements.loginStatusText.hidden = false;
    setLoginButtonLoading(false);

    app.firebase.onAuthChange(function (fbUser) {
      if (isHandlingPopupLogin) {
        return;
      }
      applyFirebaseUser(fbUser, false);
    });
  }

  function handleGoogleLogin() {
    showInlineError(elements.loginFormError, '');

    if (global.location && global.location.protocol === 'file:') {
      showInlineError(
        elements.loginFormError,
        'Firebase Google 登入無法直接於 file:// 本機檔案執行，請改用 http://localhost 伺服器或 GitHub Pages 網址開啟。'
      );
      return;
    }

    if (!app.firebase || typeof app.firebase.signInWithGoogle !== 'function') {
      showInlineError(elements.loginFormError, 'Firebase 登入服務尚未載入完成，請確認網路連線後再試。');
      return;
    }

    isHandlingPopupLogin = true;
    setLoginButtonLoading(true);

    app.firebase.signInWithGoogle()
      .then(function (fbUser) {
        applyFirebaseUser(fbUser, true);
      })
      .catch(function (error) {
        var msg = mapFirebaseAuthError(error);
        if (msg) {
          showInlineError(elements.loginFormError, msg);
        }
      })
      .finally(function () {
        isHandlingPopupLogin = false;
        setLoginButtonLoading(false);
      });
  }

  function handleLogout() {
    if (!global.confirm('確定要登出嗎？（本機已儲存的旅程資料不會被刪除）')) {
      return;
    }
    closeTripForm();
    resetMemberForm();
    resetExpenseForm(true);

    var finishLocalLogout = function () {
      var result = app.storage.logoutUser(state);
      state = result.state;
      showInlineError(elements.loginFormError, '');
      renderAll();
      showFeedback('已安全登出，本機旅程資料已保留。', 'success');
    };

    if (app.firebase && typeof app.firebase.signOutGoogle === 'function') {
      app.firebase.signOutGoogle()
        .then(finishLocalLogout)
        .catch(function () {
          finishLocalLogout();
        });
    } else {
      finishLocalLogout();
    }
  }

  /* ==================== 初始化 ==================== */

  function bindEvents() {
    // 登入與登出
    elements.googleLoginBtn.addEventListener('click', handleGoogleLogin);
    elements.logoutBtn.addEventListener('click', handleLogout);

    // 旅程
    elements.loadSampleBtn.addEventListener('click', handleLoadSample);
    elements.clearDataBtn.addEventListener('click', handleClearData);
    elements.tripSelect.addEventListener('change', handleTripSwitch);
    elements.newTripBtn.addEventListener('click', function () { openTripForm('create'); });
    elements.editTripBtn.addEventListener('click', function () { openTripForm('edit'); });
    elements.deleteTripBtn.addEventListener('click', handleDeleteTrip);
    elements.tripForm.addEventListener('submit', handleTripFormSubmit);
    elements.cancelTripFormBtn.addEventListener('click', closeTripForm);

    // 成員
    elements.memberForm.addEventListener('submit', handleMemberFormSubmit);
    elements.cancelMemberEditBtn.addEventListener('click', resetMemberForm);
    elements.memberTableBody.addEventListener('click', handleMemberTableClick);

    // 信用卡設定
    elements.cardFeeRateInput.addEventListener('input', handleCardSettingsChange);
    elements.cardCashbackRateInput.addEventListener('input', handleCardSettingsChange);

    // 支出記帳
    elements.expenseForm.addEventListener('submit', handleExpenseFormSubmit);
    elements.cancelExpenseEditBtn.addEventListener('click', function () { resetExpenseForm(false); });
    elements.expenseTableBody.addEventListener('click', handleExpenseTableClick);
    elements.selectAllParticipantsBtn.addEventListener('click', function () { setAllParticipants(true); });
    elements.clearParticipantsBtn.addEventListener('click', function () { setAllParticipants(false); });

    elements.expenseAmountInput.addEventListener('input', updateExpenseLivePreview);
    elements.expenseRateInput.addEventListener('input', updateExpenseLivePreview);
    elements.expensePayerSelect.addEventListener('change', updateExpenseLivePreview);
    elements.expenseCardCheckbox.addEventListener('change', updateExpenseLivePreview);
    elements.expenseCurrencySelect.addEventListener('change', function () {
      prefillExchangeRate();
      updateExpenseLivePreview();
    });
    elements.expenseParticipantsList.addEventListener('change', function () {
      syncParticipantChipStyles();
      updateExpenseLivePreview();
    });

    // 分帳結算
    elements.copySettlementBtn.addEventListener('click', handleCopySettlement);
  }

  function init() {
    cacheElements();
    renderStorageBadge();
    populateCurrencySelects();
    state = app.storage.loadState();
    renderAll();
    bindEvents();

    if (global.location && global.location.protocol === 'file:') {
      elements.loginStatusText.textContent = '請於 localhost 伺服器或 GitHub Pages 開啟以使用 Google 登入';
    } else if (app.firebase && app.firebase.isReady) {
      bindFirebaseAuth();
    } else {
      global.addEventListener('travelsplit:firebase-ready', bindFirebaseAuth, { once: true });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
