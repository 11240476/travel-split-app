/* 旅遊分帳系統：純計算邏輯（多幣別換算、分攤計算、信用卡海外回饋試算） */
(function (global) {
  'use strict';

  var app = (global.TravelSplit = global.TravelSplit || {});

  /**
   * 依幣別小數位數進行四捨五入
   */
  function roundByCurrency(value, currencyCode) {
    var meta = app.data.getCurrencyMeta(currencyCode);
    var factor = Math.pow(10, meta.decimals);
    var num = Number(value);
    if (!Number.isFinite(num)) {
      return 0;
    }
    return Math.round((num + Number.EPSILON) * factor) / factor;
  }

  /**
   * 將單筆金額換算為旅程主要幣別
   * 規則：同幣別直接回傳原金額；不同幣別乘上手動匯率（1 支出幣別 = exchangeRate 主要幣別）
   */
  function convertToBaseCurrency(amount, currency, baseCurrency, exchangeRate) {
    var amt = Number(amount);
    if (!Number.isFinite(amt) || amt < 0) {
      return 0;
    }
    if (!currency || !baseCurrency || currency === baseCurrency) {
      return amt;
    }
    var rate = Number(exchangeRate);
    if (!Number.isFinite(rate) || rate <= 0) {
      return 0;
    }
    return amt * rate;
  }

  /**
   * 計算單筆支出的人均分攤明細（整數四捨五入，差額由付款人吸收）
   * 若付款人不在分攤對象內，差額由第一位分攤對象吸收，確保總和精確等於 totalInt。
   */
  function calculateExpenseSplit(totalAmount, participantIds, payerId) {
    var ids = Array.isArray(participantIds) ? participantIds.slice() : [];
    var count = ids.length;
    var numericTotal = Number(totalAmount);

    if (count === 0 || !Number.isFinite(numericTotal) || numericTotal < 0) {
      return {
        totalRounded: 0,
        count: 0,
        averageExact: 0,
        baseShare: 0,
        remainder: 0,
        absorberId: null,
        shares: {}
      };
    }

    var totalInt = Math.round(numericTotal);
    var absorberIndex = ids.indexOf(payerId);
    if (absorberIndex === -1) {
      absorberIndex = 0;
    }
    var absorberId = ids[absorberIndex];

    var baseShare = Math.round(totalInt / count);
    var remainder = totalInt - baseShare * count;
    var shares = {};

    if (baseShare + remainder >= 0) {
      ids.forEach(function (id) {
        shares[id] = baseShare;
      });
      shares[absorberId] += remainder;
    } else {
      // 極端情況（例如金額極小但人數很多）：改以無條件捨去再依序補 +1
      var floorBase = Math.floor(totalInt / count);
      var left = totalInt - floorBase * count;
      ids.forEach(function (id) {
        shares[id] = floorBase;
      });
      for (var i = 0; i < left; i++) {
        var idx = (absorberIndex + i) % count;
        shares[ids[idx]] += 1;
      }
      baseShare = floorBase;
      remainder = left;
    }

    return {
      totalRounded: totalInt,
      count: count,
      averageExact: numericTotal / count,
      baseShare: baseShare,
      remainder: remainder,
      absorberId: absorberId,
      shares: shares
    };
  }

  /**
   * 試算刷卡海外手續費、預期現金回饋與實際淨支出（僅作參考試算，不影響分帳結算）
   */
  function calculateCardReward(amount, foreignFeeRate, cashbackRate, currencyCode) {
    var rawAmount = Number(amount);
    if (!Number.isFinite(rawAmount) || rawAmount <= 0) {
      return {
        originalAmount: 0,
        foreignFeeRate: 0,
        cashbackRate: 0,
        foreignFee: 0,
        cashback: 0,
        netExpense: 0
      };
    }

    var feeRate = Number(foreignFeeRate);
    var cbRate = Number(cashbackRate);
    if (!Number.isFinite(feeRate) || feeRate < 0) {
      feeRate = 0;
    }
    if (!Number.isFinite(cbRate) || cbRate < 0) {
      cbRate = 0;
    }

    var originalRounded = roundByCurrency(rawAmount, currencyCode);
    var feeRounded = roundByCurrency(rawAmount * (feeRate / 100), currencyCode);
    var cashbackRounded = roundByCurrency(rawAmount * (cbRate / 100), currencyCode);
    var netRounded = roundByCurrency(originalRounded + feeRounded - cashbackRounded, currencyCode);

    return {
      originalAmount: originalRounded,
      foreignFeeRate: feeRate,
      cashbackRate: cbRate,
      foreignFee: feeRounded,
      cashback: cashbackRounded,
      netExpense: netRounded
    };
  }

  /**
   * 產出最簡轉帳建議（貪婪演算法：最大應付配對最大應收）
   * 回傳 [{ fromId, fromName, toId, toName, amount }]
   */
  function calculateMinimalTransfers(memberSummaries) {
    var list = Array.isArray(memberSummaries) ? memberSummaries : [];
    var creditors = [];
    var debtors = [];

    list.forEach(function (item) {
      if (item.net > 0) {
        creditors.push({ id: item.memberId, name: item.name, amount: item.net });
      } else if (item.net < 0) {
        debtors.push({ id: item.memberId, name: item.name, amount: Math.abs(item.net) });
      }
    });

    creditors.sort(function (a, b) {
      return b.amount - a.amount;
    });
    debtors.sort(function (a, b) {
      return b.amount - a.amount;
    });

    var transfers = [];
    var ci = 0;
    var di = 0;

    while (di < debtors.length && ci < creditors.length) {
      var debtor = debtors[di];
      var creditor = creditors[ci];
      var payAmount = Math.min(debtor.amount, creditor.amount);

      if (payAmount > 0) {
        transfers.push({
          fromId: debtor.id,
          fromName: debtor.name,
          toId: creditor.id,
          toName: creditor.name,
          amount: payAmount
        });
      }

      debtor.amount -= payAmount;
      creditor.amount -= payAmount;

      if (debtor.amount === 0) {
        di += 1;
      }
      if (creditor.amount === 0) {
        ci += 1;
      }
    }

    return transfers;
  }

  /**
   * 彙整整趟旅程的分帳結算結果（統一換算為旅程主要幣別的整數，不含刷卡手續費與現金回饋）
   */
  function calculateTripSettlement(trip) {
    var baseCurrency = (trip && trip.baseCurrency) || 'JPY';
    var members = trip && Array.isArray(trip.members) ? trip.members : [];
    var expenses = trip && Array.isArray(trip.expenses) ? trip.expenses : [];

    var summaryMap = {};
    var memberSummaries = members.map(function (member) {
      var record = {
        memberId: member.id,
        name: member.name,
        paid: 0,
        owed: 0,
        net: 0
      };
      summaryMap[member.id] = record;
      return record;
    });

    var totalExpenses = 0;

    expenses.forEach(function (expense) {
      var rawBase = convertToBaseCurrency(
        expense.amount,
        expense.currency,
        baseCurrency,
        expense.exchangeRate
      );
      var baseAmountInt = Math.round(rawBase);
      if (!Number.isFinite(baseAmountInt) || baseAmountInt <= 0) {
        return;
      }

      var validParticipantIds = (Array.isArray(expense.participantIds) ? expense.participantIds : [])
        .filter(function (id) { return Boolean(summaryMap[id]); });

      // 若找不到有效付款人或分攤對象，略過該筆避免破壞平衡
      if (!summaryMap[expense.payerId] || validParticipantIds.length === 0) {
        return;
      }

      totalExpenses += baseAmountInt;
      summaryMap[expense.payerId].paid += baseAmountInt;

      var split = calculateExpenseSplit(baseAmountInt, validParticipantIds, expense.payerId);
      validParticipantIds.forEach(function (id) {
        summaryMap[id].owed += split.shares[id] || 0;
      });
    });

    var totalPaid = 0;
    var totalOwed = 0;
    var netSum = 0;

    memberSummaries.forEach(function (item) {
      item.net = item.paid - item.owed;
      totalPaid += item.paid;
      totalOwed += item.owed;
      netSum += item.net;
    });

    var transfers = calculateMinimalTransfers(memberSummaries);

    return {
      baseCurrency: baseCurrency,
      totalExpenses: totalExpenses,
      totalPaid: totalPaid,
      totalOwed: totalOwed,
      netSum: netSum,
      isBalanced: netSum === 0,
      members: memberSummaries,
      transfers: transfers
    };
  }

  app.calc = {
    roundByCurrency: roundByCurrency,
    convertToBaseCurrency: convertToBaseCurrency,
    calculateExpenseSplit: calculateExpenseSplit,
    calculateCardReward: calculateCardReward,
    calculateMinimalTransfers: calculateMinimalTransfers,
    calculateTripSettlement: calculateTripSettlement
  };
})(window);
