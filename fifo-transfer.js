// Local registry snapshot. Listing dates are never treated as booking dates.
window.FifoTransfer = (() => {
  const rules = [
    {isin:'NL0009805522', from:'NL_YNDX', to:'NBIS_KZ', start:'2026-09-02',
     title:'Yandex N.V. → Nebius Group N.V.', aliases:'YNDX NBIS ЯНДЕКС',
     history:'21.08.2024 · Nasdaq YNDX → NBIS. 02.09.2026 · Допуск NBIS_KZ на KASE Global. 16.09.2026 · Возобновление торгов в USD.',
     source:'https://kase.kz/ru/information/news/show/1575770'}
  ];
  const rateSource = 'https://nationalbank.kz/ru/exchangerates/ezhednevnye-oficialnye-rynochnye-kursy-valyut/report?beginDate=19.01.2023&endDate=19.01.2024&rates%5B%5D=5';
  const rates = {
  "2023-01-19": 464.34,
  "2023-01-20": 462.77,
  "2023-01-21": 462.55,
  "2023-01-22": 462.55,
  "2023-01-23": 462.55,
  "2023-01-24": 462.04,
  "2023-01-25": 461.88,
  "2023-01-26": 461.41,
  "2023-01-27": 461.37,
  "2023-01-28": 460.43,
  "2023-01-29": 460.43,
  "2023-01-30": 460.43,
  "2023-01-31": 459.92,
  "2023-02-01": 460.51,
  "2023-02-02": 460.87,
  "2023-02-03": 459.92,
  "2023-02-04": 458.69,
  "2023-02-05": 458.69,
  "2023-02-06": 458.69,
  "2023-02-07": 457.7,
  "2023-02-08": 456.98,
  "2023-02-09": 455.65,
  "2023-02-10": 452.39,
  "2023-02-11": 450.79,
  "2023-02-12": 450.79,
  "2023-02-13": 450.79,
  "2023-02-14": 452.43,
  "2023-02-15": 451.17,
  "2023-02-16": 447.29,
  "2023-02-17": 444.09,
  "2023-02-18": 444.23,
  "2023-02-19": 444.23,
  "2023-02-20": 444.23,
  "2023-02-21": 447.68,
  "2023-02-22": 445.65,
  "2023-02-23": 446.6,
  "2023-02-24": 449.22,
  "2023-02-25": 447.73,
  "2023-02-26": 447.73,
  "2023-02-27": 447.73,
  "2023-02-28": 449.14,
  "2023-03-01": 445.82,
  "2023-03-02": 442.11,
  "2023-03-03": 435.69,
  "2023-03-04": 431.08,
  "2023-03-05": 431.08,
  "2023-03-06": 431.08,
  "2023-03-07": 432.83,
  "2023-03-08": 438.57,
  "2023-03-09": 438.57,
  "2023-03-10": 441.12,
  "2023-03-11": 445.98,
  "2023-03-12": 445.98,
  "2023-03-13": 445.98,
  "2023-03-14": 456.66,
  "2023-03-15": 458.22
};
  const clean = v => String(v ?? '').trim().toUpperCase();
  const display = d => d.split('-').reverse().join('.');
  function iso(v) {
    const s = clean(v).split(/[ T]/)[0].replace(/^(\d\d)\.(\d\d)\.(\d{4})$/, '$3-$2-$1');
    return /^\d{4}-\d\d-\d\d$/.test(s) && Number.isFinite(Date.parse(s)) &&
      new Date(s).toISOString().startsWith(s) ? s : '';
  }
  const num = (v,n=2) => v == null ? '—' : v.toLocaleString('ru-RU',{minimumFractionDigits:n,maximumFractionDigits:n});
  const columns = ['Партия','Дата покупки','Заказ','Операция · модель','Тикер','Кол-во','Валюта','Цена FIFO','Курс ₸/$','Сумма партии','База партии, ₸','Остаток, шт.','Стоимость остатка'];
  const note = 'Модель 1:1 по остаткам FIFO. Дата проводки не подтверждена. В сделки и финансовый результат не входит.';
  const method = 'Расчётный эквивалент USD = цена покупки в KZT / курс НБК на дату покупки. Метод требует согласования. Комиссии отдельно.';
  const manual = new WeakMap();
  function project(rule, rows, custom={}) {
    const stop = warning => ({rule,warning,lines:[]});
    if (rows.some(r => r.ticker !== rule.from || r.currency !== 'KZT' || (r.market && r.market !== 'KASE')))
      return stop('Есть другая торговая линия, валюта или рынок. Сверьте движения с выпиской. Повторный перенос исключён.');
    const lots = [];
    if (rows.some(r=>!r.date || !Number.isFinite(r.qty) || !r.qty))
      return stop('Проверьте даты и количество по операциям.');
    for (const r of rows.slice().sort((a,b)=>a.date.localeCompare(b.date))) {
      if (r.qty>0 && /покуп|купл/i.test(r.op) && r.price>0 && Number.isFinite(r.price)) {
        lots.push({...r});
      } else if (r.qty<0 && /продаж|реализац/i.test(r.op)) {
        let left = -r.qty;
        while (left>1e-9 && lots.length) {
          const take = Math.min(left,lots[0].qty);
          lots[0].qty -= take;
          left -= take;
          if (lots[0].qty<1e-9) lots.shift();
        }
        if (left>1e-9) return stop('Для списания не хватает покупок. Проверьте полноту истории.');
      } else return stop('Проверьте цену и вид операции. При переводах или корпоративных действиях требуется сверка с выпиской.');
    }
    if (!lots.length) return null;
    const missing = [...new Set(lots.map(l=>l.date).filter(d=>!(rates[d] || custom[d])))];
    const qty = lots.reduce((s,l)=>s+l.qty,0);
    const cost = lots.reduce((s,l)=>s+l.qty*l.price,0);
    let remaining=cost, count=0, usd=0;
    const lines=[];
    lots.forEach(({date,order,qty:q,price},i)=>{
      const rate = rates[date] || custom[date] || null;
      const amount=q*price, unit=rate ? price/rate : null;
      remaining-=amount;
      count+=q;
      usd=rate && usd!=null ? usd+amount/rate : null;
      const key=[i+1,display(date),order];
      lines.push([...key,'Списание',rule.from,-q,'KZT',price,rate,amount,amount,i===lots.length-1?0:qty-count,i===lots.length-1?0:remaining]);
      lines.push([...key,'Зачисление',rule.to,q,'USD',unit,rate,rate?amount/rate:null,amount,count,usd]);
    });
    const entered = [...new Set(lots.filter(l=>!rates[l.date] && custom[l.date]).map(l=>display(l.date)))];
    return {rule,lines,missing,summary:qty+' шт. · '+num(cost)+' ₸ · '+num(usd,6)+' USD',
      sourceNote:entered.length?'Ручные курсы за '+entered.join(', '):''};
  }
  function collect(data, visible, read, cutoff) {
    if (!data?.length || !visible?.length) return [];
    if (!manual.has(data)) manual.set(data,{});
    const custom=manual.get(data);
    return rules.flatMap(rule=>{
      if (cutoff && cutoff<rule.start) return [];
      const match = r=>r.isin===rule.isin && r.ticker===rule.from;
      if (!visible.slice(1).some(row=>match(read(row)))) return [];
      const rows=data.slice(1).map(read).filter(r=>r.isin===rule.isin && (!cutoff || r.date<=cutoff));
      const model=project(rule,rows,custom);
      if (!model) return [];
      model.setRate=(d,v)=>{if(Number.isFinite(v)&&v>0) custom[d]=v};
      return [model];
    });
  }
  function panel(model, refresh) {
    const {rule,lines,missing,summary,warning,sourceNote}=model;
    const box=document.createElement('section');
    box.className='fifo-preview';
    const add=(el,tag,value)=>{
      const child=document.createElement(tag);
      child.textContent=value;
      el.append(child);
      return child;
    };
    add(box,'strong','Смена торговой линии · '+rule.from+' → '+rule.to+'   /   '+(summary||'Требуется сверка'));
    add(box,'p',rule.title+' · '+rule.isin+' · '+rule.history);
    add(box,'p',warning || note+' '+method);
    for(const [label,url] of [['KASE',rule.source],['Курсы НБК',rateSource]]) {
      const a=add(box,'a',label+' ↗');
      Object.assign(a,{href:url,target:'_blank',rel:'noopener noreferrer'});
    }
    if(warning) return box;
    if(sourceNote) add(box,'p',sourceNote);
    if(missing.length) {
      add(box,'p','Нет курса для части покупок. Укажите ₸ за 1 USD для текущего расчёта. Пустые суммы не равны нулю.');
      const inputs=missing.map(d=>{
        const label=add(box,'label',display(d)+' ');
        const input=add(label,'input','');
        input.inputMode='decimal';
        return [d,input];
      });
      const button=add(box,'button','Применить курсы');
      button.type='button';
      button.onclick=()=>{
        for(const [d,input] of inputs) {
          const v=Number(input.value.trim().replace(',','.'));
          if(!Number.isFinite(v)||v<=0){input.setCustomValidity('Укажите положительный курс');input.reportValidity();return;}
          input.setCustomValidity('');
          model.setRate(d,v);
        }
        refresh();
      };
    }
    const table=add(box,'table','');
    const tr=add(table.createTHead(),'tr','');
    columns.forEach(c=>add(tr,'th',c));
    const body=table.createTBody();
    lines.forEach(line=>{
      const row=add(body,'tr','');
      line.forEach((v,i)=>add(row,'td',v==null?'—': [7,9,12].includes(i)?num(v,line[6]==='USD'?6:2):[8,10].includes(i)?num(v):v));
    });
    return box;
  }
  function excel(book, models) {
    if(!models?.length) return;
    const sheet=book.addWorksheet('Перенос FIFO',{views:[{state:'frozen',ySplit:1}]});
    sheet.columns=[12,18,20,25,18,15,12,20,15,22,21,18,24].map(width=>({width}));
    function banner(text) {
      const row=sheet.addRow([text]);
      sheet.mergeCells(row.number,1,row.number,columns.length);
      row.height=28;
      row.getCell(1).alignment={wrapText:true,vertical:'middle'};
      row.getCell(1).font={bold:true,color:{argb:'FF124A65'}};
    }
    banner('МОДЕЛЬ · '+note);
    banner(method);
    for(const m of models) {
      banner(m.rule.isin+' · '+m.rule.from+' → '+m.rule.to+' · '+(m.summary||m.warning));
      if(!m.lines.length) continue;
      if(m.missing.length) banner('Нет курса за '+m.missing.map(display).join(', ')+'. Расчёт USD неполный.');
      if(m.sourceNote) banner(m.sourceNote);
      const header=sheet.addRow(columns);
      header.eachCell(c=>{c.font={bold:true,color:{argb:'FFFFFFFF'}};c.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF164B67'}};});
      for(const line of m.lines) {
        const row=sheet.addRow(line);
        row.eachCell((c,i)=>{
          if([8,10,13].includes(i)) c.numFmt=line[6]==='USD'?'#,##0.000000':'#,##0.00####';
          if([9,11].includes(i)) c.numFmt='#,##0.00####';
          if(line[6]==='USD') c.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FFE5F6F1'}};
        });
      }
    }
  }
  return {rules,iso,clean,collect,panel,excel,project};
})();
