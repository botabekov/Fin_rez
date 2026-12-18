(() => {
  'use strict';
  // PDF generation runs in the browser. Only the pinned libraries are fetched.
  const brand = 'data:image/jpeg;base64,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';
  let loading;
  function load(file, hash) {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://cdn.jsdelivr.net/npm/pdfmake@0.2.20/build/' + file;
      script.crossOrigin = 'anonymous';
      script.integrity = 'sha384-' + hash;
      script.onload = resolve;
      script.onerror = () => { script.remove(); reject(new Error('Не удалось загрузить PDF-модуль. Проверьте подключение и повторите попытку.')); };
      document.head.append(script);
    });
  }
  async function engine() {
    if (!loading) loading = load('pdfmake.min.js','G23ofMOEI98f9UnroUBjDi6Ll55Y5E6bOX4VAMJo0nIbuQRIxzn0g4athUOb58zs')
      .catch(err => { loading = null; throw err; });
    await loading;
    return window.pdfMake;
  }
  let fontFiles;
  async function reportFonts() {
    if (fontFiles) return fontFiles;
    const names = ['TimesNewRomanPSMT','TimesNewRomanPS-BoldMT','TimesNewRomanPS-ItalicMT'];
    const styles = ['Regular','Bold','Italic'];
    let files, family;
    try {
      const fonts = await window.queryLocalFonts({postscriptNames:names});
      files = await Promise.all(names.map(async name => {
        const font = fonts.find(f => f.postscriptName === name);
        if (!font) throw Error('Missing font');
        return (await font.blob()).arrayBuffer();
      }));
      family = 'Times New Roman';
    } catch {
      family = 'Tinos';
      files = await Promise.all(styles.map(async style => {
        const response = await fetch('https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/tinos/Tinos-' + style + '.ttf', {referrerPolicy:'no-referrer'});
        if (!response.ok) throw Error('Не удалось загрузить шрифт для PDF.');
        return response.arrayBuffer();
      }));
    }
    const vfs = {};
    files.forEach((buffer,i) => {
      const bytes = new Uint8Array(buffer);
      let binary = '';
      for (let offset=0; offset<bytes.length; offset+=16384)
        binary += String.fromCharCode(...bytes.subarray(offset,offset+16384));
      vfs[styles[i]+'.ttf'] = btoa(binary);
    });
    const fonts = {[family]:{normal:'Regular.ttf',bold:'Bold.ttf',italics:'Italic.ttf',bolditalics:'Bold.ttf'}};
    fontFiles = {family, fonts, vfs};
    return fontFiles;
  }
  const showDate = iso => iso ? iso.split('-').reverse().join('.') : '';
  const number = (n, min = 2, max = min) => Number.isFinite(n)
    ? n.toLocaleString('ru-RU',{minimumFractionDigits:min, maximumFractionDigits:max}) : '';
  const allowed = market => market === 'KASE' || market === 'AIX';
  const distinct = items => [...new Set(items.filter(Boolean))];
  const one = items => distinct(items).length === 1 ? distinct(items)[0] : '';
  const validCcy = code => /^[A-Z]{3}$/.test(code) ? code : '';
  function table(table, d) {
    if (!table?.length) return [];
    const header = table[0].map(d.key);
    return table.slice(1).map(row => {
      const get = (...names) => row[header.findIndex(label => names.includes(label))];
      return {
        isin:d.key(get('ISIN ЦБ','ISIN')), name:get('НАИМЕНОВАНИЕ (ТИП)','НАИМЕНОВАНИЕ'),
        market:d.key(get('РЫНОК ЦБ','РЫНОК')), country:get('КОД СТРАНЫ РЕГИСТРАЦИИ ЭМИТЕНТА'),
        qty:d.num(get('КОЛИЧЕСТВО ЦБ','КОЛ-ВО ЦБ','ОСТАТОК (ШТ)','КОЛИЧЕСТВО')),
        ccy:validCcy(d.key(get('КОД ВАЛЮТЫ','ВАЛЮТА'))), type:get('ТИП ЦБ','ТИП АКТИВА'),
        date:d.date(get('ДАТА ТРАНЗАКЦИИ','ДАТА ОПЕРАЦИИ')), action:get('ТИП ОПЕРАЦИИ','ОПЕРАЦИЯ'),
        amount:d.num(get('СУММА В ВАЛЮТЕ')), cost:d.num(get('СУММА ПРИОБРЕТЕНИЯ','СЕБЕСТОИМОСТЬ')),
        value:d.num(get('ОЦЕНОЧНАЯ СТОИМОСТЬ НА КОНЕЦ ПЕРИОДА','ОЦЕНОЧНАЯ СТОИМОСТЬ'))
      };
    });
  }
  function report(d, from, to) {
    const inRange = item => item.date >= from && item.date <= to;
    const warnings = new Set();
    const groups = new Map(), sales = [], open = [], holdings = [];
    const repos = d.repos.filter(inRange).sort((a,b)=>a.date.localeCompare(b.date));
    const payments = d.payouts
      .filter(p => inRange(p) && /ДИВИДЕНД|КУПОН/.test(d.key(p.action)))
      .map(p => ({...p, market: ['ОТС','OTC'].includes(p.market) ? 'OTC'
        : ['-', '—', '_ALL'].includes(p.market) ? '' : p.market}));
    const unknown = payments.filter(p => !p.market).length;
    if (unknown) warnings.add('Выплаты без рынка (' + unknown + ') включены в PDF без указания площадки.');
    if (!d.dividends?.length) warnings.add('Лист выплат отсутствует.');
    for (const m of d.movements) {
      if (m.date > to) continue;
      if (!groups.has(m.key)) groups.set(m.key, []);
      groups.get(m.key).push(m);
    }
    for (const history of groups.values()) {
      history.sort((a,b) => a.date.localeCompare(b.date));
      const entries = history.map(m => m.entry);
      const {result, carry} = d.calculateMovements(entries);
      const qty = entries.reduce((sum, e) => sum + e.quantity, 0);
      const market = one(history.map(m => m.market).filter(m => m && !['-','_ALL','NON EXCHANGE'].includes(m)));
      let net = 0, deficit = false, currencies = new Set();
      history.forEach((m,i) => {
        const e = m.entry;
        if (Math.abs(net) < 1e-9) currencies.clear();
        for (const lot of e.receipts) currencies.add(lot[2]);
        net += e.quantity;
        if (net < -1e-9) deficit = true;
        if (!inRange(m) || !e.realizes) return;
        if (!m.market) warnings.add('Реализации без указания рынка пропущены.');
        if (!allowed(m.market)) return;
        const ccy = validCcy(m.ccy);
        const cost = d.num(result[i][0]), proceeds = d.num(result[i][1]);
        const ok = !deficit && ccy && currencies.size === 1 && currencies.has(ccy) && Number.isFinite(cost);
        if (!ok || !Number.isFinite(proceeds)) warnings.add('Часть сумм реализации требует сверки цены, валюты или приходов FIFO.');
        sales.push({...m, ccy, qty:Math.abs(e.quantity), price:e.unitPrice || NaN,
          cost:ok ? cost : NaN, proceeds, profit:ok && Number.isFinite(proceeds) ? d.num(result[i][2]) : NaN});
      });
      if (qty <= 1e-9 || carry.missingQty > 1e-9) continue;
      const value = d.calculatePosition(entries, qty);
      const last = history[history.length-1];
      open.push({name:last.name, isin:last.isin, country:last.country, market, qty,
        ccy:validCcy(value.currency), cost:value.currency ? value.cost : NaN, estimated:history.some(m => m.estimated)});
    }
    const useBalances = d.balances?.length && (d.balanceAt || d.at) === to;
    if (!useBalances) warnings.add('Остатки рассчитаны по движениям. Нет листа остатков с совпадающей датой.');
    const source = useBalances ? d.stocks : open;
    for (const item of source) {
      const matches = open.filter(o => o.isin === item.isin);
      const selected = matches.length > 1 ? matches.filter(o => d.ticker(o.name) === d.ticker(item.name)) : matches;
      const single = selected.length === 1 ? selected[0] : null;
      const match = single && Math.abs(single.qty-item.qty) < 1e-8 ? single : null;
      let market = item.market && !['-', '_ALL'].includes(item.market) ? item.market : match?.market || '';
      let suggested = false;
      if (!market && !matches.length && item.isin) {
        const inferred = one(d.payouts.filter(p => p.isin === item.isin && p.date && p.date <= to).map(p=>p.market));
        if (allowed(inferred)) {
          market = inferred;
          suggested = true;
          warnings.add('Проверьте рынки с пометкой «по выплатам». Они подобраны по ISIN.');
        }
      }
      const otc = market === 'OTC' || market === 'ОТС';
      if (otc) market = 'OTC';
      if (market && !allowed(market) && !otc) continue;
      const ccy = match?.ccy || item.ccy;
      if (useBalances && !match && !Number.isFinite(item.cost) && allowed(market)) warnings.add('Для части остатков нет совпадающей истории FIFO. Сумму приобретения можно указать вручную.');
      const same = !(item.ccy && match?.ccy && item.ccy !== match.ccy);
      if (!same) warnings.add('Для разных валют оценки и себестоимости переоценка не рассчитана.');
      holdings.push({...item, market, suggested, otc, ccy, cost:same && Number.isFinite(item.cost) ? item.cost : match?.cost,
        estimated:match?.estimated, value:same ? item.value : NaN});
    }
    if (holdings.some(h=>h.estimated)) warnings.add('Валюта части лотов определена предварительно. Проверьте её перед выгрузкой.');
    if (holdings.some(h=>!h.market)) warnings.add('Если рынок не указан, ячейка в PDF останется пустой. Чтобы исключить позицию, выберите «Пропуск».');
    if (!holdings.length && !sales.length && !payments.length && !repos.length) warnings.add('Нет данных за этот период.');
    return {holdings, repos, sales:sales.sort((a,b)=>a.date.localeCompare(b.date)), payments:payments.sort((a,b)=>a.date.localeCompare(b.date)), warnings};
  }
  window.openForm61 = function(d) {
    const dialog = document.createElement('dialog');
    dialog.id = 'f61';
    dialog.setAttribute('aria-labelledby','f61-title');
    dialog.innerHTML = `<style>
      #f61{width:min(840px,96vw);max-height:94vh;overflow:auto;border:1px solid var(--border);border-radius:12px;padding:22px;color:var(--text-main);background:var(--bg-surface);margin:auto;font-size:13px}
      #f61::backdrop{background:#0f172a65} #f61 h2{font-size:19px;margin:0 0 8px}
      #f61 p{line-height:1.45;margin:8px 0 14px} #f61 .fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px}
      #f61 label{font-weight:600;display:block} #f61 input,#f61 select{display:block;width:100%;height:32px;color:inherit;background:var(--bg-surface);border:1px solid var(--border);border-radius:5px;padding:5px 7px;margin-top:4px;font:inherit;font-weight:400}
      #f61 .row{display:grid;grid-template-columns:minmax(140px,1.6fr) 104px 70px 1fr 1fr;align-items:center;gap:8px;min-width:610px;padding:5px 0;border-bottom:1px solid var(--border)}
      #f61 .row small{display:block;color:var(--text-secondary)} #f61 .row input,#f61 .row select{margin:0}
      #f61 #positions61{max-height:31vh;overflow:auto} #f61 .titles{font-weight:600;position:sticky;top:0;background:var(--bg-surface)}
      #f61 #notice61{color:var(--text-secondary);font-size:12px} #f61 footer{display:flex;justify-content:flex-end;align-items:center;gap:10px;margin-top:15px}
      #f61 #error61{margin-right:auto;color:var(--danger)} #f61 #counts61{font-weight:600;margin-top:17px}
    </style>
    <form autocomplete="off">
      <h2 id="f61-title">Фин рез РК · Форма 61</h2>
      <p>Отчёт по счёту за выбранный период. Реализации — KASE и AIX. Купоны и дивиденды включены по всем рынкам, в том числе без указания площадки.</p>
      <div class="fields">
        <label>Начало периода<input name="from" type="date" required></label>
        <label>Конец периода<input name="to" type="date" required></label>
        <label>Лицевой счёт<input name="account" maxlength="50"></label>
        <label>ИИН / БИН или иной ID<input name="identifier" maxlength="40" placeholder="При наличии"></label>
        <label style="grid-column:1/-1">ФИО или наименование клиента<input name="client" maxlength="200"></label>
      </div>
      <p id="counts61"></p>
      <div id="positions61"></div>
      <p id="notice61"></p>
      <label style="margin-bottom:8px"><input type="checkbox" name="saveId" style="display:inline;width:auto;height:auto"> Сохранить ИИН/БИН в локальной копии отчёта и файле проекта</label>
      <small>Для Times New Roman разрешите доступ к локальным шрифтам. Если шрифт недоступен, используется Tinos.</small>
      <footer><span role="alert" id="error61"></span><button class="btn" type="button" id="back61">Отмена</button><button class="btn btn-primary" type="submit">Скачать PDF</button></footer>
    </form>`;
    document.body.append(dialog);
    const form = dialog.querySelector('form'), fields = form.elements;
    const box = dialog.querySelector('#positions61'), error = dialog.querySelector('#error61');
    const submit = dialog.querySelector('[type=submit]');
    const cancel = dialog.querySelector('#back61');
    const repoHeaders = (d.repo?.[0] || []).map(v=>d.key(v).replace(/Ё/g,'Е'));
    d.repos = (d.repo || []).slice(1).map(row => {
      const get = (...names) => {
        for (const name of names) {
          const index = repoHeaders.indexOf(name);
          if (index >= 0 && d.key(row[index])) return row[index];
        }
      };
      const action = d.key(get('ТИП ОПЕРАЦИИ','ОПЕРАЦИЯ'));
      const closed = get('ДАТА ЗАКРЫТИЯ');
      const opening = d.num(get('ОБЪЕМ ОТКРЫТИЯ В ВАЛЮТЕ','ОБЪЕМ ОТКРЫТИЯ'));
      const closing = d.num(get('ОБЪЕМ ЗАКРЫТИЯ В ВАЛЮТЕ','ОБЪЕМ ЗАКРЫТИЯ'));
      const fee = d.num(get('ВОЗНАГРАЖДЕНИЕ В ВАЛЮТЕ'));
      if (action.includes('ОТКРЫТИ') || (!closed && !action.includes('ЗАКРЫТИ') && !Number.isFinite(closing))) return null;
      return {
        date:d.date(closed || get('ДАТА ТРАНЗАКЦИИ','ДАТА ОПЕРАЦИИ')),
        name:get('НАИМЕНОВАНИЕ (ТИП)','НАИМЕНОВАНИЕ'),
        qty:d.num(get('КОЛИЧЕСТВО ЦБ','КОЛИЧЕСТВО','КОЛ-ВО ЦБ')),
        ccy:get('КОД ВАЛЮТЫ','ВАЛЮТА'), market:get('РЫНОК ЦБ','РЫНОК'),
        country:get('КОД СТРАНЫ РЕГИСТРАЦИИ ЭМИТЕНТА'),
        opening, closing, fee:Number.isFinite(fee) ? fee : closing - opening
      };
    }).filter(r=>r?.date);
    d.payouts = table(d.dividends,d);
    d.stocks = table(d.balances,d).filter(r=>r.isin && Number.isFinite(r.qty) && r.qty !== 0);
    const dates = [...d.movements, ...d.payouts, ...d.repos].map(m=>m.date).filter(Boolean).sort();
    const asOf = d.at || d.balanceAt;
    fields.from.value = d.from || dates[0] || asOf || '';
    fields.to.value = d.to || asOf || dates.at(-1) || '';
    if (asOf && fields.to.value > asOf && (!d.from || d.from <= asOf)) fields.to.value = asOf;
    if (asOf) fields.to.max = asOf;
    fields.client.value = d.fio;
    fields.account.value = d.account;
    fields.identifier.value = d.id;
    fields.saveId.checked = d.keepId;
    let data, inputs;
    function render() {
      const from = fields.from.value, to = fields.to.value;
      fields.to.min = from;
      error.textContent = '';
      box.replaceChildren();
      data = report(d,from,to);
      const count = () => {
        dialog.querySelector('#counts61').textContent = 'Остатки · ' + inputs.filter(i=>i.market.value !== 'skip').length +
          '      /      Реализации · ' + data.sales.length + '      /      Купоны и дивиденды · ' + data.payments.length + ' / РЕПО · ' + data.repos.length;
      };
      if (data.holdings.length) box.innerHTML = '<div class="row titles"><span>Бумага / количество</span><span>Рынок</span><span>Валюта</span><span>Приобретение</span><span>Оценка, сумма</span></div>';
      inputs = data.holdings.map(item => {
        const row = document.createElement('div');
        row.className = 'row';
        row.innerHTML = '<div><b></b><small></small></div><select aria-label="Рынок"><option value="">—</option><option>KASE</option><option>AIX</option><option>OTC</option><option value="skip">Пропуск</option></select><input aria-label="Валюта" maxlength="3" pattern="[A-Za-z]{3}"><input aria-label="Сумма приобретения" inputmode="decimal"><input aria-label="Оценочная стоимость" inputmode="decimal">';
        row.querySelector('b').textContent = item.isin;
        row.querySelector('small').textContent = d.ticker(item.name) + ' · ' + number(item.qty,0,9) + (item.otc ? ' · OTC' : item.suggested ? ' · по выплатам' : '');
        row.title = item.name || '';
        const market = row.querySelector('select'), [ccy,cost,value] = row.querySelectorAll('input');
        market.value = item.market || '';
        market.onchange = () => {
          for (const field of [ccy,cost,value]) field.disabled = market.value === 'skip';
          count();
        };
        ccy.value = item.ccy || '';
        for (const [field,amount] of [[cost,item.cost],[value,item.value]]) {
          field.placeholder = '—';
          if (Number.isFinite(amount)) field.value = number(amount);
        }
        box.append(row);
        return {item,market,ccy,cost,value};
      });
      count();
      dialog.querySelector('#notice61').textContent = [...data.warnings, 'Введите оценку всей позиции в валюте приобретения. Переоценка равна оценке за вычетом себестоимости.'].join(' ');
    }
    fields.from.onchange = () => {
      fields.to.min = fields.from.value;
      data = report(d,fields.from.value,fields.to.value);
      inputs[0]?.market.onchange();
      if (!inputs.length) render();
      else dialog.querySelector('#notice61').textContent = [...data.warnings,'Укажите оценку всей позиции в валюте приобретения.'].join(' ');
    };
    fields.to.onchange = render;
    render();
    dialog.onclose = () => dialog.remove();
    cancel.onclick = () => dialog.close();
    dialog.oncancel = event => { if (submit.disabled) event.preventDefault(); };
    form.onsubmit = async event => {
      event.preventDefault();
      error.textContent = '';
      const holdings = [];
      for (const {item,market,ccy,cost,value} of inputs) {
        if (market.value === 'skip') continue;
        for (const input of [cost,value]) {
          if (input.value.trim() && !(d.num(input.value) >= 0 && Number.isFinite(d.num(input.value)))) {
            error.textContent = 'Проверьте сумму по ' + item.isin; input.focus(); return;
          }
        }
        if ((cost.value || value.value) && !ccy.value.trim()) {
          error.textContent = 'Укажите валюту по ' + item.isin; ccy.focus(); return;
        }
        holdings.push({...item, market:market.value, ccy:d.key(ccy.value), cost:d.num(cost.value), value:d.num(value.value)});
      }
      const from = fields.from.value, to = fields.to.value;
      const details = {from,to,client:fields.client.value.trim(),account:fields.account.value.trim(),id:fields.identifier.value.trim()};
      const snapshot = {...data, holdings};
      submit.disabled = cancel.disabled = true;
      submit.textContent = 'Формирование…';
      try {
        const [font,pdf] = await Promise.all([reportFonts(),engine()]);
        const doc = document61(snapshot,details);
        doc.defaultStyle.font = font.family;
        await new Promise((resolve,reject) => {
          const timer = setTimeout(()=>reject(new Error('PDF не сформирован. Повторите попытку.')),60000);
          pdf.createPdf(doc, undefined, font.fonts, font.vfs).getBlob(blob => {
            clearTimeout(timer);
            if (!dialog.open) return resolve();
            const a = document.createElement('a');
            a.download = 'Фин рез РК - Форма 61 - ' + from + ' - ' + to + '.pdf';
            a.href = URL.createObjectURL(blob);
            a.click();
            setTimeout(()=>URL.revokeObjectURL(a.href),60000);
            resolve();
          });
        });
        d.rememberId(details.id, fields.saveId.checked);
        dialog.close();
      } catch (e) { error.textContent = e.message; }
      finally { submit.disabled = cancel.disabled = false; submit.textContent = 'Скачать PDF'; }
    };
    dialog.showModal();
  };
  function document61({holdings,sales,payments,repos}, details) {
    const {from,to,client,account,id} = details;
    const timestamp = new Intl.DateTimeFormat('ru-RU', {timeZone:'Asia/Almaty',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}).format(new Date()).replace(',','');
    const rules = { hLineWidth:()=>0.55, vLineWidth:()=>0.55,
      paddingLeft:()=>2, paddingRight:()=>2, paddingTop:()=>3, paddingBottom:()=>3 };
    const heading = text => ({text, bold:true, fontSize:9, margin:[0,13,0,4]});
    const headers = {
      name:'Атауы / Наименование', market:'Нарық / Рынок',
      country:'Эмитентті тіркеу елінің коды / Код страны регистрации эмитента',
      qty:'Саны / Количество', currency:'Валюта коды / Код валюты',
      cost:'Сатып алу сомасы / Сумма приобретения', date:'Транзакция күні / Дата транзакции',
      action:'Операция түрі / Тип операции', type:'Актив түрі / Тип актива'
    };
    function grid(labels, weights, rows, right, left) {
      const width = 797 - weights.length*4.55;
      const total = weights.reduce((s,x)=>s+x,0);
      const body = [labels.map(text=>({text,bold:true, alignment:'center',fontSize:7.35,margin:[0,3,0,3]}))];
      rows.forEach((data,i) => body.push([i+1,...data].map((value,j)=>({
        text:String(value ?? ''), alignment:right.includes(j)?'right':left.includes(j)?'left':'center'
      }))));
      if (!rows.length) {
        body.push([{text:'Деректер жоқ / Нет данных', colSpan:labels.length, alignment:'center'},
          ...labels.slice(1).map(()=>({}))]);
      }
      return {layout:rules, fontSize:7.3, table:{headerRows:1, keepWithHeaderRows:1, dontBreakRows:true,
        widths:weights.map(n=>width*n/total),body}};
    }
    const h = headers;
    const meta = [
      ['Брокер', 'Акционерное общество «Дочерняя организация Народного Банка Казахстана «Halyk Finance»'],
      ['Тегі, аты, бар болса әкесінің аты/заңды тұлғаның толық атауы / Фамилия, имя, при наличии отчество/полное наименование юридического лица',client],
      ['ЖСН/БСН (өзге де қолданылатын идентификатор) / ИИН/БИН (иной применимый идентификатор)',id],
      ['Жеке шот нөмірі / Номер лицевого счета',account],
      ['Есепті кезең / Отчетный период','с ' + showDate(from) + ' по ' + showDate(to)],
      ['Есепті қалыптастыру күні / Дата формирования отчета',timestamp]
    ];
    const notes = ["Осы есеп Брокердің есепке алу жүйелерінің деректері негізінде қалыптастырылған және көрсетілген есепті кезеңдегі бағалы қағаздармен операциялар туралы ақпаратты қамтиды / Настоящий отчет сформирован на основании данных учетных систем Брокера и содержит информацию об операциях с ценными бумагами за указанный отчетный период.","Қаржы құралдарымен өткізу операциялары бойынша қаржылық нәтиже өткізу құны мен бағалы қағаздарды сатып алу құны арасындағы айырма ретінде айқындалады. Сатылған бағалы қағаздардың өзіндік құнын есептеу кезінде FIFO (First In, First Out) әдісі қолданылады. / Финансовый результат по операциям реализации с финансовыми инструментами определяется как разница между стоимостью реализации и стоимостью приобретения ценных бумаг. При расчете себестоимости реализованных ценных бумаг применяется метод FIFO (First In, First Out).","Осы есепте ұсынылған ақпарат ақпараттық сипатта болады, салық декларациясы болып табылмайды және оны ресми салық есебі ретінде қарауға болмайды. Салық міндеттемелерін салық төлеуші Қазақстан Республикасының заңнамасына сәйкес дербес айқындайды / Информация, представленная в настоящем отчете, носит информационный характер, не является налоговой декларацией и не может рассматриваться в качестве официального налогового расчета. Налоговые обязательства определяются налогоплательщиком самостоятельно в соответствии с законодательством Республики Казахстан."];
    const content = [
      {columns:[{image:brand,width:165},{width:'*',text:''},
        {width:388,alignment:'right',italics:true,fontSize:8.7,stack:[
          {text:'«Қазақстан Халық Банкінің "Halyk Finance" еншілес ұйымы» АҚ Басқармасының шешімімен бекітілген (отырыстың 2026 жылғы 22 маусымдағы № 43/26 хаттамасы)\n2026 жылғы 22 маусымнан бастап қолданысқа енгізілді'},
          {text:'Утверждена решением Правления АО "Дочерняя организация Народного Банка Казахстана "Halyk Finance" (протокол заседания от 22 июня 2026 года № 43/26)\nВведена в действие с 22 июня 2026 года',margin:[0,8,0,0]}
        ]}]},
      {text:'Нысан 61 / Форма 61',alignment:'right',margin:[0,13,0,12]},
      {text:'Қазақстан Республикасының ұйымдастырылған бағалы қағаздар нарығында бағалы қағаздарды сатудан түскен капитал өсімінен түскен кіріс туралы ақпарат, оның ішінде әрбір сату бойынша оң және теріс айырмашылықтардың бөлінуі / Сведения по доходу от прироста стоимости при реализации ценных бумаг на организованном рынке ценных бумаг Республики Казахстан, включая расшифровку по положительным и отрицательным разницам по каждой реализации',fontSize:11.2,bold:true,alignment:'center',margin:[32,0,32,16]},
      {layout:'noBorders',fontSize:8.6,table:{widths:[255,'*'],body:meta.map(([key,value])=>[
        {text:key+':',alignment:'right',bold:true},{text:value||'',margin:[16,0,0,0],bold:true}
      ])}},
      heading('Кезең соңындағы қаржы құралдарының қалдығы / Остаток финансовых инструментов на конец периода'),
      grid(['№',h.name,'ISIN',h.market,h.country,'Бағалы қағаздар саны / Количество ЦБ',h.currency,h.cost,
        'Кезең соңындағы болжамды құн / Оценочная стоимость на конец периода','Позицияны қайта бағалау / Переоценка позиции'],
        [21,207,69,44,63,68,48,89,96,87],
        holdings.map(r=>[r.name,r.isin,r.market,r.country,number(r.qty,0,10),r.ccy,number(r.cost),number(r.value),number(r.value-r.cost)]),[5,7,8,9],[1]),
      {...heading('Қаржы құралдарымен жасалатын операциялар бойынша қаржылық нәтижелер туралы есеп / Отчет о финансовых результатах по операциям с финансовыми инструментами'), pageBreak:'before'},
      grid(['№',h.date,h.name,h.qty,'Бағасы / Цена',h.currency,h.action,h.market,h.type,'ISIN',h.country,h.cost,
        'Өткізу сомасы / Сумма реализации','Валютадағы табыс/шығын / Доход/убыток в валюте'],
        [19,51,114,51,62,43,83,40,78,67,59,67,67,64],
        sales.map(r=>[showDate(r.date),r.name,number(r.qty,0,10),number(r.price,6,10),r.ccy,r.action,r.market,r.type,r.isin,r.country,number(r.cost),number(r.proceeds),number(r.profit)]),[3,4,11,12,13],[2,6,8]),
      heading('Бағалы қағаздар бойынша ақшалай төлемдер (купондар мен дивидендтер) / Денежные выплаты по ценным бумагам (купоны и дивиденды)'),
      grid(['№',h.date,h.name,h.qty,h.currency,h.action,h.market,h.type,'ISIN',h.country,'Валютадағы сома / Сумма в валюте'],
        [20,54,172,70,57,92,49,98,76,68,92],
        payments.map(r=>[showDate(r.date),r.name,number(r.qty,0,10),r.ccy,r.action,r.market,r.type,r.isin,r.country,number(r.amount)]),[3,10],[2,5,7]),
      heading('РЕПО операциялары бойынша есеп / Отчет по операциям РЕПО'),
      grid(['№','Жабылу күні / Дата закрытия',h.name,h.qty,h.currency,h.market,h.country,
        'Ашылу көлемі / Объем открытия','Жабу көлемі / Объем закрытия','Валютадағы сыйақы / Вознаграждение в валюте'],
        [19,60,160,64,57,52,79,91,91,98],
        repos.map(r=>[showDate(r.date),r.name,number(r.qty,0,10),r.ccy,r.market,r.country,
          number(r.opening),number(r.closing),number(r.fee)]),[3,7,8,9],[2]),
      heading('Есепке ескертпелер / Примечания к отчету:'),
      ...notes.map(text=>({text,fontSize:8.6,margin:[0,4,0,6]})),
      {unbreakable:true,stack:[heading('Брокердің уәкілетті тұлғаларының қолдары / Подпись уполномоченных лиц брокера:'),
      {margin:[10,0,0,0],alignment:'center',fontSize:8,layout:rules,
        table:{widths:[219,110,151],body:['Член Правления – заместитель председателя Правления','Начальник Управления администрирования операций'].map(role=>[
          role+'\n(қол қоюшы лауазымы/должность подписанта)','____________________\n(қолы/подпись)','____________________\n(Т.А.Ә./Ф.И.О.)'
        ].map(text=>({text,margin:[1,16,1,16]})))}}]}
    ];
    return {pageSize:'A4',pageOrientation:'landscape',pageMargins:[22,19,22,24],defaultStyle:{fontSize:9},
      info:{title:'Фин рез РК · Форма 61'}, content,
      footer:(n,total)=>({text:n+' / '+total,alignment:'right',fontSize:8,margin:[0,0,22,0]})};
  }
})();
