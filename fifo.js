(()=>{
'use strict';
const names=['Движение ФИ','Дивиденды','РЕПО','Остатки ЦБ'], titles=['Исходные данные','Проверка','Расчёт FIFO','Отчёты'];
const norm=x=>String(x??'').trim().toLowerCase().replace(/ё/g,'е').replace(/\s+/g,' ').replace(/:$/,'');
const patterns={isin:/^isin\b/,qty:/^(количество|кол[. -]?во|остаток)( |,|$|\()/,date:/^дата (торговой операции|транзакции|операции|зачисления|закрытия|сделки)$|^дата$/,price:/^цена \(с учетом нкд для облигаций\)$|^цена$|^цена приобретения одной цб$/,cur:/^(код валюты|валюта)$/,op:/^(направление операции|вид операции|тип операции|операция)$/,amount:/^сумма( в валюте)?$/,open:/^(объем|сумма) открытия/,close:/^(объем|сумма) закрытия/,name:/^наименование/,factor:/коэффициент конвертации/};
const fields=h=>Object.fromEntries(Object.entries(patterns).map(([k,re])=>[k,h.findIndex(x=>re.test(norm(x)))]));
const str=x=>String(x??'').trim(),upper=x=>str(x).toUpperCase(),num=x=>str(x)===''?NaN:Number(str(x).replace(/\s/g,'').replace(',','.')),round=x=>Math.round(x*1e9)/1e9;
function date(x){
 let s=str(x).replace(/^(\d{4}-\d\d-\d\d)[T ].*$/,'$1'),m=s.match(/^(\d\d?)[.\/-](\d\d?)[.\/-](\d{4})(?: .*)?$/);
 if(m)s=m[3]+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0');
 if(/^\d{5}(\.\d+)?$/.test(s)){let z=XLSX.SSF.parse_date_code(+s);if(z)s=[z.y,String(z.m).padStart(2,'0'),String(z.d).padStart(2,'0')].join('-')}
 if(!/^\d{4}-\d\d-\d\d$/.test(s))return '';
 let d=new Date(s);return isFinite(d)&&d.toISOString().startsWith(s)?s:''
}
function values(s,r){return r.v.map((x,j)=>r.edits?.[j]??x)}
// Quantities are accumulated as scaled integers to avoid cancellation on large conversions.
function sumQty(a,b){
 const scaled=v=>{let raw=Math.abs(v).toString();
 if(raw.includes('e'))raw=Math.abs(v).toFixed(9);
 let [w,f='']=raw.split('.');
 return (BigInt(w+f.padEnd(9,'0').slice(0,9))+(Number(f[9])>=5?1n:0n))*(v<0?-1n:1n)};
 const v=scaled(a)+scaled(b);return Number(v/1000000000n)+Number(v%1000000000n)/1e9
}
function seconds(value){
 const clock=str(value);
 return (clock.includes(':')?clock.split(':').reduce((t,n,i)=>t+Number(n)*[3600,60,1][i],0):Number(clock)*86400)||0;
}
function analyze(sheets,from='',to='',history=[]){
 const active=()=>names.map((_,k)=>sheets.find(s=>s.kind===k));
 const lines=new Map(),controls=new Map();
 const accounts=new Set(sheets.filter(s=>s.kind>=0).map(s=>str(s.account)).filter(Boolean));
 for(const s of sheets){
   if(s.kind<0)continue;
   const j=s.h.findIndex(h=>/^(номер (лицевого |брокерского )?счета|счет|account)$/.test(norm(h)));
   if(j>=0)for(const r of s.rows){const a=str(values(s,r)[j]);if(a)accounts.add(a)}
 }
 if(accounts.size>1)throw Error('В файле разные счета. Загрузите отдельную книгу для каждого счета.');
 if(from&&to&&from>to)throw Error('Начало периода позже окончания.');

 let redemptions=[],excluded=[],kgd=[],balanceSources=new Map(),opening=new Map(),seenCurrency=new Set();

 let issues=[],events=[],parts=[],positions=[],trades=[],recon=[],totals=new Map(),books=new Map(),balances=new Map(),blocked=new Set(),bad=new Map(),data=[],forms=active(),seen=new Map();
 function issue(x,msg,hard=true){
 let key=x.si+'-'+x.ri;
 if(!bad.has(key)||hard)bad.set(key,hard?'error':'warning');
 if(!x.k&&hard)controls.set(x.r.line,msg);issues.push({x,msg,hard});if(hard)blocked.add(x.k)
 }
 function add(cur,col,v){if(!totals.has(cur))totals.set(cur,[0,0,0,0,0,0]);let t=totals.get(cur);t[col]=sumQty(t[col],v)}
 for(let [k,s] of forms.entries()){
 if(!s)continue;
 let c=fields(s.h),si=sheets.indexOf(s);
 const explicit=s.h.findIndex(h=>norm(h)==='цена');
 if(explicit>=0)c.price=explicit;
 const direction=s.h.findIndex(h=>norm(h)==='направление операции');
 if(!k&&direction>=0)c.op=direction;
 data[k]=[['Строка Excel',...s.h,...(k===0?['Период','Стоимость FIFO','Выручка','Финрез','Остаток шт.','Стоимость остатка']:[])]];
 const col=re=>s.h.findIndex(h=>re.test(norm(h)));
 const exec=col(/^(id исполнения|номер исполнения|идентификатор исполнения|execution id)$/);
 const deal=exec>=0?exec:col(/^(номер сделки|id сделки|идентификатор сделки|идентификатор операции|номер транзакции)$/);
 const event=col(/^(id события|идентификатор события|номер события|id корпоративного события)$/);
 const orderNo=col(/^номер заказа$/), time=col(/^время/), seq=col(/^(последовательность( hs)?|порядковый номер операции|номер проводки)$/);
 const splits=new Map(),counts=new Map(),ordering=new Map();
 let list=s.rows.map((r,ri)=>{
 let v=Array.from(s.h,(_,j)=>r.edits?.[j]??r.v[j]??''),d=date(v[c.date]),id=upper(v[c.isin]),cur=upper(v[c.cur]);
 if(d)v[c.date]=d;
 for(let field of ['qty','price','amount','open','close'])if(c[field]>=0&&Number.isFinite(num(v[c[field]])))v[c[field]]=num(v[c[field]]);
 return {si,ri,k,r,v,d,id,cur,qty:num(v[c.qty]),price:num(v[c.price]),op:norm(v[c.op]),name:str(v[c.name])}
 });
 for(const x of list){
   const {id,d,v,op}=x;
   if(k!==3&&d&&to&&d>to)continue;
   const clock=str(v[time])||(+x.r.v[c.date]>20000?String(+x.r.v[c.date]%1):'')||str(x.r.v[c.date]).match(/\d{1,2}:\d\d(:\d\d)?/)?.[0]||'';
   x.time=seconds(clock);
   x.seq=num(v[seq])||0;
   x.split=/дробл|сплит|split/.test(op);
   x.uid=!x.split&&str(v[deal])?JSON.stringify([id,d,str(v[deal])]):'';
   if(x.uid)counts.set(x.uid,(counts.get(x.uid)||0)+1);
   if(k)continue;
   const stamp=JSON.stringify([id,d,x.time,x.seq]);
   if(ordering.has(stamp)&&!x.split)issue(x,'Проверьте последовательность HS. При неоднозначности цен расчёт может быть остановлен',false);
   const tied=ordering.get(stamp)||[];
   tied.push(x);ordering.set(stamp,tied);
   if(x.split){
     const key=JSON.stringify([id,d,str(v[event])||str(v[orderNo])]);
     if(!splits.has(key))splits.set(key,[]);
     splits.get(key).push(x);
   }
 }
 if(!k){
   // An Excel row number is not an execution sequence.
   for(const group of ordering.values()){
     if(group.length<2)continue;
     const buys=group.filter(x=>x.qty>0&&/покуп|buy|приобрет/.test(x.op));
     const exits=group.filter(x=>x.qty<0&&/продаж|sell|реализац|погаш|redemption|maturity/.test(x.op));
     if((buys.length&&exits.length)||new Set(buys.map(x=>x.price)).size>1||exits.length>1&&new Set(exits.map(x=>x.price)).size>1)
       for(const x of [...buys,...exits])x.ambiguous=true;
   }
   list.sort((x,y)=>x.d.localeCompare(y.d)||x.time-y.time||x.seq-y.seq||x.ri-y.ri);
   const previous=new Map();
   for(const x of list){x.prev=previous.get(x.id);previous.set(x.id,x)}
   for(const group of splits.values()){
     const debit=group.find(x=>x.qty<0),credit=group.find(x=>x.qty>0);
     if(group.length===2&&debit&&credit&&credit.prev===debit)debit.credit=credit;
   }
 }
 let snapped=false;
 function snapshot(){for(let [id,z] of opening){let b=books.get(id);Object.assign(z,{qty:b.qty,cur:b.cur,valid:b.valid,cost:b.cost})}snapped=true}
 for(let [order,x] of list.entries()){x.order=order;
 if(!k&&from&&x.d>=from&&!snapped)snapshot();
 let {id,cur,d,qty,price,op,r,v}=x;
 if(k!==3&&d&&((to&&d>to)||(from&&d<from&&k!==0)))continue;
 let prior=!!(from&&d&&d<from);
 let out=[r.line,...v];data[k].push(out);if(!k)lines.set(r.line,out);
 if(k!==3&&!d)issue(x,'Проверьте дату операции');
 if(k!==3&&!/^[A-Z]{3}$/.test(cur))issue(x,'Нет трёхбуквенного кода валюты');
 const duplicate=counts.get(x.uid)>1;
 if(duplicate)issue(x,'Повтор ID исполнения. Проверьте обе строки');
 let unique=deal>=0&&str(v[deal]);
 let key=k+JSON.stringify(unique?[id,d,unique]:v);
 let isCurrency=/^[A-Z]{3}$/.test(cur);
 let redemption=/погаш|redemption|maturity/.test(op)&&qty<0;
 let sale=/продаж|sell|реализац/.test(op)&&qty<0;
 let purchase=/покуп|buy|приобрет/.test(op)&&qty>0;
 let market=v[s.h.findIndex(h=>/^(рынок|наименование рынка|место заключения)/.test(norm(h)))]||'';
 
 if(!seen.has(key))seen.set(key,[]);
 seen.get(key).push({x,unique});
 if(k===1||k===2){
 let amount=k===1?num(v[c.amount]):num(v[c.close])-num(v[c.open]);
 if(duplicate)continue;
 if(k===2&&!Number.isFinite(num(v[c.close])))issue(x,"Нет данных о закрытии");else if(!Number.isFinite(amount))issue(x,'Нет суммы или объёма сделки');else if(isCurrency&&d)add(cur,k===2?2:/купон|coupon/.test(op)?4:/дивид|dividend/.test(op)?1:5,amount);continue
 }
 if(!/^[A-Z]{2}[A-Z0-9]{9}\d$/.test(id)){issue(x,'Некорректный или пустой ISIN');continue}
 if(!Number.isFinite(qty)||(!round(qty)&&k===0)){if(!k){let b=books.get(id)||{qty:0,cur,name:x.name};Object.assign(b,{valid:false,unresolved:true,last:x});books.set(id,b)}issue(x,'Проверьте количество ЦБ');continue}
 if(k===3){balanceSources.set(id,x);balances.set(id,sumQty(balances.get(id)||0,qty));continue}
 out.push(prior?'История':'Отчёт');
 if(!books.has(id)||(!books.get(id).qty&&!books.get(id).unresolved&&!x.paired))books.set(id,{lots:[],head:0,qty:0,cost:0,cur,name:x.name,valid:true,last:x});
 let b=books.get(id);b.last=x;if(x.name)b.name=x.name;
 if(x.ambiguous){
   issue(x,'Не определён порядок сделок. Укажите время или последовательность HS и пересчитайте FIFO');
   b.valid=false;b.unresolved=true
 }
 if(duplicate||!d){b.valid=false;b.unresolved=true}
 if(!b.valid&&!controls.has(r.line))issue(x,'Не подтверждена история FIFO');
 if(x.paired){out.push(b.cost,'','',b.qty,b.cost);continue}
 if(isCurrency){
 if(!/^[A-Z]{3}$/.test(b.cur))b.cur=cur;
 if(b.cur!==cur){if(!seenCurrency.has(id))issue(x,'Разные валюты одного ISIN. Требуется пересчёт');seenCurrency.add(id);b.valid=false}
 }
 if(!prior&&d&&(sale||purchase||redemption)&&!x.split){
 kgd.push([r.line,purchase?'B':'S',d,v[time]??'',id,'',isCurrency?cur:'',Math.abs(qty),price>0&&Number.isFinite(price)?price:'',price>0&&Number.isFinite(price)?Math.round((Math.abs(qty)*price+1e-9)*100)/100:'','','','','',market,redemption?'Погашение':op])
 }
 if(prior&&d){
 let z=opening.get(id)||{qty:0,market:new Set()};z.qty=sumQty(z.qty,qty);if(market)z.market.add(market);opening.set(id,z)
 }
 
 if(!d||!/^[A-Z]{3}$/.test(cur))b.valid=false;
 let split=/дробл|сплит|split/.test(op);
 if(split&&qty<0&&b.valid){
 let y=x.credit;
 const ratioCheck=y?.qty/b.qty;
 const consistent=y&&[x,y].every(t=>{
   const f=num(t.v[c.factor]);
   return !str(t.v[c.factor])||f===0||f===1||Math.abs(f-ratioCheck)<1e-9||Math.abs(f-1/ratioCheck)<1e-9;
 });
 if(consistent&&y.id===id&&y.cur===cur&&d===y.d&&y.qty>0&&Number.isFinite(y.qty)&&/дробл|сплит|split/.test(y.op)&&round(b.qty+qty)===0&&b.qty>0){
 let ratio=y.qty/b.qty;
 events.push([r.line,d,id,op,qty,ratio,''],[y.r.line,d,id,y.op,y.qty,ratio,round(b.cost/y.qty)]);
 let total=0;
 for(let i=b.head;i<b.lots.length;i++){let l=b.lots[i];const amount=l.left*l.price;l.left=i===b.lots.length-1?y.qty-total:l.left*ratio;total+=l.left;l.price=amount/l.left}
 out.push('','','',0,0);
 b.qty=y.qty;b.last=y;y.paired=true;
 issue(x,'Дробление: количество × '+round(ratio)+'. Стоимость партий сохранена. Сверьте коэффициент и округление',false);
 continue
 }
 }
 let special=/корп|дробл|сплит|конвер|обмен|реорган|spin.off|split|перевод|перенос|внешн|зачисление цб|пополнение/.test(op)||!['','0','1'].includes(str(v[c.factor]))&&num(v[c.factor])!==1;
 if(special){
 b.unresolved=true;
 events.push([r.line,d,id,op,qty,v[c.factor]??'',price||'']);
 issue(x,/перевод/.test(op)?'Для переноса стоимости нужны обе выписки и ID перевода. Используйте отдельную сверку переводов.':'Особая операция. Подтвердите перенос стоимости и тип операции перед расчётом');b.valid=false
 }
 if(qty>0&&/продаж|списан|sell/.test(op)||qty<0&&/покуп|зачисл|buy/.test(op)){issue(x,'Направление не соответствует знаку количества');b.valid=false}
 if(!special&&(!Number.isFinite(price)||price<=0)){issue(x,'Нет положительной цены. Коэффициент не заменяет цену');b.valid=false}
 if(price===1&&!redemption){
   const confirmed=purchase||sale;
   issue(x,confirmed?'Цена сделки равна 1. Проверьте основание':'Цена 1 без подтверждения сделки',!confirmed);
   if(!confirmed)b.valid=false;
 }
 if(qty<0&&!sale&&!redemption&&!special){issue(x,'Не подтверждена продажа. Уточните направление операции');b.valid=false}
 if(qty>0&&!/покуп|buy|приобрет/.test(op)&&!special)issue(x,'Проверьте основание поступления и цену',false);
 b.qty=sumQty(b.qty,qty);
 if(!b.valid){
 if(!controls.has(r.line))issue(x,'Не подтверждена история, цена или валюта');
 if(!prior&&(sale||redemption||purchase))excluded.push([r.line,id,d,op,controls.get(r.line)]);
 continue
 }
 if(qty>0){b.lots.push({left:qty,price,line:r.line,d});b.cost=round(b.cost+qty*price);out.push(round(qty*price),'','',b.qty,b.cost);continue}
 let left=round(-qty),cost=0,used=[];
 while(left>0&&b.head<b.lots.length){
 let l=b.lots[b.head],take=Math.min(left,l.left);
 cost+=take*l.price;used.push([id,cur,r.line,d,l.line,l.d,take,l.price,round(take*l.price)]);
 l.left-=take;left-=take;if(Math.abs(l.left)<1e-12)b.head++;if(Math.abs(left)<1e-12)left=0
 }
 if(round(left)>0){b.unresolved=true;if(!prior)excluded.push([r.line,id,d,op,'Не хватает прихода: '+left]);issue(x,'Недостаточно прихода: '+left+' шт. Нужна более ранняя история');b.valid=false;continue}
 cost=b.qty?round(cost):b.cost;
 b.cost=b.qty?round(b.cost-cost):0;
 if(used.length)used.at(-1)[8]=round(cost-used.slice(0,-1).reduce((sum,r)=>sum+r[8],0));
 let proceeds=round(-qty*price),profit=round(proceeds-cost);
 out.push(cost,proceeds,profit,b.qty,b.cost);
 if(!prior){parts.push(...used);(redemption?redemptions:trades).push([id,d,cur,-qty,proceeds,cost,profit,r.line]);add(cur,redemption?3:0,profit)}
 }
 if(!k&&!snapped)snapshot();
 }
 for(let group of seen.values())if(group.length>1){
 let {x,unique}=group[0];
 let lines=group.map(o=>o.x.r.line);
 issue(x,(unique?'Повтор идентификатора сделки':'Совпадение полей без ID сделки')+' · '+lines.length+' строк сохранены: '+lines.slice(0,12).join(', ')+(lines.length>12?'…':''),false);
 for(let {x} of group){let key=x.si+'-'+x.ri;if(!bad.has(key))bad.set(key,'warning')}
 }
 for(let [id,b] of books)if(b.qty!==0)positions.push([id,b.name,b.cur,b.qty,b.valid?b.cost:'',b.valid?round(b.cost/b.qty):'',b.valid?'Рассчитано':'Проверить']);
 if(forms[0]&&forms[3]){
 let mismatch=!to||!forms[3].asof||to!==forms[3].asof;
 for(let id of new Set([...balances.keys(),...books.keys()])){
 let a=books.get(id)?.qty??0,b=balances.get(id)??0,delta=sumQty(a,-b);
 recon.push([id,a,b,delta,mismatch?'Разные даты':delta?'Расхождение':'Совпадает']);
 if(delta&&!mismatch)issue(books.get(id)?.last||balanceSources.get(id),'Расхождение с остатком: '+delta+' шт.',false)
 }
 }
 let reports=[];
 function put(name,h,rows,partial=false){reports.push({name,rows:[h,...rows],partial,lock:false})}
 if(forms.slice(0,3).some(Boolean))put('Сводный лист',['Валюта','Продажи','Дивиденды','РЕПО','Погашения','Купоны','Прочие выплаты'],Array.from(totals,([cur,t])=>[cur,...t.map((v,i)=>forms[[0,1,2,0,1,1][i]]?v:'')]),[0,1,2].some(k=>blocked.has(k)));
 data.forEach((rows,k)=>{
 if(!k){
 rows[0].push('Контроль');
 let flags=new Map(issues.filter(o=>o.x.k===0&&o.hard).map(o=>[o.x.r.line,o.msg]));
 for(let row of rows.slice(1)){
 let done=row.length===rows[0].length-1;
 while(row.length<rows[0].length-1)row.push('');
 row.push(flags.get(row[0])||(done?'Рассчитано':'Нет расчёта FIFO'))
 }
 }
 reports.push({name:names[k],rows,partial:blocked.has(k),lock:false})
 });
 if(forms[0]){
 put('Продажи',['ISIN','Дата','Валюта','Кол-во','Выручка','Себестоимость','Финрез','Строка'],trades,blocked.has(0));
 put('Погашения',['ISIN','Дата','Валюта','Кол-во','Выплата','Себестоимость','Финрез','Строка'],redemptions,blocked.has(0));
 put('Исключено из расчёта',['Строка','ISIN','Дата','Операция','Причина'],excluded);
 put('Партии FIFO',['ISIN','Валюта','Строка расхода','Дата расхода','Строка прихода','Приход','Списано','Цена','Стоимость'],parts,blocked.has(0));
 put('Портфель',['ISIN','Наименование','Валюта','Остаток','Стоимость','Средняя цена FIFO за 1 ЦБ','Статус'],positions,blocked.has(0));
 put('Корпсобытия и переводы',['Строка','Дата','ISIN','Операция','Кол-во','Коэффициент','Цена'],events)
 }
 if(forms[0]&&forms[3]){
 put('КГД - данные для сверки',['Дата среза','ISIN','Количество по форме','Расчётное количество','Валюта','Стоимость FIFO','Цена за единицу','Контроль'],recon.map(([id,a,v,delta,status])=>{
 let b=books.get(id),ok=b?.valid&&a>0&&!delta&&status==='Совпадает'&&forms[3].asof&&forms[3].asof===to;
 return [forms[3].asof,id,v,a,b?.cur||'',ok?b.cost:'',ok?round(b.cost/a):'',ok?status:'Требуется проверка']
 }),blocked.has(0)||blocked.has(3));
 }
 if(forms[0]&&forms[3])put('Сверка',['ISIN','Движения','Остатки ЦБ','Разница','Статус'],recon);
 put('Замечания',['Уровень','Лист','Строка','ISIN','Описание'],issues.map(({x,hard,msg})=>[hard?'Ошибка':'Проверить',sheets[x.si].title,x.r.line,x.id,msg]));
 put('Журнал правок',['Время UTC','Лист','Строка','Поле','Было','Стало','Основание'],history.map(h=>[h.time,sheets[h.si].title,h.line,h.field,h.before,h.after,h.note]));
 if(forms[0]){
 
 put('КГД - операции',['№','Операция','Дата сделки','Время','ISIN','ИИН','Валюта','Количество','Цена из ФИ','Сумма','Поставка','Комиссия брокера','Валюта комиссии','НКД','Рынок','Тип','Строка ФИ','Контроль'],kgd.map(([line,...v],i)=>[i+1,...v,line,controls.get(line)||"Рассчитано"]),true);
 if(from)put('КГД - начало периода',['№','ISIN','ИИН','Валюта','Количество','Цена','Стоимость','Рынок из ФИ','Контроль'],Array.from(opening).filter(([id,z])=>z.qty!==0).map(([id,z],i)=>[i+1,id,'',z.cur||'',z.qty,z.valid&&z.qty>0?round(z.cost/z.qty):'',z.valid&&z.qty>0?z.cost:'',Array.from(z.market).join(', '),z.valid&&z.qty>0?'Расчёт FIFO':'Сверить партии']),true)
 }
 const results=new Map();
 for(const [line,row] of lines){
   const [cost='',proceeds='',profit='',qty='',balance='']=row.slice(forms[0].h.length+2);
   results.set(line,{cost,proceeds,profit,qty,balance,average:qty>0?balance/qty:'',reason:controls.get(line)||''});
 }
 return {reports,issues,bad,blocked,recon,excluded,books,results,opening}
}

globalThis.FinFIFO={analyze,fields,date,sumQty,seconds};
})();
