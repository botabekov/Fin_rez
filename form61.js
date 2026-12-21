(() => {
  'use strict';
  // PDF generation runs in the browser. Only the pinned libraries are fetched.
  const brand = 'data:image/jpeg;base64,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';
  const archives=new Map();
  async function loadQuotes(year){
    if(!archives.has(year)){
      const task=(async()=>{
        const daily=year==='daily';
        const url=daily?'https://raw.githubusercontent.com/botabekov/Fin_rez/gh-pages/nbrk-daily.json':'./nbrk-'+year+'.txt';
        const res=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(14000),cache:daily?'no-cache':'default'});
        if(!res.ok) throw Error('NBK');
        if(daily) return res.json();
        const bytes=Uint8Array.from(atob(await res.text()),c=>c.charCodeAt(0));
        return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
      })();
      archives.set(year,task);
      task.catch(()=>archives.delete(year));
    }
    return archives.get(year);
  }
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
        kzt:d.num(get('СУММА ЭКВИВАЛЕНТ В ТЕНГЕ','СУММА В ТЕНГЕ','ЭКВИВАЛЕНТ В ТЕНГЕ')), amount:d.num(get('СУММА В ВАЛЮТЕ','СУММА')), cost:d.num(get('СУММА ПРИОБРЕТЕНИЯ','СЕБЕСТОИМОСТЬ')),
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
      .map(p => ({...p, source61:p, market: ['ОТС','OTC'].includes(p.market) ? 'OTC'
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
        if (!d.allMarkets && !m.market) warnings.add('Реализации без указания рынка пропущены.');
        if (!d.allMarkets && !allowed(m.market)) return;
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
        if (allowed(inferred) || (d.allMarkets && inferred && !["-","_ALL","—"].includes(inferred))) {
          market = inferred;
          suggested = true;
          warnings.add('Проверьте рынки с пометкой «по выплатам». Они подобраны по ISIN.');
        }
      }
      const otc = market === 'OTC' || market === 'ОТС';
      if (otc) market = 'OTC';
      if (!d.allMarkets && market && !allowed(market) && !otc) continue;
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
      #f61{width:min(960px,96vw);max-height:94vh;overflow:auto;border:1px solid var(--border);border-radius:12px;padding:22px;color:var(--text-main);background:var(--bg-surface);margin:auto;font-size:13px}
      #f61::backdrop{background:#0f172a65} #f61 h2{font-size:19px;margin:0 0 8px}
      #f61 p{line-height:1.45;margin:8px 0 14px} #f61 .fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px}
      #f61 label{font-weight:600;display:block} #f61 input,#f61 select{display:block;width:100%;height:32px;color:inherit;background:var(--bg-surface);border:1px solid var(--border);border-radius:5px;padding:5px 7px;margin-top:4px;font:inherit;font-weight:400}
      #f61 .row{display:grid;grid-template-columns:minmax(140px,1.6fr) 104px 70px 1fr 1fr;align-items:center;gap:8px;min-width:610px;padding:5px 0;border-bottom:1px solid var(--border)}
      #f61 .row small{display:block;color:var(--text-secondary)} #f61 .row input,#f61 .row select{margin:0}
      #f61 #positions61{max-height:31vh;overflow:auto} #f61 .titles{font-weight:600;position:sticky;top:0;background:var(--bg-surface)}
      #f61 #notice61{color:var(--text-secondary);font-size:12px} #f61 footer{display:flex;justify-content:flex-end;align-items:center;gap:10px;margin-top:15px}
      #f61 #error61{margin-right:auto;color:var(--danger)} #f61 #counts61{font-weight:600;margin-top:17px}
      #f61 #counts61{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px}
      #f61 #counts61 [aria-pressed=true]{background:#1d4ed8;color:white;border-color:#1d4ed8}
      #f61 #positions61 .row{grid-template-columns:32px minmax(220px,2fr) 108px 76px repeat(2,minmax(110px,1fr));min-width:710px}
      #f61 #positions61[data-section=payments] .row{grid-template-columns:32px 2fr 108px 76px 1fr;min-width:620px}
      #f61 #positions61 .row>div{overflow-wrap:anywhere}
      #f61 .ticker-line{display:flex;align-items:center;gap:8px;margin-top:3px}
      #f61 .ticker-line input{flex:1;min-width:0;max-width:185px;height:26px;font-size:12px;padding:3px 6px}
      #f61 .ticker-line small{font-variant-numeric:tabular-nums}
      #f61 .omitted>div,#f61 .omitted input:disabled{opacity:.55}
      #f61 .bulk61{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:6px 0}
      #f61 .bulk61 label{display:flex;align-items:center;gap:8px}
      #f61 input[type=checkbox]{width:16px;height:16px;margin:0;accent-color:#1d4ed8}
      #f61 #empty61{padding:10px;text-align:center;background:var(--bg-body);border-radius:6px}
      #f61 #empty61[hidden]{display:none}
      #f61 .titles{z-index:1}
      #f61 footer{flex-wrap:wrap}
      @media(max-width:640px){#f61{padding:12px}#f61 #counts61 .btn{flex:auto}}
      #f61.markets{width:min(1120px,96vw)}
      #f61.markets #positions61:not([data-section=holdings]) .row{grid-template-columns:32px minmax(220px,2fr) 108px 76px repeat(3,minmax(110px,1fr));min-width:830px}
      #f61.markets #positions61[data-section=payments] .row{grid-template-columns:32px 2fr 108px 76px 1fr 1fr;min-width:720px}
    </style>
    <form autocomplete="off">
      <h2 id="f61-title">Фин рез РК · Форма 61</h2>
      <p>Отметьте строки для PDF. Реализации — KASE и AIX, выплаты — все рынки. Правки действуют только для этой выгрузки и не меняют FIFO или Excel.</p>
      <div class="fields">
        <label>Начало периода<input name="from" type="date" required></label>
        <label>Конец периода<input name="to" type="date" required></label>
        <label>Лицевой счёт<input name="account" maxlength="50"></label>
        <label>ИИН / БИН или иной ID<input name="identifier" maxlength="40" placeholder="При наличии"></label>
        <label style="grid-column:1/-1">ФИО или наименование клиента<input name="client" maxlength="200"></label>
      </div>
      <div id="counts61" role="group" aria-label="Разделы PDF"></div>
      <div class="bulk61"><label><input id="all61" type="checkbox">Все строки раздела</label><button type="button" class="btn" id="reset61">Сбросить правки раздела</button></div>
      <div id="empty61" hidden>В PDF будет указано «Деректер жоқ / Нет данных»</div>
      <div id="positions61"></div>
      <p id="notice61"></p>
      <label style="margin-bottom:8px"><input type="checkbox" name="saveId" style="display:inline;width:auto;height:auto"> Сохранить ИИН/БИН в локальной копии отчёта и файле проекта</label>
      <small>Для Times New Roman разрешите доступ к локальным шрифтам. Если шрифт недоступен, используется Tinos.</small>
      <footer><span role="alert" id="error61"></span><button class="btn" type="button" id="back61">Отмена</button><button class="btn btn-primary" type="submit">Скачать PDF</button></footer>
    </form>`;
    document.body.append(dialog);
    if(d.allMarkets){
      dialog.classList.add('markets');
      dialog.querySelector('h2').textContent='Фин рез Все рынки · без учета брокерской комиссии';
      dialog.querySelector('p').textContent='Все рынки, включая OTC и операции без указанной площадки. Отметьте строки для PDF. Правки не меняют Excel или FIFO. Эквивалент рассчитывается по курсу НБРК на дату операции.';
      dialog.querySelector('form > small').textContent='Если курс недоступен, используется эквивалент из Excel. Для ручной корректировки измените сумму в ₸. Очистите поле, чтобы вернуться к расчёту по курсу.';
    }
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
        kzt:d.num(get('ВОЗНАГРАЖДЕНИЕ ЭКВИВАЛЕНТ В ТЕНГЕ','ВОЗНАГРАЖДЕНИЕ В ТЕНГЕ')), opening, closing, fee:Number.isFinite(fee) ? fee : closing - opening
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
    const sections = {
      holdings:['Остатки','Приобретение','Оценка, сумма'],
      sales:['Реализации','Себестоимость','Сумма реализации'],
      payments:['Купоны и дивиденды','Сумма выплаты'],
      repos:['РЕПО','Открытие','Закрытие']
    };
    const amounts = {holdings:['cost','value'],sales:['cost','proceeds'],payments:['amount'],repos:['opening','closing']};
    const keys = Object.keys(sections), drafts = new Map(), tabs = {};
    let active = 'holdings', data, lists;
    const all = dialog.querySelector('#all61');
    const reset = dialog.querySelector('#reset61');
    const msg = dialog.querySelector('#notice61');
    const make = (tag, parent, text) => {
      const el=document.createElement(tag);
      if(text!=null) el.textContent=text;
      parent.append(el);
      return el;
    };
    for(const k of keys){
      const tab=tabs[k]=make('button',dialog.querySelector('#counts61'));
      tab.type='button'; tab.className='btn'; tab.dataset.section=k;
      tab.onclick=()=>{active=k; draw();};
    }
    const fxRows=['sales','payments','repos'];
    const rates=Object.create(null);
    let loadingFX=false;
    function equivalent(k,{r,edit,init}){
      const code=d.key(edit.ccy);
      const [a,b]=amounts[k].map(f=>d.num(edit[f]));
      const raw=amounts[k].some(f=>edit[f]!==init[f])?(k==='payments'?a:b-a):
        k==='sales'?r.profit:k==='repos'?r.fee:r.amount;
      const pair=rates[r.date]?.[code];
      const [price,units]=Array.isArray(pair)?pair:[];
      const ok=Number.isFinite(price)&&price>0&&Number.isInteger(units)&&units>0;
      const quote=ok?'НБРК · '+number(price,2,6)+' ₸ за '+units+' '+code:'';
      if(code==='KZT') return {text:number(raw),note:'KZT · 1 к 1'};
      if(edit.manual && edit.kzt.trim()) return {text:edit.kzt,note:'Вручную',manual:true};
      if(ok && Number.isFinite(raw)){
        const value=Number((raw*price/units).toPrecision(15));
        return {text:number(value),note:quote};
      }
      return {text:edit.kzt,note:edit.kzt?'Из Excel':loadingFX?'Загрузка…':ok?'Нет суммы':'Нет курса',missing:!edit.kzt};
    }
    async function prepareFX(){
      if(!d.allMarkets) return;
      const dates=[...d.movements.filter(m=>m.entry.realizes),...d.payouts,...d.repos].map(r=>r.date).filter(Boolean);
      const parts=new Set(dates.map(date=>date>'2026-12-21'?'daily':date>='2021-01-01'?2021:date>='2015-01-01'?2015:null).filter(Boolean));
      archives.delete('daily');
      loadingFX=true;
      submit.disabled=true;
      submit.textContent='Загрузка курсов…';
      await Promise.allSettled([...parts].map(async part=>Object.assign(rates,await loadQuotes(part))));
      loadingFX=false;
      submit.disabled=false;
      submit.textContent='Скачать PDF';
      if(dialog.open){
        box.querySelectorAll('.fx-cell').forEach(cell=>cell.refresh());
        counts();
      }
    }
    function counts(){
      const missing=lists.payments.filter(x=>x.edit.on&&!x.edit.market).length;
      const notes=[...data.warnings].filter(t=>!t.startsWith('Выплаты без рынка'));
      if(missing) notes.push('Выбрано выплат без рынка: '+missing+'. В PDF площадка останется пустой.');
      if(active==='holdings') notes.push('Укажите оценку всей позиции в валюте приобретения.');
      if(d.allMarkets){
        const n=fxRows.reduce((sum,k)=>sum+lists[k].filter(x=>x.edit.on&&equivalent(k,x).missing).length,0);
        if(loadingFX) notes.push('Загружаются курсы НБРК…');
        else if(n) notes.push('Без эквивалента в тенге: '+n+'. Проверьте валюту и сумму или введите эквивалент вручную.');
      }
      msg.textContent=notes.join(' ');
      for(const k of keys){
        const n=lists[k].filter(x=>x.edit.on).length;
        tabs[k].textContent=sections[k][0]+' · '+n+'/'+lists[k].length;
        tabs[k].setAttribute('aria-pressed',String(active===k));
        if(active===k){
          all.checked=n>0 && n===lists[k].length;
          all.indeterminate=n>0 && n<lists[k].length;
          all.disabled=reset.disabled=!lists[k].length;
          dialog.querySelector('#empty61').hidden=!!n;
        }
      }
    }
    function render(){
      const from=fields.from.value,to=fields.to.value;
      fields.to.min=from;
      data=report(d,from,to);
      lists={};
      for(const k of keys){
        lists[k]=data[k].map((r,i)=>{
          const key=k==='holdings' ? to+'|'+i+'|'+r.isin : r.source61 || r.entry || r;
          const init={on:true,market:r.market||'',ccy:r.ccy||''};
          if(k==='holdings') init.ticker=d.ticker(r.name);
          for(const field of amounts[k]) init[field]=number(r[field]);
          if(d.allMarkets && k!=='holdings') {init.kzt=number(r.kzt);init.manual=false;}
          if(!drafts.has(key)) drafts.set(key,{...init});
          return {r,init,edit:drafts.get(key)};
        });
      }

      draw();
    }
    function draw(){
      error.textContent='';
      box.replaceChildren();
      box.scrollTop=box.scrollLeft=0;
      counts();
      const k=active;
      box.dataset.section=k;
      if(!lists[k].length) return;
      const title=make('div',box);
      title.className='row titles';
      for(const label of ['PDF',k==='holdings'?'ISIN / тикер / количество':'Дата / инструмент','Рынок','Валюта',...sections[k].slice(1),...(d.allMarkets && k!=="holdings"?["Эквивалент, ₸"]:[])]) make('span',title,label);
      for(const {r,edit,init} of lists[k]){
        const row=make('div',box);row.className='row';
        const check=make('input',row);check.type='checkbox';check.checked=edit.on;
        const label=make('div',row);
        const name=r.isin||r.name||'Без названия';
        check.setAttribute('aria-label','Включить в PDF '+name+' '+showDate(r.date));
        make('b',label,(r.date?showDate(r.date)+' · ':'')+name);
        let ticker;
        if(k==='holdings'){
          const line=make('div',label);
          line.className='ticker-line';
          ticker=make('input',line);
          ticker.setAttribute('aria-label','Тикер '+name);
          ticker.placeholder='Тикер';
          ticker.maxLength=80;
          ticker.spellcheck=false;
          ticker.value=edit.ticker;
          ticker.oninput=()=>{edit.ticker=ticker.value;error.textContent='';};
          make('small',line,[number(r.qty,0,10),r.suggested?'по выплатам':''].filter(Boolean).join(' · '));
        } else make('small',label,[r.isin && d.ticker(r.name),r.action,number(r.qty,0,10),r.suggested?'по выплатам':''].filter(Boolean).join(' · '));
        label.title=r.name||'';
        const market=make('select',row);market.setAttribute('aria-label','Рынок');
        for(const code of new Set(['','KASE','AIX','OTC',...(d.allMarkets?['US','LN','HK','NYSE','NASDAQ','INTL']:[]),init.market])) market.add(new Option(code||'—',code));
        market.add(new Option('Пропуск','skip'));
        market.value=edit.on?edit.market:'skip';
        const controls=[];
        for(const [j,field] of ['ccy',...amounts[k]].entries()){
          const el=make('input',row);controls.push(el);
          el.setAttribute('aria-label',j===0?'Валюта':k==='holdings'?(j===1?'Сумма приобретения':'Оценочная стоимость'):sections[k][j]);
          el.value=edit[field];el.placeholder='—';
          if(!j) el.maxLength=3;else el.inputMode='decimal';
          el.oninput=()=>{edit[field]=el.value;error.textContent='';};
        }
        if(d.allMarkets && k!=='holdings'){
          const cell=make('div',row);cell.className='fx-cell';
          const tenge=make('input',cell);controls.push(tenge);
          const note=make('small',cell);
          tenge.setAttribute('aria-label','Эквивалент в тенге');tenge.inputMode='decimal';tenge.placeholder='Введите ₸';
          const refresh=cell.refresh=()=>{
            const fx=equivalent(k,{r,edit,init});
            tenge.readOnly=d.key(edit.ccy)==='KZT';
            if(document.activeElement!==tenge) tenge.value=fx.text;
            note.textContent=fx.note;
            note.title='Дата операции '+showDate(r.date);
          };
          controls.slice(0,-1).forEach(el=>el.addEventListener('input',()=>{edit.kzt='';edit.manual=false;refresh();counts();}));
          tenge.oninput=()=>{edit.kzt=tenge.value;edit.manual=true;refresh();counts();};
          tenge.onblur=refresh;
          refresh();
        }
        function sync(){
          if(ticker) ticker.disabled=!edit.on;
          check.checked=edit.on;
          market.value=edit.on?edit.market:'skip';
          row.classList.toggle('omitted',!edit.on);
          for(const el of controls) el.disabled=!edit.on;
        }
        check.onchange=()=>{edit.on=check.checked;sync();counts();};
        market.onchange=()=>{
          edit.on=market.value!=='skip';
          if(edit.on) edit.market=market.value;
          sync();counts();
        };
        sync();
      }
    }
    all.onchange=()=>{for(const x of lists[active]) x.edit.on=all.checked;draw();};
    reset.onclick=()=>{for(const x of lists[active]) Object.assign(x.edit,x.init);draw();};
    fields.from.onchange=fields.to.onchange=render;
    render();
    dialog.onclose = () => dialog.remove();
    cancel.onclick = () => dialog.close();
    dialog.oncancel = event => { if (submit.disabled) event.preventDefault(); };
    form.onsubmit = async event => {
      event.preventDefault();
      error.textContent='';
      if(loadingFX) return;
      const snapshot={};
      for(const k of keys){
        snapshot[k]=[];
        for(const [i,{r,edit,init}] of lists[k].entries()){
          if(!edit.on) continue;
          const changed=f=>edit[f]!==init[f];
          const fail=(text,index)=>{
            active=k;draw();
            error.textContent=text+' · '+(r.isin||r.name||'строка '+(i+1));
            box.children[i+1].querySelectorAll('input:not(.ticker-line input)')[index].focus();
          };
          const out={...r,market:edit.market,ccy:d.key(edit.ccy)};
          if(k==='holdings' && edit.ticker.trim()!==init.ticker){
            const name=String(r.name??'').trim();
            const separator=name.indexOf(',');
            const description=separator>=0?name.slice(separator+1).trim():'';
            out.name=[edit.ticker.trim(),description].filter(Boolean).join(', ');
          }
          const money=amounts[k];
          for(const [j,f] of money.entries()){
            if(!changed(f)) continue;
            out[f]=d.num(edit[f]);
            if(edit[f].trim() && (!Number.isFinite(out[f]) || (k!=='payments' && out[f]<0))) return fail('Проверьте сумму',j+2);
          }
          if((out.ccy && !validCcy(out.ccy)) || (!out.ccy && (k==='holdings'||changed('ccy')||money.some(changed)) && money.some(f=>Number.isFinite(out[f])))) return fail('Укажите трёхбуквенный код валюты',1);
          if(init.ccy && out.ccy!==init.ccy && money.some(f=>Number.isFinite(r[f])&&!changed(f))){
            if(!window.confirm('Валюта изменена с '+init.ccy+' на '+out.ccy+' для '+(r.isin||r.name)+'. Суммы не конвертировались. Подтвердить исправление кода валюты?')) return fail('Проверьте валюту и суммы',1);
          }
          if(money.some(changed)){
            if(k==='sales') out.profit=out.proceeds-out.cost;
            if(k==='repos') out.fee=out.closing-out.opening;
          }
          if(d.allMarkets && k!=='holdings'){
            const raw=k==='sales'?out.profit:k==='repos'?out.fee:out.amount;
            out.kzt=d.num(equivalent(k,{r,edit,init}).text);
            if(out.ccy!=='KZT' && edit.manual && edit.kzt.trim() && !Number.isFinite(out.kzt)) return fail('Проверьте эквивалент в тенге',money.length+2);
          }
          snapshot[k].push(out);
        }
      }
      const from = fields.from.value, to = fields.to.value;
      const details = {from,to,client:fields.client.value.trim(),account:fields.account.value.trim(),id:fields.identifier.value.trim()};
      submit.disabled = cancel.disabled = true;
      submit.textContent = 'Формирование…';
      try {
        const [font,pdf] = await Promise.all([d.allMarkets?marketFonts():reportFonts(),engine()]);
        const doc = (d.allMarkets?marketsPDF:document61)(snapshot,details);
        doc.defaultStyle.font = font.family;
        await new Promise((resolve,reject) => {
          const timer = setTimeout(()=>reject(new Error('PDF не сформирован. Повторите попытку.')),60000);
          pdf.createPdf(doc, undefined, font.fonts, font.vfs).getBlob(blob => {
            clearTimeout(timer);
            if (!dialog.open) return resolve();
            const a = document.createElement('a');
            a.download = (d.allMarkets?'Фин рез Все рынки - ':'Фин рез РК - Форма 61 - ') + from + ' - ' + to + '.pdf';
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
    prepareFX();
  };
  let roboto;
  async function marketFonts(){
    await engine();
    if(!roboto) roboto=load('vfs_fonts.js','pv+tpy6KGI5sKXJDf7oGPdvyVNKYXfAmDYpZ3r3PNP0d13PJQ6YMiiAEndd5sU15')
      .catch(e=>{roboto=null;throw e});
    await roboto;
    return {family:'Roboto',fonts:{Roboto:{normal:'Roboto-Regular.ttf',bold:'Roboto-Medium.ttf'}},vfs:window.vfs};
  }
  function marketsPDF({holdings,sales,payments,repos},{from,to,client,id,account}){
    const green='#00755d';
    const stamp=new Intl.DateTimeFormat('ru-RU',{timeZone:'Asia/Almaty',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}).format(new Date()).replace(',','');
    const title='Отчет о финансовых результатах по операциям с ценными бумагами (все рынки) без учета брокерской комиссии';
    const content=[
      {image:brand,width:110,margin:[20,0,0,3]},
      {text:title,fontSize:8.5,bold:true,alignment:'center',margin:[0,0,0,10]},
      {layout:'noBorders',margin:[0,0,0,6],fontSize:8.3,table:{widths:[195,'*'],body:[
        ['ФИО:',client],['ИИН:',id],['Брокерский счёт:',account],['Отчётный период:','с  '+showDate(from)+'  по  '+showDate(to)],['Дата формирования отчета:',stamp]
      ].map(([label,v],i)=>[{text:label,alignment:'right',margin:[0,4,8,4]},{text:v,bold:true,color:i?'#111111':green,margin:[0,4,0,4]}])}}
    ];
    function section(text,labels,weights,rows,right,left){
      const n=labels.length, sum=weights.reduce((a,b)=>a+b);
      const span=(value)=>[Object.assign({colSpan:n},value),...labels.slice(1).map(()=>({}))];
      const body=[span({text,bold:true,color:green,fontSize:8.6,margin:[0,6,0,2]}),
        labels.map((v,i)=>({text:v,alignment:i===labels.indexOf('Наименование')?'left':'center',fillColor:'#e5e5e5',bold:true,margin:[0,3,0,3]}))];
      rows.forEach((row,index)=>body.push([index+1,...row].map((v,j)=>({text:String(v??''),alignment:right.includes(j)?'right':left.includes(j)?'left':'center'}))));
      if(!rows.length)body.push(span({text:'Нет данных',alignment:'center'}));
      content.push({fontSize:6.15,table:{headerRows:2,keepWithHeaderRows:Math.max(1,Math.min(4,rows.length)),dontBreakRows:true,widths:weights.map(x=>(785-5*n)*x/sum),body},
        layout:{hLineWidth:i=>i?0.8:0,vLineWidth:()=>0.8,hLineColor:()=>'#cbcbcb',vLineColor:()=>'#cbcbcb',
        paddingLeft:()=>2,paddingRight:()=>2,paddingTop:()=>4,paddingBottom:()=>4}});
      body[0][0].border=[false,false,false,true];
    }
    const country='Код страны регистрации эмитента',date='Дата транзакции',ccy='Код валюты',qty='Количество',market='Наименование рынка',cost='Стоимость приобретения';
    const q=x=>number(x,0,10);
    section('Остаток финансовых инструментов на конец периода',
      ['№','Наименование','ISIN ЦБ','Биржа',country,'Количество ЦБ',ccy,cost,'Рыночная стоимость на конец отчётного периода.','Разница'],
      [22,224,68,41,61,58,39,89,98,80],
      holdings.map(r=>[r.name,r.isin,r.market,r.country,q(r.qty),r.ccy,number(r.cost),number(r.value),number(r.value-r.cost)]),[5,7,8,9],[1]);
    section('Отчет о финансовых результатах по операциям с ценными бумагами',
      ['№',date,'Наименование',qty,'Цена реализации',ccy,'Тип операции',market,'Тип актива','ISIN',country,cost,'Стоимость реализации','Прибыль / Убыток','Прибыль / Убыток эквивалент в тенге'],
      [18,48,98,44,53,33,68,48,68,62,54,61,61,54,65],
      sales.map(r=>[showDate(r.date),r.name,q(r.qty),number(r.price,6,10),r.ccy,r.action,r.market,r.type,r.isin,r.country,number(r.cost),number(r.proceeds),number(r.profit),number(r.kzt)]),[3,4,11,12,13,14],[2,6,8]);
    section('Денежные выплаты по ценным бумагам (купоны и дивиденды)',
      ['№',date,'Наименование',qty,ccy,'Тип операции',market,'Тип актива','ISIN',country,'Сумма','Сумма эквивалент в тенге'],
      [21,51,145,67,48,85,60,88,70,66,67,75],
      payments.map(r=>[showDate(r.date),r.name,q(r.qty),r.ccy,r.action,r.market,r.type,r.isin,r.country,number(r.amount),number(r.kzt)]),[3,10,11],[2,5,7]);
    section('Отчет по операциям РЕПО',
      ['№',date,'Наименование',qty,ccy,market,country,'Объём открытия','Объём закрытия','Вознаграждение','Вознаграждение эквивалент в тенге'],
      [24,60,161,63,49,66,74,82,82,79,85],
      repos.map(r=>[showDate(r.date),r.name,q(r.qty),r.ccy,r.market,r.country,number(r.opening),number(r.closing),number(r.fee),number(r.kzt)]),[3,7,8,9,10],[2]);
    content.push({unbreakable:true,margin:[8,20,8,0],fontSize:8,stack:[
      {text:'Примечания к отчету',bold:true,margin:[0,0,0,16]},
      {text:'Настоящий отчет сформирован на основании данных учетных систем Компании и содержит информацию об операциях с ценными бумагами за указанный отчетный период.'},
      {text:'Финансовый результат по операциям реализации ценных бумаг определяется как разница между стоимостью реализации и стоимостью приобретения ценных бумаг. При расчете себестоимости реализованных ценных бумаг применяется метод FIFO (First In, First Out).',margin:[0,10,0,10]},
      {text:'Информация, представленная в отчете, носит информационный характер и не является налоговой декларацией. Налоговые обязательства определяются в соответствии с законодательством Республики Казахстан.'}
    ]});
    return {info:{title},pageSize:'A4',pageOrientation:'landscape',pageMargins:[28,28,28,28],defaultStyle:{font:'Roboto'},content};
  }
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
