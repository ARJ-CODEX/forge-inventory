
'use strict';
const $=(s,r)=>(r||document).querySelector(s);
const $$=(s,r)=>Array.from((r||document).querySelectorAll(s));
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
let toastTimer=null;
function toast(msg){let t=$('#toast');if(!t){t=document.createElement('div');t.id='toast';t.className='toast';t.setAttribute('role','status');document.body.appendChild(t);}t.textContent=msg;t.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>{t.hidden=true;},3800);}
function confirmDialog(title,message,label){return new Promise(resolve=>{const back=document.createElement('div');back.className='modal-back';back.innerHTML='<div class="modal" role="dialog" aria-modal="true"><h3></h3><p></p><div class="row"><button class="btn btn-ghost" data-a="cancel">Cancel</button><button class="btn" data-a="ok"></button></div></div>';back.querySelector('h3').textContent=title;back.querySelector('p').textContent=message;back.querySelector('[data-a="ok"]').textContent=label||'Confirm';const done=v=>{back.remove();document.removeEventListener('keydown',onKey);resolve(v);};const onKey=e=>{if(e.key==='Escape')done(false);};document.addEventListener('keydown',onKey);back.addEventListener('click',e=>{if(e.target===back)done(false);const a=e.target.getAttribute&&e.target.getAttribute('data-a');if(a==='ok')done(true);if(a==='cancel')done(false);});document.body.appendChild(back);back.querySelector('[data-a="cancel"]').focus();});}
function promptDialog(title,label,initial){return new Promise(resolve=>{const back=document.createElement('div');back.className='modal-back';back.innerHTML='<div class="modal" role="dialog" aria-modal="true"><h3></h3><label><span></span><input></label><div class="row"><button class="btn btn-ghost" data-a="cancel">Cancel</button><button class="btn" data-a="ok">OK</button></div></div>';back.querySelector('h3').textContent=title;back.querySelector('label span').textContent=label;const input=back.querySelector('input');input.value=initial||'';const done=v=>{back.remove();document.removeEventListener('keydown',onKey);resolve(v);};const onKey=e=>{if(e.key==='Escape')done(null);if(e.key==='Enter')done(input.value);};document.addEventListener('keydown',onKey);back.addEventListener('click',e=>{if(e.target===back)done(null);const a=e.target.getAttribute&&e.target.getAttribute('data-a');if(a==='ok')done(input.value);if(a==='cancel')done(null);});document.body.appendChild(back);input.focus();input.select();});}
function showView(name){$$('.view').forEach(v=>v.classList.toggle('is-active',v.id==='view-'+name));$$('.nav-item').forEach(n=>n.classList.toggle('is-active',n.dataset.view===name));closeDrawer();}
function openDrawer(){$('#drawer').classList.add('is-open');$('#backdrop').hidden=false;$('#menuBtn').setAttribute('aria-expanded','true');}
function closeDrawer(){$('#drawer').classList.remove('is-open');$('#backdrop').hidden=true;$('#menuBtn').setAttribute('aria-expanded','false');}
document.addEventListener('DOMContentLoaded',()=>{
 $('#menuBtn').addEventListener('click',openDrawer);
 $('#drawerClose').addEventListener('click',closeDrawer);
 $('#backdrop').addEventListener('click',closeDrawer);
 $$('.nav-item').forEach(n=>n.addEventListener('click',()=>showView(n.dataset.view)));
 $$('.arj-links a').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();if(window.appApi)window.appApi.openExternal(a.href);}));
 document.addEventListener('keydown',e=>{if(e.key==='Escape')closeDrawer();});
 if(typeof initApp==='function')initApp();
});
async function saveText(name,text){const r=await window.appApi.saveText({name,text});if(r&&r.ok)toast('Saved to '+r.path);else if(r&&!r.canceled)toast(r.error||'Save failed.');return r;}
async function copyText(text,label){const r=await window.appApi.copy(text);toast(r&&r.ok?(label||'Copied.'):((r&&r.error)||'Copy failed.'));}


