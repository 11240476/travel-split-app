/* 旅遊分帳系統：第 2 步（旅程建立／切換與成員 CRUD 管理） */
(function (global) {
  'use strict';

  var app = global.TravelSplit;
  var state = null;
  var editingTripId = null;
  var editingMemberId = null;
  var elements = {};

  function cacheElements() {
    elements.storageBadge = document.getElementById('storageBadge');
    elements.feedbackBanner = document.getElementById('feedbackBanner');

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

    // 支出唯讀預覽
    elements.expensePreviewSection = document.getElementById('expensePreviewSection');
    elements.expenseEmptyState = document.getElementById('expenseEmptyState');
    elements.expenseTableWrap = document.getElementById('expenseTableWrap');
    elements.previewExpensesBody = document.getElementById('previewExpensesBody');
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

  function populateCurrencySelect() {
    elements.tripCurrencySelect.textContent = '';
    app.data.getCurrencyList().forEach(function (meta) {
      var option = document.createElement('option');
      option.value = meta.code;
      option.textContent = meta.name + '（' + meta.code + '）';
      elements.tripCurrencySelect.appendChild(option);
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

  function isValidEmailFormat(email) {
    if (!email) {
      return true;
    }
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  /**
   * 計算特定成員在目前旅程中關聯到的支出筆數（付款人或分攤對象）
   */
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

  function renderExpensePreview(trip) {
    if (!trip) {
      elements.expensePreviewSection.hidden = true;
      return;
    }

    elements.expensePreviewSection.hidden = false;
    var members = Array.isArray(trip.members) ? trip.members : [];
    var expenses = Array.isArray(trip.expenses) ? trip.expenses : [];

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

    elements.previewExpensesBody.textContent = '';
    expenses.forEach(function (expense) {
      var tr = document.createElement('tr');

      var tdDate = document.createElement('td');
      tdDate.textContent = formatDisplayDate(expense.date).slice(5);

      var tdTitle = document.createElement('td');
      tdTitle.textContent = expense.title;

      var tdPayer = document.createElement('td');
      tdPayer.textContent = memberMap[expense.payerId] || '未指定';

      var tdAmount = document.createElement('td');
      tdAmount.className = 'text-right';
      tdAmount.textContent = app.data.formatMoney(expense.amount, expense.currency);

      var tdParticipants = document.createElement('td');
      var participantIds = Array.isArray(expense.participantIds) ? expense.participantIds : [];
      if (members.length > 0 && participantIds.length === members.length) {
        tdParticipants.textContent = '全部 ' + members.length + ' 人';
      } else {
        tdParticipants.textContent = participantIds
          .map(function (id) { return memberMap[id] || '已移除成員'; })
          .join('、');
      }

      tr.appendChild(tdDate);
      tr.appendChild(tdTitle);
      tr.appendChild(tdPayer);
      tr.appendChild(tdAmount);
      tr.appendChild(tdParticipants);
      elements.previewExpensesBody.appendChild(tr);
    });
  }

  function renderAll() {
    var activeTrip = app.storage.getActiveTrip(state);
    renderTripSelector(activeTrip);
    renderTripSummary(activeTrip);
    renderMembers(activeTrip);
    renderExpensePreview(activeTrip);
  }

  /* ==================== 旅程表單操作 ==================== */

  function getTodayIso() {
    var now = new Date();
    var year = now.getFullYear();
    var month = String(now.getMonth() + 1).padStart(2, '0');
    var day = String(now.getDate()).padStart(2, '0');
    return year + '-' + month + '-' + day;
  }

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

    var next = JSON.parse(JSON.stringify(state));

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

    var next = JSON.parse(JSON.stringify(state));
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

    var next = JSON.parse(JSON.stringify(state));
    next.trips = next.trips.filter(function (trip) { return trip.id !== activeTrip.id; });
    next.activeTripId = next.trips.length > 0 ? next.trips[0].id : null;

    closeTripForm();
    resetMemberForm();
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

    var next = JSON.parse(JSON.stringify(state));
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

    var next = JSON.parse(JSON.stringify(state));
    var targetTrip = app.storage.getActiveTrip(next);
    targetTrip.members = (targetTrip.members || []).filter(function (m) { return m.id !== memberId; });

    if (editingMemberId === memberId) {
      resetMemberForm();
    }
    persistState(next, '已刪除成員「' + member.name + '」。');
  }

  /* ==================== 範例資料與清除 ==================== */

  function handleLoadSample() {
    closeTripForm();
    resetMemberForm();
    var result = app.storage.loadSampleTrip(state);
    state = result.state;
    renderAll();

    if (result.ok) {
      showFeedback('已載入「京阪五日賞楓行」範例資料（4 位成員、5 筆支出），並儲存至 LocalStorage。', 'success');
    } else {
      showFeedback(result.error, 'error');
    }
  }

  function handleClearData() {
    if (!global.confirm('確定要清除本機儲存的所有旅程、成員與支出資料嗎？此動作無法復原。')) {
      return;
    }
    closeTripForm();
    resetMemberForm();
    state = app.storage.clearState();
    renderAll();
    showFeedback('已清除本機儲存的所有資料。', 'success');
  }

  /* ==================== 初始化 ==================== */

  function bindEvents() {
    elements.loadSampleBtn.addEventListener('click', handleLoadSample);
    elements.clearDataBtn.addEventListener('click', handleClearData);
    elements.tripSelect.addEventListener('change', handleTripSwitch);
    elements.newTripBtn.addEventListener('click', function () { openTripForm('create'); });
    elements.editTripBtn.addEventListener('click', function () { openTripForm('edit'); });
    elements.deleteTripBtn.addEventListener('click', handleDeleteTrip);
    elements.tripForm.addEventListener('submit', handleTripFormSubmit);
    elements.cancelTripFormBtn.addEventListener('click', closeTripForm);

    elements.memberForm.addEventListener('submit', handleMemberFormSubmit);
    elements.cancelMemberEditBtn.addEventListener('click', resetMemberForm);
    elements.memberTableBody.addEventListener('click', handleMemberTableClick);
  }

  function init() {
    cacheElements();
    renderStorageBadge();
    populateCurrencySelect();
    state = app.storage.loadState();
    renderAll();
    bindEvents();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
