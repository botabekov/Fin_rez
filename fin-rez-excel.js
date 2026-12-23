(function () {
  'use strict';

  const borderEdge = { style: 'thin', color: { argb: 'FFABB5BF' } };
  const border = { top: borderEdge, bottom: borderEdge, left: borderEdge, right: borderEdge };
  const headerFill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD8EBF1' } };
  const summaryAmountFormat = '#,##0.00;[Red]-#,##0.00;0.00';
  const currencyRanks = new Map(['KZT', 'USD', 'EUR', 'HKD'].map((currency, index) => [currency, index]));

  function hasValue(value) {
    return value != null && String(value).trim() !== '';
  }

  function tableColumns(header, rows, omitEmptyColumn = -1) {
    const lastColumn = rows.reduce((width, row) => Math.max(width, row.length), header.length);
    const columns = [];
    for (let index = 0; index < lastColumn; index++) {
      const label = String(header[index] ?? '').replace(/_x000d_/gi, '');
      if ((!hasValue(label) || index === omitEmptyColumn) && !rows.some(row => hasValue(row[index]))) continue;
      const normalized = label.trim().toLowerCase();
      const description = /^(наименование|инструмент|направление|перевод|адрес|тип)/.test(normalized);
      const numeric = /^(количество|кол-во|сумма|объем|объём|коэффициент|комиссии|себестоимость|прибыль|остаток|балансовая стоимость|средняя цена|цена)/.test(normalized);
      let width = 12;
      if (normalized.startsWith('наименование')) width = 32;
      else if (description) width = 19;
      else if (normalized.startsWith('isin')) width = 17;
      else if (normalized === '№') width = 5;
      else if (numeric) width = 15;

      if (!description) {
        for (const row of rows) width = Math.max(width, String(row[index] ?? '').length + 3);
      }
      columns.push({ index, label, description, numeric, width });
    }
    return columns;
  }

  function wrappedLines(text, width) {
    const limit = Math.max(3, Math.floor(width * 0.95) - 1);
    let lines = 0;
    for (const paragraph of text.split(/\r?\n/)) {
      let used = 0;
      lines++;
      for (const word of paragraph.split(/\s+/).filter(Boolean)) {
        if (used && used + word.length + 1 > limit) {
          lines++;
          used = 0;
        }
        if (word.length > limit) lines += Math.ceil(word.length / limit) - 1;
        used = (used ? used + 1 : 0) + ((word.length - 1) % limit) + 1;
      }
    }
    return lines;
  }

  function writeTableRow(sheet, rowNumber, columns, source, heading = false) {
    const row = sheet.getRow(rowNumber);
    let lineCount = 1;
    columns.forEach((column, index) => {
      const cell = row.getCell(index + 1);
      const value = heading ? column.label : source[column.index];
      if (hasValue(value)) cell.value = value;
      const wrapText = heading || column.description;
      cell.font = { name: 'Calibri', size: 10, bold: heading, color: { argb: 'FF152434' } };
      cell.alignment = {
        vertical: 'middle',
        horizontal: heading ? 'center' : column.numeric ? 'right' : column.description ? 'left' : 'center',
        wrapText
      };
      cell.border = border;
      if (heading) cell.fill = headerFill;
      if (typeof value === 'number' && Number.isFinite(value) && column.numeric) {
        cell.numFmt = Number.isInteger(value) ? '0' : '0.###############';
      }
      if (wrapText) lineCount = Math.max(lineCount, wrappedLines(String(value ?? ''), column.width));
    });
    row.height = Math.min(409, Math.max(heading ? 30 : 16, 14 * lineCount + 4));
  }

  function writeNote(sheet, rowNumber, endColumn, text) {
    if (endColumn > 1) sheet.mergeCells(rowNumber, 1, rowNumber, endColumn);
    const cell = sheet.getCell(rowNumber, 1);
    cell.value = text;
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF152434' } };
    sheet.getRow(rowNumber).height = 19;
  }

  function styleProfit(cell, value) {
    cell.numFmt = summaryAmountFormat;
    cell.font = { ...cell.font, bold: true };
    if (value === 0) return;
    const loss = value < 0;
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: loss ? 'FFFDE9DA' : 'FFE7F0D9' } };
    cell.font = { ...cell.font, color: { argb: loss ? 'FF922626' : 'FF205B34' } };
  }

  function writeProfitTotals(sheet, startRow, profitColumn, rows, movementColumns) {
    if (profitColumn < 2) return startRow;
    const totals = new Map();
    for (const row of rows) {
      const currency = String(row[movementColumns.currency] ?? '').trim().toUpperCase();
      const amount = row[movementColumns.profit];
      if (!currency || !hasValue(amount)) continue;
      const amountValue = Number(String(amount).replace(/\s/g, '').replace(',', '.'));
      if (Number.isFinite(amountValue)) totals.set(currency, FinFIFO.sumQty(totals.get(currency)||0,amountValue));
    }
    let rowNumber = startRow;
    for (const [currency, total] of totals) {
      if (profitColumn > 2) sheet.mergeCells(rowNumber, 1, rowNumber, profitColumn - 1);
      const label = sheet.getCell(rowNumber, 1);
      label.value = 'Итого · ' + currency;
      label.alignment = { horizontal: 'right', vertical: 'middle' };
      const amount = sheet.getCell(rowNumber, profitColumn);
      amount.value = total;
      amount.numFmt = '#,##0.00';
      amount.alignment = { horizontal: 'right', vertical: 'middle' };
      amount.font = label.font = { name: 'Calibri', size: 10, bold: true };
      styleProfit(amount, total);
      sheet.getRow(rowNumber++).height = 17;
    }
    return rowNumber;
  }

  function writeMovement(book, rows, options) {
    const [header, ...body] = rows;
    const ids = options.movementColumns;
    const columns = tableColumns(header, body, ids.profitKzt);
    const sheet = book.addWorksheet('Движение', { views: [{ zoomScale: 75 }] });
    sheet.columns = columns.map(({ width }) => ({ width }));
    writeNote(sheet, 1, columns.length, 'Фин рез: ' + options.periodLabel);
    if (options.asOf) writeNote(sheet, 2, columns.length, 'По состоянию на: ' + options.asOf);
    const groups = new Map();
    for (const row of body) {
      const isin = String(row[ids.isin] ?? '').trim().toUpperCase();
      const name = row[ids.name];
      const key = isin||name;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(row);
    }
    const currencyColumn = columns.findIndex(column => column.index === ids.currency) + 1;
    const profitColumn = columns.findIndex(column => column.index === ids.profit) + 1;
    const direction = summaryColumn(header, 'направление операции', 'операция');
    const scope = options.summaryScope ?? {};
    function inPeriod(row) {
      if (!scope.from && !scope.to) return true;
      const date = summaryDate(row[ids.date]);
      return !!date && (!scope.from || date >= scope.from) && (!scope.to || date <= scope.to);
    }

    function isExit(row) {
      const action = String(row[direction] ?? '').toLowerCase().replace(/\s+/g, ' ').trim();
      return action === 'продажа' || action === 'погашение'
        || action.includes('перечисление инструментов при продаже')
        || action.includes('списание инструментов при погашении');
    }

    const closed = [];
    const other = [];
    for (const group of groups.values()) {
      if (group.some(row => inPeriod(row) && isExit(row))) closed.push(group);
      else other.push(group);
    }
    const moneyFields = new Set([ids.profit, summaryColumn(header, 'сумма при продаже'),
      summaryColumn(header, 'себестоимость'), summaryColumn(header, 'балансовая стоимость остатка')]);
    const moneyColumns = columns.map((column, i) => ({ field: column.index, number: i + 1 }))
      .filter(column => moneyFields.has(column.field));
    const amounts = [];
    let nextRow = 4;
    for (const [title, section] of [['Продажи и погашения', closed], ['Другие движения', other]]) {
      if (!section.length) continue;
      if (closed.length) {
        writeNote(sheet, nextRow, columns.length, title);
        nextRow += 2;
      }
      for (const group of section) {
        writeTableRow(sheet, nextRow++, columns, null, true);
        for (const row of group) {
          writeTableRow(sheet, nextRow, columns, row);
          if (row.currencyNote && currencyColumn) {
            sheet.getCell(nextRow, currencyColumn).note = row.currencyNote;
          }
          for (const { field, number } of moneyColumns) {
            const value = summaryNumber(row[field]);
            if (!Number.isFinite(value)) continue;
            const cell = sheet.getCell(nextRow, number);
            cell.value = value;
            cell.numFmt = summaryAmountFormat;
            if (field === ids.profit) styleProfit(cell, value);
          }
          if (profitColumn && hasValue(row[ids.profit])) {
            amounts.push({ row, address: sheet.getCell(nextRow, profitColumn).address });
          }
          nextRow++;
        }
        nextRow = writeProfitTotals(sheet, nextRow, profitColumn, group.filter(inPeriod), ids) + 1;
      }
    }
    return amounts;
  }

  function writeTable(book, name, rows, asOf) {
    const [header, ...body] = rows;
    const columns = tableColumns(header, body);
    const sheet = book.addWorksheet(name);
    sheet.columns = columns.map(({ width }) => ({ width }));
    const headerRow = asOf ? 2 : 1;
    if (asOf) writeNote(sheet, 1, columns.length, 'По состоянию на: ' + asOf);
    writeTableRow(sheet, headerRow, columns, null, true);
    body.forEach((row, index) => writeTableRow(sheet, headerRow + 1 + index, columns, row));
    return { sheet, columns, headerRow };
  }

  function summaryDate(value) {
    const parts = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(String(value ?? '').trim());
    if (!parts) return '';
    const [, day, month, year] = parts;
    const iso = year + '-' + month.padStart(2, '0') + '-' + day.padStart(2, '0');
    const date = new Date(iso + 'T00:00:00Z');
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === iso ? iso : '';
  }

  function currencyOrder(left, right) {
    return (currencyRanks.get(left) ?? currencyRanks.size) - (currencyRanks.get(right) ?? currencyRanks.size)
      || left.localeCompare(right);
  }

  function summaryColumn(header, ...labels) {
    return header.findIndex(value => labels.includes(String(value ?? '').replace(/\s+/g, ' ').trim().toLowerCase().replace(/ё/g, 'е')));
  }

  function summaryNumber(amount) {
    const text = String(amount ?? '').replace(/\s/g, '');
    return typeof amount === 'number' ? amount
      : /^[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(text) ? Number(text.replace(',', '.')) : NaN;
  }

  function numericReference(reference) {
    return 'IF(ISNUMBER(' + reference + '),' + reference + ',_xlfn.NUMBERVALUE(SUBSTITUTE(SUBSTITUTE(SUBSTITUTE('
      + reference + ',".",","),"\u00a0",""),"\u202f",""),","," "))';
  }

  function collectSummary(options, movementAmounts, dividendTable, repoTable) {
    const profit = new Map();
    const dividends = new Map();
    const repo = new Map();
    const skipped = { date: 0, currency: 0, amount: 0 };
    const scope = options.summaryScope ?? {};
    const normalizeCode = value => String(value ?? '').trim().toUpperCase();
    const isins = scope.isins ? new Set(scope.isins.map(normalizeCode).filter(Boolean)) : null;
    const section = {
      shares: '1.1. Акции, ADR и паи',
      bills: '1.2. Казначейские векселя США',
      other: '1.3. Прочие ценные бумаги'
    };

    function currencyInScope(row, columns) {
      if (scope.from || scope.to) {
        const date = summaryDate(row[columns.date]);
        if (!date) {
          skipped.date++;
          return;
        }
        if ((scope.from && date < scope.from) || (scope.to && date > scope.to)) return;
      }
      const currency = normalizeCode(row[columns.currency]);
      if (!currency) {
        skipped.currency++;
        return;
      }
      return currency;
    }

    function record(sections, sheetName, columns, row, address) {
      const amount = row[columns.amount];
      if (!hasValue(amount)) return;
      const isin = normalizeCode(row[columns.isin]);
      if (sections === dividends && isins && !isins.has(isin)) return;
      const currency = currencyInScope(row, columns);
      if (!currency) return;
      const value = summaryNumber(amount);
      if (!Number.isFinite(value)) {
        skipped.amount++;
        return;
      }
      
      const name = String(row[columns.name] ?? '').trim();
      const ticker = options.tickerFromName(name);
      let title = currency;
      if (sections === profit) {
        const instrument = (row[columns.type] ?? '') + ' ' + name;
        title = isin.startsWith('US') && /treasury\s+bills?|\bt-bills?\b|казначейск(?:ий|ие|их)\s+вексел/iu.test(instrument)
          ? section.bills
          : /акци[ияй]|депозитарн|(?:^|\s)па[ийя](?:\s|$)|\b(?:ADR|GDR|ETF)\b|exchange traded fund/iu.test(instrument)
            ? section.shares : section.other;
      }
      if(sections===dividends){
        const type=row[summaryColumn(options.dividends[0],'тип операции','операция')];
        title=(/купон|coupon/i.test(type)?'Купоны':/дивид|dividend/i.test(type)?'Дивиденды':'Прочие выплаты')+' · '+currency;
      }else if(/погаш|redemption|maturity/i.test(row[summaryColumn(options.movement[0],'направление операции','операция')]))title='Погашения · '+title;
      const sectionKey = JSON.stringify([title, currency]);
      if (!sections.has(sectionKey)) sections.set(sectionKey, { title, currency, instruments: new Map() });
      const instruments = sections.get(sectionKey).instruments;
      const tickerKey = isin ? '' : normalizeCode(ticker || (isin ? '' : name));
      const key = JSON.stringify([isin, tickerKey]);
      if (!instruments.has(key)) instruments.set(key, { ticker, isin, entries: [] });
      const instrument = instruments.get(key);
      if (!instrument.ticker) instrument.ticker = ticker;
      instrument.entries.push({ value, reference: "'" + sheetName + "'!" + address });
    }

    const movementColumns = { ...options.movementColumns, amount: options.movementColumns.profit };
    for (const { row, address } of movementAmounts) record(profit, 'Движение', movementColumns, row, address);
    if (dividendTable) {
      const [header, ...rows] = options.dividends;
      const column = (...labels) => summaryColumn(header, ...labels);
      const columns = {
        date: column('дата транзакции'), isin: column('isin цб', 'isin'),
        currency: column('код валюты', 'валюта'), name: column('наименование (тип)', 'наименование'),
        amount: column('сумма в валюте', 'сумма')
      };
      const exportedAmountColumn = dividendTable.columns.findIndex(entry => entry.index === columns.amount) + 1;
      if (exportedAmountColumn) rows.forEach((row, index) => {
        const { sheet, headerRow } = dividendTable;
        const address = sheet.getCell(headerRow + index + 1, exportedAmountColumn).address;
        record(dividends, sheet.name, columns, row, address);
      });
    }
    if (repoTable) {
      const [header, ...rows] = options.repo;
      const column = (...labels) => summaryColumn(header, ...labels);
      const columns = {
        date: column('дата транзакции'), isin: column('isin цб', 'isin'),
        currency: column('код валюты', 'валюта'), name: column('наименование (тип)', 'наименование'),
        open: column('объем открытия в валюте'), close: column('объем закрытия в валюте')
      };
      const { sheet, headerRow, columns: exportedColumns } = repoTable;
      const openColumn = exportedColumns.findIndex(entry => entry.index === columns.open) + 1;
      const closeColumn = exportedColumns.findIndex(entry => entry.index === columns.close) + 1;
      rows.forEach((row, index) => {
        if (!row.some(hasValue) || (isins && !isins.has(normalizeCode(row[columns.isin])))) return;
        const currency = currencyInScope(row, columns);
        if (!currency) return;
        const open = summaryNumber(row[columns.open]);
        const close = summaryNumber(row[columns.close]);
        if (!openColumn || !closeColumn || !Number.isFinite(open) || !Number.isFinite(close)) {
          skipped.amount++;
          return;
        }
        const rowNumber = headerRow + index + 1;
        const openRef = "'" + sheet.name + "'!" + sheet.getCell(rowNumber, openColumn).address;
        const closeRef = "'" + sheet.name + "'!" + sheet.getCell(rowNumber, closeColumn).address;
        const formula = numericReference(closeRef) + '-' + numericReference(openRef);
        if (!repo.has(currency)) repo.set(currency, { title: currency, currency, instruments: new Map() });
        repo.get(currency).instruments.set(index, {
          ticker: String(row[columns.name] ?? '').trim(),
          date: row[columns.date],
          entries: [{ value: close - open, formula }]
        });
      });
    }
    return {
      profit: [...profit.values()].sort((left, right) => left.title.localeCompare(right.title) || currencyOrder(left.currency, right.currency)),
      dividends: [...dividends.values()].sort((left, right) => currencyOrder(left.currency, right.currency)),
      repo: [...repo.values()].sort((left, right) => currencyOrder(left.currency, right.currency)),
      skipped
    };
  }

  function writeSummary(book, options, movementAmounts, dividendTable, repoTable) {
    const data = collectSummary(options, movementAmounts, dividendTable, repoTable);
    const sheet = book.addWorksheet('Сводный');
    const columns = [8, 44, 19, 27].map((width, index) => ({ width, index, numeric: index === 3 }));
    sheet.columns = columns.map(({ width }) => ({ width }));
    book.calcProperties.fullCalcOnLoad = true;
    writeNote(sheet, 1, 4, 'Сводная таблица финансовых результатов');
    sheet.getCell('A1').font = { ...sheet.getCell('A1').font, size: 14 };
    sheet.getRow(1).height = 24;
    const scopeText = options.asOf ? 'По состоянию на ' + options.asOf + ' · ' + options.periodLabel : options.periodLabel;
    writeNote(sheet, 2, 4, scopeText);

    const categories = [
      { title: '1. Доход от прироста стоимости активов', sections: data.profit.filter(g=>!g.title.startsWith("Погашения")), amountLabel: 'Прибыль / Убыток' },
      { title: '2. Дивиденды', sections: data.dividends.filter(g=>g.title.startsWith('Дивиденды')), amountLabel: 'Сумма выплат' }
    ];
    for(const [title,groups] of [['Погашения',data.profit],['Купоны',data.dividends],['Прочие выплаты',data.dividends]]){
      const sections=groups.filter(g=>g.title.startsWith(title));
      if(sections.length)categories.push({title,sections,amountLabel:'Сумма'});
    }
    if (data.repo.length) categories.push({
      title: '3. Доход по операциям обратного РЕПО', sections: data.repo, amountLabel: 'Доход',
      detailLabels: ['Наименование (тип)', 'Дата транзакции']
    });
    const sum = entries => Number(entries.reduce((total, entry) => total + entry.value, 0).toPrecision(15));
    let overflowRow = 1;
    function linkedAmount(entries) {
      const terms = entries.map(({ reference, formula }) => formula ?? numericReference(reference));
      const maxTerms = 32;
      if (terms.length <= maxTerms) return 'SUM(' + terms.join(',') + ')';
      // Keep every formula within Excel's limits even with years of payments for one ISIN.
      sheet.getColumn(5).hidden = true;
      const start = overflowRow;
      for (let i = 0; i < terms.length; i += maxTerms) {
        sheet.getCell(overflowRow++, 5).value = {
          formula: 'SUM(' + terms.slice(i, i + maxTerms).join(',') + ')',
          result: sum(entries.slice(i, i + maxTerms))
        };
      }
      return 'SUM(E' + start + ':E' + (overflowRow - 1) + ')';
    }

    function money(rowNumber, formula, result, bold = false) {
      const cell = sheet.getCell(rowNumber, 4);
      cell.value = { formula, result };
      cell.numFmt = summaryAmountFormat;
      cell.font = { ...cell.font, bold };
      cell.alignment = { vertical: 'middle', horizontal: 'right' };
    }

    function heading(rowNumber, labels) {
      writeTableRow(sheet, rowNumber, columns.map((column, index) => ({ ...column, label: labels[index] })), null, true);
    }

    heading(3, ['Категория дохода', '', 'Валюта', 'Сумма']);
    sheet.mergeCells('A3:B3');
    sheet.getRow(3).height = 30;
    let summaryRow = 4;
    for (const category of categories) {
      category.totals = new Map();
      for (const { currency } of category.sections) category.totals.set(currency, { sections: [] });
      for (const currency of [...category.totals.keys()].sort(currencyOrder)) {
        writeTableRow(sheet, summaryRow, columns, [category.title, '', currency]);
        sheet.mergeCells(summaryRow, 1, summaryRow, 2);
        sheet.getCell(summaryRow, 1).alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };
        sheet.getRow(summaryRow).height = 30;
        category.totals.get(currency).row = summaryRow++;
      }
    }
    if (summaryRow === 4) writeNote(sheet, summaryRow++, 4, 'Нет данных для сводного отчёта за выбранный период.');

    let detailRow = summaryRow + 1;
    for (const category of categories) {
      const detailColumns = category.detailLabels
        ? columns.map((column, index) => index === 1 ? { ...column, description: true } : column)
        : columns;
      writeNote(sheet, detailRow++, 4, category.title);
      if (!category.sections.length) writeNote(sheet, detailRow++, 4, 'Нет данных.');
      for (const group of category.sections) {
        writeNote(sheet, detailRow++, 4, group.title);
        heading(detailRow++, ['№', ...(category.detailLabels ?? ['Тикер', 'ISIN']), category.amountLabel + ', ' + group.currency]);
        const start = detailRow;
        const instruments = [...group.instruments.values()];
        if (category.sections === data.dividends) instruments.sort((left, right) =>
          left.ticker.localeCompare(right.ticker, 'ru') || left.isin.localeCompare(right.isin));
        const results = instruments.map(({ ticker, isin, date, entries }, index) => {
          writeTableRow(sheet, detailRow, detailColumns, [index + 1, ticker, date ?? isin]);
          const value = sum(entries);
          money(detailRow++, linkedAmount(entries), value);
          return { value };
        });
        writeNote(sheet, detailRow, 3, 'Итого');
        const value = sum(results);
        money(detailRow, 'SUM(D' + start + ':D' + (detailRow - 1) + ')', value, true);
        category.totals.get(group.currency).sections.push({ value, address: 'D' + detailRow });
        detailRow += 2;
      }
      for (const { row, sections } of category.totals.values()) {
        money(row, 'SUM(' + sections.map(total => total.address).join(',') + ')', sum(sections), true);
      }
    }
    const reasons = [
      [data.skipped.date, 'без корректной даты'],
      [data.skipped.currency, 'без валюты'],
      [data.skipped.amount, 'с нераспознанной суммой']
    ].filter(([count]) => count).map(([count, reason]) => count + ' ' + reason);
    if (reasons.length) {
      writeNote(sheet, detailRow, 4, 'Строки вне итогов (' + reasons.join(', ') + ')');
      sheet.getCell(detailRow, 1).alignment = { vertical: 'middle', wrapText: true };
      sheet.getRow(detailRow).height = 30;
    }
  }

  function buildWorkbook(Workbook, options) {
    const book = new Workbook();
    const movementAmounts = options.movement ? writeMovement(book, options.movement, options) : [];
    const dividendTable = options.dividends ? writeTable(book, 'Дивиденды', options.dividends) : null;
    const repoTable = options.repo ? writeTable(book, 'РЕПО', options.repo) : null;
    if (options.balances) writeTable(book, 'Остатки ЦБ', options.balances, options.balanceDate);
    writeSummary(book, options, movementAmounts, dividendTable, repoTable);
    return book;
  }

  let library;
  function loadLibrary() {
    if (!library) {
      library = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = './exceljs.min.js';
        script.onload = () => window.ExcelJS?.Workbook ? resolve(window.ExcelJS) : reject(new Error('ExcelJS is unavailable'));
        script.onerror = () => reject(new Error('ExcelJS failed to load'));
        document.head.appendChild(script);
      }).catch(error => {
        library = null;
        throw error;
      });
    }
    return library;
  }

  window.downloadFormattedFinRez = async function (options, fileName) {
    const ExcelJS = await loadLibrary();
    const bytes = await buildWorkbook(ExcelJS.Workbook, options).xlsx.writeBuffer();
    const url = URL.createObjectURL(new Blob([bytes], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    }));
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
})();
