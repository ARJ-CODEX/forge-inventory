
'use strict';
(function(root){
let seq=0;
function newId(){seq+=1;return 'i'+Date.now().toString(36)+seq.toString(36)+Math.floor(Math.random()*1e6).toString(36);}
function toCents(v){
 const s=String(v==null?'':v).trim().replace(',','.');
 const m=s.match(/^(-?)(\d+)(?:\.(\d+))?$/);if(!m)return NaN;
 const frac=(m[3]||'');let cents=BigInt(m[2])*100n+BigInt((frac+'00').slice(0,2)||'0');
 if(frac.length>2&&frac[2]>='5')cents+=1n;
 const n=Number(cents);return m[1]?-n:n;}
function fmtMoney(cents){
 if(typeof cents==='bigint'){const neg=cents<0n;const a=neg?-cents:cents;
  return (neg?'-':'')+(a/100n).toString()+'.'+String(a%100n).padStart(2,'0');}
 const neg=cents<0;const a=Math.abs(Math.round(cents));return (neg?'-':'')+Math.floor(a/100)+'.'+String(a%100).padStart(2,'0');}
function cleanItem(o,seen){
 if(!o||typeof o!=='object'||Array.isArray(o))throw new Error('Invalid item in import.');
 let id=typeof o.id==='string'&&o.id?o.id.slice(0,80):newId();if(seen&&seen.has(id))id=newId();if(seen)seen.add(id);
 const qty=Math.min(1000000000,Math.max(0,Math.round(Number(o.qty)||0)));
 const reorder=Math.min(1000000000,Math.max(0,Math.round(Number(o.reorder)||0)));
 return{id,sku:String(o.sku==null?'':o.sku).slice(0,80),name:String(o.name==null?'Untitled item':o.name).slice(0,200)||'Untitled item',
  category:String(o.category==null?'':o.category).slice(0,80),location:String(o.location==null?'':o.location).slice(0,120),
  qty,reorder,unit:String(o.unit==null?'pcs':o.unit).slice(0,30)||'pcs',
  priceCents:Math.min(100000000000,Math.max(0,Math.round(Number(o.priceCents!=null?o.priceCents:(isFinite(toCents(o.price))?toCents(o.price):0))||0)))};
}
function sanitizeData(input){
 const itemsIn=Array.isArray(input)?input:(input&&Array.isArray(input.items)?input.items:null);
 if(!itemsIn)throw new Error('Import must contain a list of items.');
 if(itemsIn.length>10000)throw new Error('Too many items (max 10000).');
 const seen=new Set();const items=itemsIn.map(o=>cleanItem(o,seen));
 let moves=[];
 if(input&&Array.isArray(input.moves)){
  moves=input.moves.slice(-5000).filter(m=>m&&typeof m==='object').map(m=>({
   id:String(m.id||newId()).slice(0,80),itemId:String(m.itemId||'').slice(0,80),
   name:String(m.name||'').slice(0,200),delta:Math.round(Number(m.delta)||0),
   reason:String(m.reason||'').slice(0,200),at:String(m.at||'').slice(0,40)}));}
 return{items,moves};
}
function parseImport(text){let data;try{data=JSON.parse(text);}catch(_){throw new Error('That file is not valid JSON.');}
 const out=sanitizeData(data);const seenSku=new Set();
 for(const i of out.items){const k=i.sku.trim().toLowerCase();if(!k)continue;
  if(seenSku.has(k))throw new Error('Duplicate SKU in import: '+i.sku+'. Import refused.');
  seenSku.add(k);}
 return out;}
function applyMovement(item,delta,reason){
 const d=Math.round(Number(delta)||0);
 if(!item)return{ok:false,error:'Select an item first.'};
 if(d===0)return{ok:false,error:'Enter a non-zero quantity change.'};
 if(item.qty+d<0)return{ok:false,error:'Not enough stock: only '+item.qty+' '+item.unit+' available.'};
 if(item.qty+d>1000000000)return{ok:false,error:'Stock would exceed the maximum of 1000000000 '+item.unit+'.'};
 item.qty+=d;
 return{ok:true,move:{id:newId(),itemId:item.id,name:item.name,delta:d,reason:String(reason||'').slice(0,200),at:new Date().toISOString()}};
}
function isLow(item){return item.qty<=item.reorder;}
function summarize(items){
 let units=0,value=0n,low=0,out=0;
 for(const i of items||[]){units+=i.qty;value+=BigInt(i.qty)*BigInt(i.priceCents);if(isLow(i))low+=1;if(i.qty===0)out+=1;}
 return{count:(items||[]).length,units,valueCents:value,low,out};
}
function search(items,q,category,lowOnly,sort){
 const needle=String(q||'').trim().toLowerCase();
 let out=(items||[]).filter(i=>{
  if(lowOnly&&!isLow(i))return false;
  if(category&&i.category!==category)return false;
  if(!needle)return true;
  return[i.sku,i.name,i.category,i.location].join(' ').toLowerCase().includes(needle);});
 const by={name:(a,b)=>a.name.localeCompare(b.name),qty:(a,b)=>a.qty-b.qty,
  value:(a,b)=>{const d=BigInt(b.qty)*BigInt(b.priceCents)-BigInt(a.qty)*BigInt(a.priceCents);return d>0n?1:(d<0n?-1:0);},sku:(a,b)=>a.sku.localeCompare(b.sku)};
 out=out.slice().sort(by[sort]||by.name);return out;
}
function categories(items){return[...new Set((items||[]).map(i=>i.category).filter(Boolean))].sort();}
function csvCell(v){
 let s=String(v==null?'':v);
 if(/^[=+\-@\t\r]/.test(s))s="'"+s;
 return /[",\n\r]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;
}
function toCsv(items){
 const head=['sku','name','category','location','qty','reorder','unit','price'];
 const lines=[head.join(',')];
 for(const i of items||[])lines.push([i.sku,i.name,i.category,i.location,i.qty,i.reorder,i.unit,fmtMoney(i.priceCents)].map(csvCell).join(','));
 return lines.join('\n')+'\n';
}
function parseCsv(text){
 const rows=[];let row=[],cell='',quoted=false;const s=String(text||'');
 for(let i=0;i<s.length;i++){const ch=s[i];
  if(quoted){if(ch==='"'){if(s[i+1]==='"'){cell+='"';i+=1;}else quoted=false;}else cell+=ch;}
  else if(ch==='"'&&cell==='')quoted=true;
  else if(ch===','){row.push(cell);cell='';}
  else if(ch==='\n'||ch==='\r'){if(ch==='\r'&&s[i+1]==='\n')i+=1;row.push(cell);cell='';if(row.some(c=>c.trim()!==''))rows.push(row);row=[];}
  else cell+=ch;}
 if(quoted)throw new Error('CSV has an unterminated quoted field.');
 row.push(cell);if(row.some(c=>c.trim()!==''))rows.push(row);
 if(!rows.length)throw new Error('CSV file is empty.');
 const head=rows[0].map(h=>h.trim().toLowerCase().replace(/^\ufeff/,''));
 if(new Set(head).size!==head.length)throw new Error('CSV has a duplicate column heading.');
 const need=['name','qty'];for(const n of need)if(!head.includes(n))throw new Error('CSV needs at least name and qty columns.');
 if(rows.length-1>10000)throw new Error('Too many rows (max 10000).');
 const seen=new Set();const seenSku=new Set();
 return rows.slice(1).map((r,idx)=>{const line=idx+2;
  if(r.length>head.length)throw new Error('CSV line '+line+' has more fields than the heading.');
  const o={};head.forEach((h,i)=>{o[h]=r[i]==null?'':r[i];});
  for(const k of['sku','name','category','location','unit'])if(typeof o[k]==='string'&&/^'[=+\-@]/.test(o[k]))o[k]=o[k].slice(1);
  if(!String(o.name||'').trim())throw new Error('CSV line '+line+' has no name.');
  for(const k of['qty','reorder'])if(o[k]!=null&&String(o[k]).trim()!==''){
   if(!/^\d+$/.test(String(o[k]).trim()))throw new Error('CSV line '+line+': '+k+' must be a whole number of 0 or more.');}
  if(o.price!=null&&String(o.price).trim()!==''&&(!isFinite(toCents(o.price))||toCents(o.price)<0))
   throw new Error('CSV line '+line+': price must be a number of 0 or more.');
  const skuKey=String(o.sku||'').trim().toLowerCase();
  if(skuKey){if(seenSku.has(skuKey))throw new Error('CSV line '+line+': duplicate SKU '+o.sku+'.');seenSku.add(skuKey);}
  return cleanItem(o,seen);});
}
function sampleData(){
 return sanitizeData({items:[
  {sku:'BOX-001',name:'Cardboard boxes',category:'Packaging',location:'Shelf A1',qty:120,reorder:30,unit:'pcs',price:'0.80'},
  {sku:'LBL-010',name:'Shipping labels',category:'Packaging',location:'Shelf A2',qty:18,reorder:25,unit:'rolls',price:'4.50'},
  {sku:'CBL-220',name:'USB-C cables 1 m',category:'Electronics',location:'Drawer B3',qty:64,reorder:20,unit:'pcs',price:'3.25'}],
  moves:[]});
}
const api={newId,toCents,fmtMoney,cleanItem,sanitizeData,parseImport,applyMovement,isLow,summarize,search,categories,csvCell,toCsv,parseCsv,sampleData};
if(typeof module!=='undefined'&&module.exports)module.exports=api;root.InventoryCore=api;
})(typeof window!=='undefined'?window:globalThis);