const C=window.InventoryCore;const KEY='forge-inventory-v1';
let items=[],moves=[],selectedId=null,formBaseline='';
function formSnapshot(){return ['fSku','fName','fCategory','fLocation','fUnit','fQty','fReorder','fPrice'].map(id=>$('#'+id).value).join('\u0001');}
function formDirty(){return formSnapshot()!==formBaseline;}
function syncQtyBaseline(){const parts=formBaseline.split('\u0001');if(parts.length===8){parts[5]=$('#fQty').value;formBaseline=parts.join('\u0001');}}
async function confirmDiscard(){return !formDirty()||await confirmDialog('Unsaved changes','Discard the unsaved edits in the form?','Discard');}
function save(){try{localStorage.setItem(KEY,JSON.stringify({items,moves:moves.slice(-5000)}));}
 catch(_){toast('Could not autosave (storage full?). Export JSON to keep your inventory.');}}
function load(){try{const raw=localStorage.getItem(KEY);if(raw){const d=C.sanitizeData(JSON.parse(raw));items=d.items;moves=d.moves;return;}}catch(_){}
 const d=C.sampleData();items=d.items;moves=d.moves;}
function selected(){return items.find(i=>i.id===selectedId)||null;}
function fillForm(i){
 $('#fSku').value=i?i.sku:'';$('#fName').value=i?i.name:'';$('#fCategory').value=i?i.category:'';
 $('#fLocation').value=i?i.location:'';$('#fUnit').value=i?i.unit:'pcs';
 $('#fQty').value=i?i.qty:0;$('#fReorder').value=i?i.reorder:0;
 $('#fPrice').value=i?C.fmtMoney(i.priceCents):'';
 $('#formTitle').textContent=i?'Edit item':'New item';$('#deleteBtn').disabled=!i;
 $('#moveBtn').disabled=!i;
 formBaseline=formSnapshot();
}
function render(){
 const hits=C.search(items,$('#search').value,$('#catFilter').value,$('#lowOnly').checked,$('#sortSel').value);
 $('#rows').innerHTML=hits.length?hits.map(i=>'<tr'+(i.id===selectedId?' class="sel-row"':'')+'><td>'+esc(i.sku)+'</td><td>'+esc(i.name)
  +(C.isLow(i)?' <span class="badge err">'+(i.qty===0?'out of stock':'low')+'</span>':'')+'</td><td>'+esc(i.category)+'</td><td>'+esc(i.location)
  +'</td><td>'+i.qty+' '+esc(i.unit)+'</td><td>'+i.reorder+'</td><td>'+C.fmtMoney(i.priceCents)+'</td><td>'+C.fmtMoney(BigInt(i.qty)*BigInt(i.priceCents))
  +'</td><td><button class="btn btn-ghost mini" data-select="'+i.id+'">Select</button></td></tr>').join('')
  :'<tr><td colspan="9" class="muted">No items match.</td></tr>';
 const cats=C.categories(items);const cur=$('#catFilter').value;
 $('#catFilter').innerHTML='<option value="">All categories</option>'+cats.map(c=>'<option value="'+esc(c)+'"'+(c===cur?' selected':'')+'>'+esc(c)+'</option>').join('');
 const s=C.summarize(items);
 $('#summary').textContent=s.count+' item(s) \u00b7 '+s.units+' unit(s) in stock \u00b7 total value '+C.fmtMoney(s.valueCents)
  +' \u00b7 '+s.low+' low \u00b7 '+s.out+' out of stock';
 $('#summary').className='banner '+(s.out?'err':(s.low?'warn':'ok'));
 $('#stats').textContent=hits.length+' shown \u00b7 autosaved locally';
 $('#moves').innerHTML=moves.length?'<ul class="plain-list">'+moves.slice(-12).reverse().map(m=>'<li>'
  +(m.delta>0?'+':'')+m.delta+' \u00b7 '+esc(m.name)+(m.reason?' \u00b7 '+esc(m.reason):'')
  +' <span class="muted small">'+esc(m.at.slice(0,10))+'</span></li>').join('')+'</ul>'
  :'<p class="muted">No movements yet.</p>';
 $('#undoMoveBtn').disabled=!moves.length;
}
function select(id){selectedId=id;fillForm(selected());render();}
function initApp(){load();selectedId=items.length?items[0].id:null;fillForm(selected());render();
 $('#rows').addEventListener('click',async e=>{const b=e.target.closest('[data-select]');if(b&&b.dataset.select!==selectedId&&await confirmDiscard())select(b.dataset.select);});
 ['search','catFilter','lowOnly','sortSel'].forEach(id=>$('#'+id).addEventListener('input',render));
 $('#newBtn').addEventListener('click',async()=>{if(!await confirmDiscard())return;selectedId=null;fillForm(null);render();$('#fName').focus();});
 $('#saveBtn').addEventListener('click',()=>{
  const name=$('#fName').value.trim();if(!name){$('#formMsg').textContent='Give the item a name first.';return;}
  if(!selectedId&&items.length>=10000){$('#formMsg').textContent='Inventory is full (10000 items). Export and delete some first.';return;}
  for(const [id,label] of [['fQty','Quantity'],['fReorder','Reorder level']]){
   if(!/^\d+$/.test($('#'+id).value.trim())){$('#formMsg').textContent=label+' must be a whole number of 0 or more.';return;}}
  if($('#fPrice').value.trim()!==''&&(!isFinite(C.toCents($('#fPrice').value))||C.toCents($('#fPrice').value)<0)){
   $('#formMsg').textContent='Price must be a number of 0 or more (for example 12.50).';return;}
  const sku=$('#fSku').value.trim();
  const clash=sku&&items.some(i=>i.id!==selectedId&&i.sku.toLowerCase()===sku.toLowerCase());
  if(clash){$('#formMsg').textContent='That SKU is already used by another item.';return;}
  const data={id:selectedId||undefined,sku,name,category:$('#fCategory').value,location:$('#fLocation').value,
   unit:$('#fUnit').value,qty:$('#fQty').value,reorder:$('#fReorder').value,price:$('#fPrice').value};
  const clean=C.cleanItem(data,new Set(items.filter(i=>i.id!==selectedId).map(i=>i.id)));
  if(selectedId){items[items.findIndex(i=>i.id===selectedId)]=clean;}
  else{items.unshift(clean);selectedId=clean.id;}
  save();fillForm(clean);render();$('#formMsg').textContent='Saved.';toast('Item saved.');});
 $('#deleteBtn').addEventListener('click',async()=>{const i=selected();if(!i)return;
  if(!await confirmDialog('Delete item','Delete "'+i.name+'" ('+i.qty+' '+i.unit+')? Movement history is kept.','Delete'))return;
  items=items.filter(x=>x.id!==i.id);selectedId=items.length?items[0].id:null;
  save();fillForm(selected());render();toast('Deleted.');});
 $('#moveBtn').addEventListener('click',()=>{
  const r=C.applyMovement(selected(),$('#moveDelta').value,$('#moveReason').value);
  if(!r.ok){$('#moveMsg').textContent=r.error;return;}
  moves.push(r.move);$('#moveDelta').value='';$('#moveReason').value='';
  save();if(selected())$('#fQty').value=selected().qty;syncQtyBaseline();render();$('#moveMsg').textContent='Movement recorded.';});
 $('#undoMoveBtn').addEventListener('click',()=>{
  const last=moves[moves.length-1];if(!last)return;
  const item=items.find(i=>i.id===last.itemId);
  if(!item){moves.pop();save();render();$('#moveMsg').textContent='That item was deleted; its orphan movement was discarded so earlier movements can be undone.';return;}
  if(item.qty-last.delta<0){$('#moveMsg').textContent='Undo would make stock negative; not applied.';return;}
  item.qty-=last.delta;moves.pop();save();if(selected())$('#fQty').value=selected().qty;syncQtyBaseline();render();$('#moveMsg').textContent='Last movement undone.';});
 $('#exportJson').addEventListener('click',()=>saveText('inventory.json',JSON.stringify({app:'FORGE Inventory',version:1,items,moves},null,2)));
 $('#exportCsv').addEventListener('click',()=>saveText('inventory.csv',C.toCsv(items)));
 async function importFile(kind){
  const r=await window.appApi.openText({filters:[{name:kind==='csv'?'Inventory CSV':'Inventory JSON',extensions:[kind]}]});
  if(!r.ok){if(!r.canceled)toast(r.error);return;}
  try{
   const imported=kind==='csv'?{items:C.parseCsv(r.text),moves:[]}:C.parseImport(r.text);
   if(!await confirmDialog('Import inventory','Replace '+items.length+' item(s) with '+imported.items.length+' imported one(s)? Export first if unsure.','Replace'))return;
   items=imported.items;moves=imported.moves;selectedId=items.length?items[0].id:null;
   save();fillForm(selected());render();toast('Imported '+items.length+' item(s).');
  }catch(err){toast('Import rejected: '+err.message+' Your inventory is unchanged.');}}
 $('#importJson').addEventListener('click',()=>importFile('json'));
 $('#importCsv').addEventListener('click',()=>importFile('csv'));
}
