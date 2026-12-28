/* 旅遊分帳系統：第 1 步啟動程式（範例資料載入與儲存層驗證畫面） */
(function (global) {
  'use strict';

  var app = global.TravelSplit;
  var state = null;
  var elements = {};

  function cacheElements() {
    elements.storageBadge = document.getElementById('storageBadge');
    elements.loadSampleBtn = document.getElementById('loadSampleBtn');
    elements.clearDataBtn = document.getElementById('clearDataBtn');
    elements.feedbackBanner = document.getElementById('feedbackBanner');
    elements.emptyState = document.getElementById('emptyState');
    elements.tripPreview = document.getElementById('tripPreview');
    elements.previewTripName = document.getElementById('previewTripName');
    elements.previewTripDate = document.getElementById('previewTripDate');
    elements.previewTripCurrency = document.getElementById('previewTripCurrency');
    elements.previewTripCounts = document.getElementById('previewTripCounts');
    elements.previewMembers = document.getElementById('previewMembers');
    elements.previewExpensesBody = document.getElementById('previewExpensesBody');
    elements.lastUpdatedText = document.getElementById('lastUpdatedText');
  }

  function showFeedback(message, type) {
    elements.feedbackBanner.textContent = message;
    elements.feedbackBanner.className = 'feedback-banner is-' + (type || 'success');
    elements.feedbackBanner.hidden = false;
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

  function formatDisplayDate(isoDate) {
    if (typeof isoDate !== 'string') {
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

  function renderTripPreview() {
    var trip = app.storage.getActiveTrip(state);

    if (!trip) {
      elements.emptyState.hidden = false;
      elements.tripPreview.hidden = true;
      return;
    }

    elements.emptyState.hidden = true;
    elements.tripPreview.hidden = false;

    var currencyMeta = app.data.getCurrencyMeta(trip.baseCurrency);
    var members = Array.isArray(trip.members) ? trip.members : [];
    var expenses = Array.isArray(trip.expenses) ? trip.expenses : [];
    var memberMap = {};
    members.forEach(function (member) {
      memberMap[member.id] = member.name;
    });

    elements.previewTripName.textContent = trip.name;
    elements.previewTripDate.textContent =
      formatDisplayDate(trip.startDate) + ' 至 ' + formatDisplayDate(trip.endDate);
    elements.previewTripCurrency.textContent = currencyMeta.name + '（' + currencyMeta.code + '）';
    elements.previewTripCounts.textContent = members.length + ' 人／' + expenses.length + ' 筆';

    // 繪製成員標籤
    elements.previewMembers.textContent = '';
    members.forEach(function (member) {
      var chip = document.createElement('span');
      chip.className = 'chip';
      chip.textContent = member.name;
      elements.previewMembers.appendChild(chip);
    });

    // 繪製支出明細表格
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
          .map(function (id) { return memberMap[id] || id; })
          .join('、');
      }

      tr.appendChild(tdDate);
      tr.appendChild(tdTitle);
      tr.appendChild(tdPayer);
      tr.appendChild(tdAmount);
      tr.appendChild(tdParticipants);
      elements.previewExpensesBody.appendChild(tr);
    });

    elements.lastUpdatedText.textContent = formatTimestamp(state.updatedAt);
  }

  function handleLoadSample() {
    var result = app.storage.loadSampleTrip(state);
    state = result.state;
    renderTripPreview();

    if (result.ok) {
      showFeedback('已載入「京阪五日賞楓行」範例資料（4 位成員、5 筆支出），並儲存至 LocalStorage。', 'success');
    } else {
      showFeedback(result.error, 'error');
    }
  }

  function handleClearData() {
    state = app.storage.clearState();
    renderTripPreview();
    showFeedback('已清除本機儲存的所有資料。', 'success');
  }

  function init() {
    cacheElements();
    renderStorageBadge();
    state = app.storage.loadState();
    renderTripPreview();

    elements.loadSampleBtn.addEventListener('click', handleLoadSample);
    elements.clearDataBtn.addEventListener('click', handleClearData);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
