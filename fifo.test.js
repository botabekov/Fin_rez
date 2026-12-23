'use strict';
require('./fifo.js');
const assert=require('node:assert/strict');
const {analyze}=FinFIFO;
const a='KZTEST000001',b='KZTEST000002';
const h=['Дата','ISIN ЦБ','Количество ЦБ','Цена','Операция','Код валюты','Наименование','ID исполнения','ID события','Коэффициент конвертации','Время'];
const day=n=>'2025-01-'+String(n).padStart(2,'0');
const row=(q,p,n=1,id=a,op=q>0?'Покупка':'Продажа',cur='KZT',name='A',exec='',ev='',factor='',time='')=>[typeof n==='number'?day(n):n,id,q,p,op,cur,name,exec,ev,factor,time];
const split=(q,n=2,ev='s')=>row(q,1,n,a,'Сплит','KZT','A','',ev);
const sheet=(kind,h,rows,asof='')=>({kind,h,asof,rows:rows.map((v,i)=>({line:i+2,v}))});
const run=(rows,from='',to='',more=[])=>analyze([sheet(0,h,rows),...more],from,to);
const last=rows=>run(rows).results.get(rows.length+1);
const report=(m,name)=>m.reports.find(r=>r.name===name).rows.slice(1);
const buy=row(10,100),sell=row(-10,150,4);
assert.equal(last([row(1000,10),split(-1000),split(100),row(-100,120,3)]).profit,2000);
assert.equal(last([buy,row(1,50,2,b),sell]).profit,500);
assert.equal(run([sell,buy]).results.get(2).profit,500);
assert.equal(last([buy,row(-10,150,2,a,'Продажа','KZT','C')]).profit,500);
const deficit=run([buy,row(-15,150,2)]);
assert.match(report(deficit,'КГД - операции')[1].at(-1),/5 шт/);
assert.equal(report(deficit,'Продажи').length,0);
assert.match(last([buy,row(-10,2,2,a,'Продажа','USD')]).reason,/пересчёт/);
for(const p of ['',0])assert.equal(last([row(10,p,1,a,'Покупка','KZT','A','','',1),sell]).profit,'');
assert.equal(last([row(10,1),sell]).profit,1490);
const m=run([buy,split(-10),row(1,2,2,b),split(100),row(-4,12,4)],day(3));
assert.deepEqual(report(m,'КГД - начало периода')[0].slice(4,7),[100,10,1000]);
assert.equal(m.books.get(a).qty,96);
assert.equal(m.books.get(a).cost,960);
assert.equal(last([buy,split(-10),split(10000),row(-10000,0.15,3)]).profit,500);
assert.equal(last([buy,split(-10),split(100),split(-100,3,'t'),split(10,3,'t'),sell]).profit,500);
assert.equal(last([buy,split(-10),split(100),split(100),sell]).profit,'');
assert.equal(last([row(5,100),row(5,200),split(-10),split(1),row(-.75,2000,3)]).profit,500);
assert.equal(last([row(10,0),row(-10,100,2),row(10,100,3),sell]).profit,500);
const duplicate=row(-10,150,4,a,'Продажа','KZT','A','exec');
assert.equal(report(run([row(20,100),duplicate,duplicate]),'Продажи').length,0);
assert.equal(last([buy,row(-10,150,2,a,'Перевод')]).profit,'');
const other=[sheet(1,['Дата','Сумма','Тип операции','Код валюты'],[['2024-12-31',40,'Дивиденды','KZT'],[day(1),20,'Дивиденды','KZT'],[day(31),30,'Купон','KZT']]),sheet(2,['Дата','Объем открытия','Объем закрытия','Код валюты'],[[day(1),1000,'','KZT'],[day(1),1000,1030,'KZT']]),sheet(3,['ISIN','Количество'],[[a,4]],day(31))];
for(const to of [day(31),'','2025-12-31']){
 const model=run([row(10,100,'2024-12-31'),row(-4,110,1),row(-2,120,31,a,'Погашение')],day(1),to,other);
 assert.deepEqual(report(model,'Сводный лист')[0],['KZT',40,20,30,40,30,0]);
 assert.equal(report(model,'КГД - данные для сверки')[0][5],to===day(31)?400:'');
 assert.deepEqual(report(model,'Партии FIFO').map(r=>r.at(-1)),[400,200]);
 assert.ok(model.issues.some(i=>i.msg.includes('закрытии')));
}
assert.throws(()=>analyze([{...sheet(0,h,[buy]),account:'1'},{...other[0],account:'2'}]),/счет/);
let seed=78,sales=0;
function random(n){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(seed/4294967296*n)}
for(let i=0;i<1000;i++){
 const queue=[],rows=[],profits=[];
 for(let n=1;n<=25;n++){
  const price=random(1000)+1;
  if(queue.length&&random(2)){
   const q=random(queue.length)+1;
   profits.push([n+1,q*price-queue.splice(0,q).reduce((a,b)=>a+b,0)]);
   rows.push(row(-q,price,n));sales++;
  }else{
   const q=random(20)+1;
   queue.push(...Array(q).fill(price));rows.push(row(q,price,n));
  }
 }
 const model=run(rows);
 for(const [line,expected] of profits)assert.equal(model.results.get(line).profit,expected);
 assert.equal(model.books.get(a).cost,queue.reduce((a,b)=>a+b,0));
}
console.log('PASS 1000 histories, 25000 movements, '+sales+' sales');
