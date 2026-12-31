
'use strict';const test=require('node:test');const assert=require('node:assert');const C=require('../src/core.js');
test('money in cents, no float drift',()=>{
 assert.strictEqual(C.toCents('0.80'),80);assert.strictEqual(C.toCents('4,50'),450);
 assert.strictEqual(C.fmtMoney(12345),'123.45');assert.strictEqual(C.fmtMoney(-5),'-0.05');
 const d=C.sampleData();assert.strictEqual(C.summarize(d.items).valueCents,BigInt(120*80+18*450+64*325));});
test('movements never go negative',()=>{
 const item=C.cleanItem({name:'A',qty:5},new Set());
 assert.strictEqual(C.applyMovement(item,-6).ok,false);assert.strictEqual(item.qty,5);
 assert.strictEqual(C.applyMovement(item,0).ok,false);
 const r=C.applyMovement(item,-5,'sale');assert.strictEqual(r.ok,true);assert.strictEqual(item.qty,0);
 assert.strictEqual(r.move.delta,-5);});
test('low stock, search, sort',()=>{
 const d=C.sampleData();const s=C.summarize(d.items);
 assert.strictEqual(s.low,1);assert.strictEqual(s.out,0);
 assert.strictEqual(C.search(d.items,'shelf a').length,2);
 assert.strictEqual(C.search(d.items,'','',true).length,1);
 assert.strictEqual(C.search(d.items,'','','','qty')[0].qty,18);
 assert.deepStrictEqual(C.categories(d.items),['Electronics','Packaging']);});
test('CSV round trip with quotes, commas, formula guard',()=>{
 const items=[C.cleanItem({sku:'=EVIL',name:'Box, "large"',category:'Pack',location:'A1',qty:3,reorder:1,unit:'pcs',price:'1.20'},new Set())];
 const csv=C.toCsv(items);assert.match(csv,/'=EVIL/);
 const back=C.parseCsv(csv);assert.strictEqual(back[0].name,'Box, "large"');
 assert.strictEqual(back[0].qty,3);assert.strictEqual(back[0].priceCents,120);
 assert.throws(()=>C.parseCsv('a,b\n1,2'),/name and qty/);
 assert.throws(()=>C.parseCsv('name,qty\n"open,3'),/unterminated/);});
test('sanitize caps and duplicate ids',()=>{
 const d=C.sanitizeData({items:[{id:'x',name:'A',qty:-4},{id:'x',name:'B'}],moves:[{itemId:'x',delta:2}]});
 assert.notStrictEqual(d.items[0].id,d.items[1].id);assert.strictEqual(d.items[0].qty,0);
 assert.strictEqual(d.moves.length,1);
 assert.throws(()=>C.parseImport('nope'),/not valid JSON/);
 assert.throws(()=>C.sanitizeData({items:new Array(10001).fill({name:'x'})}),/Too many/);});

test('regression: exact cents, movement cap, BigInt valuation',()=>{
 assert.strictEqual(C.toCents('1.005'),101);assert.strictEqual(C.toCents('2.675'),268);
 assert.ok(Number.isNaN(C.toCents('abc')));assert.ok(Number.isNaN(C.toCents('1,234.56')));
 const item={id:'a',name:'x',qty:1000000000,unit:'pcs'};
 assert.strictEqual(C.applyMovement(item,1).ok,false);assert.strictEqual(item.qty,1000000000);
 const s=C.summarize([{qty:1000000000,priceCents:100000000000,reorder:0}]);
 assert.strictEqual(s.valueCents,1000000000n*100000000000n);
 assert.strictEqual(C.fmtMoney(s.valueCents),'1000000000000000000.00');});
test('regression: CSV import refuses bad numbers and duplicate SKUs',()=>{
 assert.throws(()=>C.parseCsv('name,qty\nA,notnum'),/whole number/);
 assert.throws(()=>C.parseCsv('name,qty\nA,-3'),/whole number/);
 assert.throws(()=>C.parseCsv('name,qty\nA,2.9'),/whole number/);
 assert.throws(()=>C.parseCsv('name,qty,sku\nA,1,S1\nB,1,s1'),/duplicate SKU/);
 assert.throws(()=>C.parseCsv('name,qty,price\nA,1,-5'),/price/);
 assert.throws(()=>C.parseImport(JSON.stringify({items:[{name:'A',sku:'S'},{name:'B',sku:'s'}]})),/Duplicate SKU/);});
