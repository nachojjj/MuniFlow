const $=id=>document.getElementById(id), MES=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'], FIX='Gastos fijos';
const now=new Date(); let ym=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0');
let data={}, db=null, ready=false, cat='', card=0, sel=0, sugs=[], book=new Map(), queue={};
const money=v=>'$'+Math.round(v).toLocaleString('es-AR'), pct=(a,b)=>b>0?(a/b*100).toFixed(1).replace('.',',')+'%':'–';
const num=s=>{s=String(s).replace(/[$\s]/g,''); if(s.includes(',')) s=s.replace(/\./g,'').replace(',','.'); else if(/^\d{1,3}(\.\d{3})+$/.test(s)) s=s.replace(/\./g,''); return s===''?NaN:Number(s)};
const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
const group=t=>t.replace(/\B(?=(\d{3})+(?!\d))/g,'.');
const fmt=v=>{const[a,b]=String(Math.round(v*100)/100).split('.');return'$'+group(a)+(b?','+b:'')};
function mask(e){const x=e.target;
 let v=x.value;const at=x.selectionStart;
 if(e.data==='.'&&!v.includes(',')&&at>0)v=v.slice(0,at-1)+','+v.slice(at);
 const after=v.slice(at).replace(/[^\d,]/g,'').length;
 let[a,...b]=v.replace(/[^\d,]/g,'').split(',');a=a.replace(/^0+(?=\d)/,'');
 const out=a||b.length?'$'+group(a||'0')+(b.length?','+b.join('').slice(0,2):''):'';
 x.value=out;let pos=out.length,k=after;while(k>0&&pos>0){pos--;if(/[\d,]/.test(out[pos]))k--}
 x.setSelectionRange(pos,pos)}
// reemplaza botones sin perder el foco del teclado
function swap(box,nodes){const b=$(box),sl=b.scrollLeft,had=b.contains(document.activeElement)&&document.activeElement.textContent;b.replaceChildren(...nodes);if(sl)b.scrollLeft=sl;if(had!==false)[...b.children].find(n=>n.textContent===had)?.focus()}
function el(t,props,...kids){const e=Object.assign(document.createElement(t),props);e.append(...kids);return e}
const items=m=>Object.entries(data[m]?.items||{}).filter(([,i])=>i&&!i.del).sort((a,b)=>a[1].o-b[1].o);
const inc=m=>data[m]?.inc||{};
const total=m=>items(m).reduce((t,[,i])=>t+(i.x?0:i.p),0);
// Compartidos y préstamos. p = monto que se muestra; x = 1 cuando no suma (no salió de tu bolsillo).
function share(v){const mine=Math.round(v.full*v.pct)/100,done=!!v.done;
 if(v.k==='l')return{p:v.full,x:v.who==='yo'&&!done?0:1};
 if(v.who==='yo')return{p:done?mine:v.full,x:0};
 return{p:mine,x:done?0:1}}
const due=i=>{const v=i.v;if(!v||v.done)return null;const mine=Math.round(v.full*v.pct)/100;
 return v.who==='yo'?{owed:true,amt:v.k==='l'?v.full:Math.round((v.full-mine)*100)/100}:{owed:false,amt:v.k==='l'?v.full:mine}};
function write(m,patch){
 if(!ready){$('msg').textContent='Todavía no se cargaron los datos.';return Promise.resolve(false)}
 return queue[m]=(queue[m]||Promise.resolve()).then(async()=>{
  const ref=db.doc('meses/'+m);
  try{ const s=await ref.get(); if(s.exists) await ref.update(patch); else await ref.set({items:{},inc:{},...patch}); $('msg').textContent='';return true}
  catch(e){$('msg').textContent='No se pudo guardar. Revisá la conexión y probá de nuevo.';return false}
 });
}
const CUT='2026-12', curMonth=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0');
let cards={1:'Tarjeta 1',2:'Tarjeta 2'}, rolling=false, removed={};
const now_=c=>{let k=0;while(removed[c]&&k++<20)c=removed[c];return c};
const recurring=(i,m)=>!!i&&(i.c===FIX||!!inst(i,m));
const slug=t=>norm(t).replace(/[^a-z0-9]+/g,'').slice(0,40)||'x';
function inst(i,m){
 if(i.Q)return{base:i.n,q:i.q,Q:i.Q};
 const r=m>=CUT&&/^(.*?)\s+(\d{1,2})\s*\/\s*(\d{1,2})$/.exec(i.n);
 return r&&+r[2]>=1&&+r[2]<=+r[3]&&+r[3]>1?{base:r[1],q:+r[2],Q:+r[3]}:null}
const gid=(i,c)=>i.g||slug(c.base)+'_'+c.Q+'_'+Math.round(i.p);
const nth=m=>+m.slice(0,4)*12+ +m.slice(5);
const source=t=>Object.keys(data).filter(m=>m<t&&(data[m].roll||items(m).some(([,i])=>recurring(i,m)))).sort().pop();
// Gastos fijos y cuotas pendientes que todavía no están en el mes
function carry(t){
 const src=source(t);if(!src)return{src,out:{}};
 const d=nth(t)-nth(src),out={},seen={},have={},there=data[t]?.items||{};
 const all=Object.values(there).filter(Boolean),sids=new Set(all.map(i=>i.s).filter(Boolean));
 all.forEach(i=>{if(i.c===FIX&&!inst(i,t)){const k=slug(i.n);have[k]=(have[k]||0)+1}});
 const ids=new Set(all.map(i=>{const c=inst(i,t);return c?'c'+gid(i,c)+'_'+c.q:''}));
 items(src).forEach(([,i],x)=>{const c=inst(i,src);if(i.s&&sids.has(i.s))return;let id,extra=i.s?{s:i.s}:{},name=i.n;
  if(c){const q=c.q+d;if(q>c.Q)return;const g=gid(i,c);id='c'+g+'_'+q;name=c.base;Object.assign(extra,{q,Q:c.Q,g});if(ids.has(id))return}
  else if(i.c===FIX){const k=slug(i.n);seen[k]=(seen[k]||0)+1;id='f'+k+'_'+seen[k];if(seen[k]<=(have[k]||0))return}
  else return;
  if(!there[id]){const v=i.v&&{...i.v,done:0};out[id]={n:name,p:i.p,c:now_(i.c),o:x,t:+i.t||0,x:i.x||0,ok:0,...extra,...(v?{v,...share(v)}:{})}}});
 return{src,out}}
function load(t){const{src,out}=carry(t);if(!src)return Promise.resolve(false);
 const patch={items:out,roll:1},s=inc(src).s;if(!inc(t).s&&s)patch.inc={s};return write(t,patch)}
function autoRoll(){
 const t=ym>curMonth&&nth(ym)-nth(curMonth)<=12?ym:curMonth;
 if(!rolling&&ready&&synced&&t>CUT&&!data[t]?.roll&&source(t)){rolling=true;load(t).then(ok=>{rolling=false;if(ok)autoRoll()})}}
// Lleva un alta, cambio o baja de un gasto fijo o en cuotas a los meses siguientes (nunca hacia atrás)
function sync(m,id,before,after){
 const was=recurring(before,m),is=recurring(after,m);if(!was&&!is)return;
 const cb=was&&inst(before,m),ca=is&&inst(after,m);
 for(const k of Object.keys(data).filter(k=>k>m&&k>=curMonth).sort()){
  const d=nth(k)-nth(m);let hit;
  if(was){const l=items(k);
   hit=cb?l.find(([,j])=>{const c=inst(j,k);return c&&gid(j,c)===gid(before,cb)&&c.q===cb.q+d})
    :l.find(([,j])=>before.s&&j.s===before.s)||l.find(([,j])=>j.c===FIX&&!inst(j,k)&&norm(j.n)===norm(before.n))}
  let next=null;
  if(is){const v=after.v&&{...after.v,done:0};const base={n:ca?ca.base:after.n,p:after.p,c:now_(after.c),t:+after.t||0,x:after.x||0,s:after.s||id,...(v?{v,...share(v)}:{})};
   if(!ca)next={...base,q:0,Q:0};else if(ca.q+d<=ca.Q)next={...base,q:ca.q+d,Q:ca.Q,g:after.g||id}}
  // lo que ya se saldó en ese mes no vuelve a quedar pendiente
   if(hit&&next?.v&&hit[1].v){next.v.done=hit[1].v.done;Object.assign(next,share(next.v))}
   if(hit)write(k,{items:{[hit[0]]:next||{del:1}}});
  else if(next&&!was)write(k,{items:{['s'+id]:{...next,o:Date.now(),ok:0,del:0}}});
 }
}
// Autocompletar: agrupa variantes ("snacks kiosco" cuenta como "Kiosco") y muestra solo lo repetido.
// Las reglas se guardan en la nube (config/auto), no en el código. Lo que se escribe se guarda tal cual.
let sugCfg={min:3,rules:[]};
const clean=s=>s.replace(/\([^)]*\)?/g,' ').replace(/\$\s?[\d.,]+(\s*-\s*\$?\s?[\d.,]+)*\s*(cdni)?/gi,' ').replace(/(^|\s)(tc|eftv|cdni)(?=\s|$)/gi,' ').replace(/(^|\s)\d{1,2}\s*\/\s*\d{1,2}$/,' ').replace(/(^|\s)(x\s?)?\d*[.,]?\d+\s?(kg|grs?|g|cc|ml|lts?|l)(?=\s|$)/gi,' ').replace(/(^|\s)x\s?\d+\w*(?=\s|$)/gi,' ').replace(/\s+/g,' ').trim();
function canon(name){const c=clean(name),k=norm(c),r=sugCfg.rules.find(([re])=>re.test(k)),n=r?r[1]:c.charAt(0).toUpperCase()+c.slice(1);return{n,k:norm(n)}}
function setRules(c){sugCfg={min:c.min||3,rules:(c.rules||[]).flatMap(([p,n])=>{try{return[[new RegExp(p),n]]}catch(e){return[]}})}}
function buildBook(){
 book=new Map();
 for(const m of Object.keys(data).sort()) for(const [,i] of items(m)){
  if(i.v?.k==='l')continue;
  const{n,k}=canon(inst(i,m)?.base||i.n); if(!/[a-z]/.test(k))continue;
  const b=book.get(k)||{n,count:0,cats:[]};
  b.n=n; b.count++; const ic=now_(i.c); (b.hist||(b.hist=[])).push(ic); b.t=i.t; book.set(k,b);
 }
 // cats: de la más usada a la menos (pesan más las últimas 12 veces). Si la segunda también es habitual, la app pregunta.
 for(const b of book.values()){const all={},rec={};b.hist.forEach(c=>all[c]=(all[c]||0)+1);b.hist.slice(-12).forEach(c=>rec[c]=(rec[c]||0)+1);
  b.cats=Object.keys(all).sort((x,y)=>(rec[y]||0)-(rec[x]||0)||all[y]-all[x]);
  const [x,...rest]=b.cats;b.ask=rest.some(y=>all[y]>=Math.max(2,all[x]*.05))}
}
const known=name=>book.get(canon(name).k), auto=b=>b&&!b.ask?b.cats[0]:'';
function allCats(){const c={};for(const m of Object.keys(data))for(const [,i] of items(m))c[i.c]=(c[i.c]||0)+(m>=(now.getFullYear()-1)+'-01'?1000:1);
 if(!c[FIX])c[FIX]=1;return Object.keys(c).filter(k=>!removed[k]).sort((a,b)=>c[b]-c[a])}
function chips(){
 const b=known($('n').value), used=b?.cats.slice(0,4)||[], adding=!$('nc').hidden;
 $('ask').hidden=!(b?.ask&&!cat&&!adding);if(!$('ask').hidden)$('ask').textContent='A "'+b.n+'" lo anotaste en varias categorías. ¿Cuál es esta vez?';
 const all=[...new Set([...used,...allCats().slice(0,8),...(cat?[cat]:[])])];
 swap('chips',[...all.map(c=>el('button',{type:'button',className:(c===cat&&!adding?'on ':'')+(used.includes(c)?'used':''),ariaPressed:String(c===cat&&!adding),onclick:()=>{cat=c;$('nc').hidden=true;$('nc').value='';chips()}},catIcon(c),c)),
  el('button',{type:'button',textContent:'+',ariaLabel:'Nueva categoría',className:adding?'on':'',onclick:()=>{$('nc').hidden=false;chips();$('nc').focus()}})]);
}
function suggest(){
 const q=norm($('n').value);
 sugs=q?[...book.entries()].filter(([k,b])=>b.count>=sugCfg.min&&k.includes(q)).sort((a,b)=>(b[0].startsWith(q)-a[0].startsWith(q))||b[1].count-a[1].count).slice(0,6).map(e=>e[1]):[];
 $('sug').hidden=!sugs.length;
 $('sug').replaceChildren(...sugs.map((b,x)=>el('button',{type:'button',className:x===sel?'sel':'',onpointerdown:e=>{e.preventDefault();pick(b)}},el('span',{textContent:b.n}),el('small',{textContent:b.ask?'varias categorías':b.cats[0]}))));
}
// la categoría elegida tiene que verse en la fila
const reveal=()=>['chips','ecc','schips','pay','spay'].forEach(b=>$(b).querySelector('.on')?.scrollIntoView({block:'nearest',inline:'nearest'}));
function pick(b){$('n').value=b.n;cat=auto(b);$('nc').hidden=true;$('nc').value='';setCard(+b.t||0);$('sug').hidden=true;sugs=[];chips();$('p').focus();reveal()}
function setCard(v){card=v;swap('pay',['Efectivo o débito',cards[1],cards[2]].map((t,x)=>el('button',{type:'button',textContent:t,className:x===card?'on':'',ariaPressed:String(x===card),onclick:()=>setCard(x)})))}
$('n').oninput=()=>{sel=0;cat=auto(known($('n').value));suggest();chips()};
$('n').onkeydown=e=>{if($('sug').hidden)return;
 if(e.key==='ArrowDown'){sel=(sel+1)%sugs.length;suggest();e.preventDefault()}
 else if(e.key==='ArrowUp'){sel=(sel+sugs.length-1)%sugs.length;suggest();e.preventDefault()}
 else if(e.key==='Enter'){pick(sugs[sel]);e.preventDefault()}
 else if(e.key==='Escape')$('sug').hidden=true};
// se oculta un instante después: si no, el formulario salta y el toque cae en otro botón
$('n').onblur=()=>setTimeout(()=>{if(document.activeElement!==$('n'))$('sug').hidden=true},180);
$('plus').onclick=()=>{$('f').reset();cat='';$('nc').hidden=true;$('sug').hidden=true;$('err').textContent='';setCard(0);chips();$('addd').showModal();reveal();$('n').focus()};
$('cancel').onclick=()=>$('addd').close();
$('f').onsubmit=e=>{e.preventDefault();
 const n=$('n').value.trim(), p=num($('p').value), c=$('nc').hidden?cat:$('nc').value.trim();
 if(!n||!(p>=0)||!c){$('err').textContent='Faltan datos: nombre, precio y categoría.';return}
 if(!ready){$('err').textContent='Todavía no se cargaron los datos.';return}
 const Q=parseInt($('cq').value)||0,q=Q?parseInt($('cn').value)||1:0;
 if(Q&&(Q<2||q<1||q>Q)){$('err').textContent='Revisá las cuotas: son 2 o más, y la de este mes no puede pasar el total.';return}
 const id=Date.now().toString(36)+Math.random().toString(36).slice(2,5);
 if(removed[c]){delete removed[c];saveCfg().catch(()=>{})}
 const it={n,p,c,o:Date.now(),t:card,ok:0,s:id,...(Q>1?{q,Q,g:id}:{})};
 write(ym,{items:{[id]:it}});sync(ym,id,null,it);
 $('addd').close()};
function edit(id,i){
 if(i.v)return openShared(id,i);
 const c=inst(i,ym),base=c?c.base:i.n;
 $('en').value=base;$('ep').value=fmt(i.p);$('ec').replaceChildren(...[...new Set([i.c,...allCats()])].map(c=>el('option',{textContent:c,value:c})));$('ec').value=i.c;
 const paintE=()=>swap('ecc',[...$('ec').options].map(o=>el('button',{type:'button',className:o.value===$('ec').value?'on':'',ariaPressed:String(o.value===$('ec').value),onclick:()=>{$('ec').value=o.value;paintE()}},catIcon(o.value),o.value)));paintE();
 $('et').replaceChildren(...['Efectivo o débito',cards[1],cards[2]].map((t,x)=>el('option',{textContent:t,value:String(x)})));$('et').value=String(+i.t||0);$('ex').checked=!!i.x;
 $('eQ').value=c?c.Q:'';$('eq').value=c?c.q:'';
 $('esplit').dataset.id=id;
 const m=ym;$('dlg').returnValue='no';$('dlg').showModal();reveal();
 $('dlg').onclose=()=>{const r=$('dlg').returnValue;
  if(r==='del'){write(m,{items:{[id]:{del:1}}});sync(m,id,i,null)}
  if(r==='ok'){const p=num($('ep').value),Q=parseInt($('eQ').value)||0,q=Math.min(Math.max(parseInt($('eq').value)||1,1),Q);
   const ch={n:$('en').value.trim()||base,p:p>=0?p:i.p,c:$('ec').value,t:+$('et').value,x:$('ex').checked?1:0,q:Q>1?q:0,Q:Q>1?Q:0,s:i.s||id,...(Q>1?{g:i.g||(c?gid(i,c):id)}:{})};
   write(m,{items:{[id]:ch}});sync(m,id,i,{...i,...ch})}};
}
$('copy').onclick=()=>{$('copy').hidden=true;sig='';load(ym)};
const label=m=>MES[+m.slice(5)-1]+' '+m.slice(0,4);
const shift=(m,d)=>{const x=new Date(+m.slice(0,4),+m.slice(5)-1+d,1);return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')};
let vsPick='', synced=false;
const colorOf=catColor;
const byCat=m=>{const by={};items(m).forEach(([,i])=>{if(!i.x)by[i.c]=(by[i.c]||0)+i.p});return by};
function note(i){const v=i.v,d=due(i),p=' '+money(d?d.amt:0);
 if(v.k==='l')return (v.who==='yo'?'Le presté':'Me prestó')+(d?(d.owed?' · me debe':' · le debo')+p:' · devuelto')+(i.x?' · no suma':'');
 return 'Compartido: total '+money(v.full)+', mi parte '+v.pct+'% · '+(d?(d.owed?'me debe':'le debo')+p:'saldado')+(i.x?' · todavía no suma':'')}
const short=i=>{const d=due(i);return d?(d.owed?'me debe ':'le debo ')+money(d.amt):i.v.k==='l'?'devuelto':'saldado'};
function row(id,i,check){
 const d=due(i),li=el('li',{className:(i.ok?'ok ':'')+(d?(d.owed?'owed':'owe'):i.x?'x':'')});
 if(check)li.append(el('button',{className:'chk',textContent:i.ok?'✓':'',ariaLabel:(i.ok?'Quitar pagado: ':'Marcar pagado: ')+i.n,onclick:()=>write(ym,{items:{[id]:{ok:data[ym]?.items?.[id]?.ok?0:1}}})}));
 const c=inst(i,ym);
 li.append(el('button',{className:'nm',onclick:()=>edit(id,i)},el('span',{textContent:c?c.base:i.n}),el('small',{textContent:(d?short(i):i.c+(c?' · cuota '+c.q+' de '+c.Q:'')+(i.x&&!i.v?' · no suma':'')+(i.v?' · '+short(i):''))})),el('strong',{textContent:money(i.p)}));return li}
function panel(key,list,check){
 const sum=list.reduce((t,[,i])=>t+(i.x?0:i.p),0),owed=list.filter(([,i])=>!i.ok&&!i.x).reduce((t,[,i])=>t+i.p,0);
 $('s'+key).textContent=money(sum)+(key!=='G'&&owed?' · falta pagar '+money(owed):'');
 $('l'+key).replaceChildren(...(list.length?list.map(([id,i])=>row(id,i,check)):[el('li',{className:'mut',textContent:'Nada cargado.'})]))}
let holding=false,queued=false,sig='';
addEventListener('pointerdown',()=>holding=true,true);for(const e of['pointerup','pointercancel'])addEventListener(e,()=>setTimeout(()=>holding=false),true);
function render(){
 if(holding){if(!queued){queued=true;setTimeout(()=>{queued=false;render()},60)}return}
 const now_sig=JSON.stringify([ym,data,cards,removed,vsPick,ready,sugCfg.rules.length]);if(now_sig===sig)return;sig=now_sig;
 if($('cfg').open&&!ck)Object.values(KIND).forEach((x,k)=>{const t=$('korg').children[k]?.querySelector('small');if(t)t.textContent=x.list().join(', ')});
 const [y,m]=ym.split('-');$('yr').value=y;$('mo').value=m;$('mlabel').textContent=label(ym);
 const list=items(ym),T=total(ym),I=inc(ym),ex=(I.r||0)+(I.g||0)+(I.e||0),S=I.s||0;
 $('total').textContent=money(T);
 const stamp=Math.max(0,...Object.keys(data).flatMap(k=>items(k).map(([,i])=>i.o)).filter(o=>o>1e12));
 $('last').textContent=stamp?'Último gasto cargado: '+new Date(stamp).toLocaleDateString('es-AR',{day:'numeric',month:'numeric'})+' a las '+new Date(stamp).toLocaleTimeString('es-AR',{hour:'2-digit',minute:'2-digit',hour12:false}):'Todavía no cargaste gastos desde la app';
 const by=byCat(ym),cs=Object.entries(by).filter(c=>c[1]>0).sort((a,b)=>b[1]-a[1]);
 const top=cs.slice(0,5),rest=cs.slice(5).reduce((t,c)=>t+c[1],0);if(rest)top.push(['Otros',rest]);
 $('mini').hidden=!top.length;
 const track=el('div',{className:'px stack'});top.forEach(([c,v])=>{const i=el('i',{title:c});i.style.flexGrow=v;i.style.backgroundColor=colorOf(c);track.append(i)});
 $('mini').replaceChildren(track,el('div',{className:'keys'},...top.map(([c,v])=>{const q=el('em');q.style.background=colorOf(c);
  return el('div',{},q,el('span',{textContent:c}),el('b',{textContent:Math.round(v/T*100)+'%'}))})));
 const fixed=list.filter(([,i])=>i.c===FIX),c1=list.filter(([,i])=>i.c!==FIX&&+i.t===1),c2=list.filter(([,i])=>i.c!==FIX&&+i.t===2);
 const other=list.filter(([,i])=>i.c!==FIX&&!+i.t).reverse();
 panel('F',fixed,true);panel('1',c1,false);panel('2',c2,false);panel('G',other,false);
 [[1,c1],[2,c2]].forEach(([k,l])=>{const b=$('b'+k),done=l.length>0&&l.every(([,i])=>i.ok);b.hidden=!l.length;b.textContent=done?'✓ Pagada':'Sin pagar';b.className='paid'+(done?' yes':'');
  b.onclick=e=>{e.preventDefault();const o={},all=l.every(([id])=>data[ym]?.items?.[id]?.ok);l.forEach(([id])=>o[id]={ok:all?0:1});write(ym,{items:o})}});
 $('cn1').textContent=cards[1];$('cn2').textContent=cards[2];
 const{src,out}=carry(ym),n=Object.keys(out).length;
 $('copy').hidden=!(ready&&n&&(ym>CUT||!list.length));
 if(n)$('copy').textContent='Cargar fijos y cuotas de '+label(src)+' ('+n+')';
 $('k1').textContent=money(T);$('k2').textContent=pct(T,S);$('k3').textContent=pct(T,S+ex);
 const q=S+ex-T;$('left').textContent=(q<0?'Gastaste de más: ':'Te queda: ')+money(Math.abs(q));
 $('sI').textContent=money(S+ex);
 document.querySelectorAll('[data-i]').forEach(e=>{if(e!==document.activeElement)e.value=I[e.dataset.i]?fmt(I[e.dataset.i]):''});
 const max=cs[0]?.[1]||1;
 $('cats').replaceChildren(...(cs.length?cs.map(([c,v])=>{const f=el('i');f.style.width=(v/max*100)+'%';f.style.backgroundColor=colorOf(c);
  return el('div',{className:'cat'},catIcon(c),el('div',{},el('div',{className:'ch'},el('span',{textContent:c}),el('strong',{textContent:pct(v,S)})),el('div',{className:'px'},f),el('small',{textContent:money(v)})))}):[el('p',{className:'mut',textContent:'Sin gastos en este mes.'})]));
 compare(by,T,S);
 renderShared();
 $('yt').textContent='Gasto por mes en '+y;
 const tots=MES.map((_,x)=>total(y+'-'+String(x+1).padStart(2,'0'))),tp=Math.max(...tots,1);
 $('year').replaceChildren(...tots.map((t,x)=>{const mm=String(x+1).padStart(2,'0'),bar=el('i');bar.style.height=(t/tp*120)+'px';
  return el('button',{className:mm===m?'cur':'',title:MES[x]+': '+money(t),ariaLabel:MES[x]+': '+money(t),onclick:()=>{ym=y+'-'+mm;render()}},bar,el('span',{textContent:MES[x][0]}))}));
}
function compare(by,T,S){
 const others=Object.keys(data).filter(k=>k!==ym&&items(k).length).sort().reverse();
 const prev=shift(ym,-1),def=others.includes(prev)?prev:others.find(k=>k<ym)||others[0]||'';
 const v=others.includes(vsPick)?vsPick:def;
 $('vs').replaceChildren(...others.map(k=>el('option',{value:k,textContent:label(k)})));$('vs').value=v;
 if(!v||!T){$('resume').textContent='Todavía no hay datos para comparar.';$('cmp').replaceChildren();return}
 const old=byCat(v),OT=total(v),OS=inc(v).s||0,d=T-OT;
 const diffs=[...new Set([...Object.keys(by),...Object.keys(old)])].map(c=>[c,(by[c]||0)-(old[c]||0)]).filter(x=>Math.round(x[1])).sort((a,b)=>Math.abs(b[1])-Math.abs(a[1]));
 $('resume').textContent='Gastaste '+money(Math.abs(d))+(d>0?' más':' menos')+' que en '+label(v)+'.'+(S&&OS?' Sobre el sueldo pasaste de '+pct(OT,OS)+' a '+pct(T,S)+'.':'');
 $('cmp').replaceChildren(...diffs.slice(0,6).map(([c,x])=>el('div',{className:'cmp'},el('span',{className:'cl'},catIcon(c),c),el('strong',{className:x>0?'up':'down',textContent:(x>0?'▲ ':'▼ ')+money(Math.abs(x))}))));
}
['p','ep'].forEach(i=>$(i).addEventListener('input',mask));
document.querySelectorAll('[data-i]').forEach(e=>e.addEventListener('input',mask));
const saveCfg=()=>db.doc('config/main').set({cards,removed});
const say=t=>$('cmsg').textContent=t;
const editable=()=>allCats().filter(c=>c!==FIX).sort((a,b)=>a.localeCompare(b,'es'));
const KIND={t:{t:'Tarjetas',ic:CARD,co:PINK,list:()=>[cards[1],cards[2]],help:'Tocá un nombre para cambiarlo.'},
 c:{t:'Categorías',ic:TAG,co:ORG,list:()=>allCats(),help:'Tocá un nombre para cambiarlo: cambia en todos los meses. Si eliminás una, cambian este mes y los siguientes; los anteriores quedan como están.'}};
let ck='',busy=false;
const face=(b,m,c)=>b.querySelector('.ri').innerHTML=pix(m,c);
face($('exp2'),BARS,GREEN);face($('bak'),DOWN,BLUE);face($('imp'),UP,BLUE);face($('out'),EXIT,RED);
// dos pantallas: el menú y, adentro, la lista que se edita
function page(k){ck=k;say('');const K=KIND[k];$('cmain').hidden=!!k;$('csub').hidden=$('cback').hidden=!k;$('cfh').textContent=K?K.t:'Configuración';
 if(K){$('chelp').textContent=K.help;fillCfg()}
 else $('korg').replaceChildren(...Object.entries(KIND).map(([key,x])=>{const b=el('button',{type:'button',onclick:()=>{page(key);$('cback').focus()}},el('span',{className:'ri'}),el('span',{},x.t,el('small',{textContent:x.list().join(', ')})),el('i',{className:'go',textContent:'›'}));face(b,x.ic,x.co);return b}))}
function nameInput(a,onName){const inp=el('input',{value:a,maxLength:40,ariaLabel:'Cambiar nombre: '+a,enterKeyHint:'done'});
 inp.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();inp.blur()}else if(e.key==='Escape'){e.preventDefault();e.stopPropagation();inp.value=a;inp.blur()}};
 inp.onblur=()=>{const b=inp.value.trim();if(!b||b===a){inp.value=a;return}onName(b,inp)};return inp}
function fillCfg(){if(!ck)return;
 if(ck==='t')return $('clist').replaceChildren(...[1,2].map(n=>el('li',{},catIconCard(n),nameInput(cards[n],async b=>{if(!ready)return;const next={...cards,[n]:b};
  try{await db.doc('config/main').set({cards:next,removed});cards=next;render();say('Nombre guardado.')}catch(e){say('No se pudo guardar. Probá de nuevo.')}}))));
 $('clist').replaceChildren(...[FIX,...editable()].map(a=>{
  if(a===FIX)return el('li',{},catIcon(a),el('span',{className:'fixed'},a,el('small',{textContent:'No se puede cambiar: la app la usa para copiar los fijos.'})));
  const li=el('li',{},catIcon(a));let again='';
  li.append(nameInput(a,(b,inp)=>{
   if(b===FIX){inp.value=a;return say('Ese nombre lo usa la app.')}
   // si el nombre ya existe, las dos categorías se juntan: se confirma repitiendo
   if(allCats().includes(b)&&again!==b){again=b;inp.value=a;return say('"'+b+'" ya existe. Escribilo de nuevo si querés juntar las dos.')}
   rename(a,b)}));
  if(a!=='Sin categoría'){const bin=el('button',{type:'button',className:'bin',ariaLabel:'Eliminar '+a,onclick:()=>askDelete(li,a)});bin.innerHTML=pix(BIN,BLUE);li.append(bin)}
  return li}))}
const catIconCard=n=>{const s=el('span',{className:'ci'});s.innerHTML=pix(CARD,n===1?PINK:GREEN);return s};
// tocar el tacho abre la pregunta; "Eliminar" es el segundo toque
function askDelete(li,a){if(busy)return;document.querySelector('#clist .del')?.remove();say('');
 const dest=el('select',{},...[...new Set(['Sin categoría',...editable()])].filter(c=>c!==a).map(c=>el('option',{textContent:c,value:c})));
 const box=el('div',{className:'del'},el('label',{},'Sus gastos de ahora en adelante pasan a',dest),
  el('div',{className:'two'},el('button',{type:'button',className:'danger',textContent:'Eliminar',onclick:()=>remove(a,dest.value)}),el('button',{type:'button',textContent:'Cancelar',onclick:()=>box.remove()})));
 li.append(box);box.scrollIntoView({block:'nearest'})}
async function move(months,a,b){for(const m of months){const o={};items(m).forEach(([id,i])=>{if(i.c===a)o[id]={c:b}});if(Object.keys(o).length&&!await write(m,{items:o}))return false}return true}
const cut='Se cortó a mitad de camino. Repetí el cambio para terminarlo.';
async function rename(a,b){if(!ready||busy)return;busy=true;say('Renombrando… no cierres la app.');
 let ok=await move(Object.keys(data),a,b);
 if(ok&&removed[b]){delete removed[b];try{await saveCfg()}catch(e){ok=false}}
 busy=false;buildBook();render();fillCfg();say(ok?'Listo: "'+a+'" ahora es "'+b+'".':cut)}
async function remove(a,b){if(!ready||busy)return;busy=true;say('Eliminando… no cierres la app.');
 let ok=await move(Object.keys(data).filter(m=>m>=curMonth),a,b);
 if(ok){delete removed[b];removed[a]=b;try{await saveCfg()}catch(e){ok=false}}
 busy=false;buildBook();render();fillCfg();say(ok?'Listo: eliminaste "'+a+'".':cut)}
$('gear').onclick=()=>{page('');$('cfg').showModal();$('cclose').focus()};
$('cclose').onclick=()=>$('cfg').close();
$('cback').onclick=()=>{const k=ck;page('');$('korg').children[Object.keys(KIND).indexOf(k)]?.focus()};
$('cfg').addEventListener('cancel',e=>{if(ck){e.preventDefault();$('cback').click()}});
document.querySelectorAll('[data-i]').forEach(e=>e.onchange=()=>{const v=e.value===''?0:num(e.value);sig='';if(v>=0)write(ym,{inc:{[e.dataset.i]:v}})});
MES.forEach((n,x)=>$('mo').add(new Option(n,String(x+1).padStart(2,'0'))));
for(let y=2021;y<=now.getFullYear()+2;y++)$('yr').add(new Option(y,y));
$('mo').onchange=$('yr').onchange=()=>{ym=$('yr').value+'-'+$('mo').value;render();autoRoll()};
$('vs').onchange=()=>{vsPick=$('vs').value;render()};
document.querySelectorAll('[data-step]').forEach(b=>b.onclick=()=>{ym=shift(ym,+b.dataset.step);render();autoRoll()});
const VIEWS={home:'nh',balance:'nb',division:'nd'};
let view='home';
function go(to,fromBack){
 if(!fromBack&&to!=='home'){history[view==='home'?'pushState':'replaceState']({v:to},'')}
 else if(!fromBack&&view!=='home'){history.back();return}
 view=to;for(const[v,b]of Object.entries(VIEWS)){const on=v===to;$(v).hidden=!on;$(b).classList.toggle('cur',on);on?$(b).setAttribute('aria-current','page'):$(b).removeAttribute('aria-current')}scrollTo(0,0)}
for(const[v,b]of Object.entries(VIEWS))$(b).onclick=()=>go(v);
const hide=()=>$('splash').hidden=true;setTimeout(hide,3500);
render();setCard(0);

// ---------- respaldo y copia ----------
function download(name,type,text){const a=el('a',{href:URL.createObjectURL(new Blob([text],{type})),download:name});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000)}
function exportCsv(){
 const q=s=>'"'+String(s).replace(/^[=+\-@]/,"'$&").replace(/"/g,'""')+'"';
  const rows=['Mes;Bien o servicio;Precio;Categoría;Tarjeta;Pagado;Cuota;Suma al total;Compartido o préstamo'];
  Object.keys(data).sort().forEach(m=>items(m).forEach(([,i])=>rows.push([m,q(i.n),String(i.p).replace('.',','),q(i.c),i.t?q(cards[i.t]||'sí'):'',i.ok?'sí':'',i.Q?i.q+' de '+i.Q:'',i.x?'no':'sí',i.v?q(note(i)):''].join(';'))));
  download('muniflow.csv','text/csv;charset=utf-8','\ufeff'+rows.join('\n'))}
$('exp').onclick=$('exp2').onclick=exportCsv;
const lastBak=()=>{let t=0;try{t=+localStorage.getItem('muniflow:bak')||0}catch(e){}
 $('bakinfo').textContent=t?'El último: '+new Date(t).toLocaleDateString('es-AR'):'Todavía no guardaste ninguno acá'};
$('gear').addEventListener('click',lastBak);
$('bak').addEventListener('click',()=>{try{localStorage.setItem('muniflow:bak',Date.now())}catch(e){}lastBak()});
$('bak').onclick=()=>download('respaldo-muniflow-'+curMonth+'.json','application/json',JSON.stringify({meses:data,config:{cards,removed}}));
$('imp').onclick=()=>$('impf').click();
$('impf').onchange=async()=>{const f=$('impf').files[0];if(!f||!db)return;$('cmsg').textContent='Importando…';
 try{const n=await db.importData(JSON.parse(await f.text()));$('cmsg').textContent='Listo: se importaron '+n+' meses.'}
 catch(e){console.error(e);$('cmsg').textContent='No se pudo importar. Revisá el archivo y la conexión.'}
 $('impf').value=''};
$('out').onclick=()=>db&&db.signOut();

// ---------- división y préstamos ----------
let sh={id:null,m:null,who:'yo',cat:'',card:0};
const seg=(box,opts,cur,set)=>swap(box,opts.map(([v,t])=>el('button',{type:'button',textContent:t,className:v===cur?'on':'',ariaPressed:String(v===cur),onclick:()=>{set(v);paintShared()}})));
function paintShared(){
 const loan=sh.kind==='l';
 seg('skind',[['c','Gasto compartido'],['l','Préstamo']],sh.kind,v=>{sh.kind=v});
 $('skind').hidden=!!sh.id;
 seg('swho',loan?[['yo','Yo le presté'],['el','Me prestó']]:[['yo','Pagué yo'],['el','Pagó mi pareja']],sh.who,v=>{sh.who=v});
 $('samtl').textContent=loan?'Préstamo (monto)':'Precio total';
 $('spctw').hidden=$('scatw').hidden=loan;$('spayw').hidden=loan||sh.who!=='yo';
 $('sdonel').textContent=loan?'Ya se devolvió':sh.who==='yo'?'Ya me pagó su parte':'Ya le pagué mi parte';
 const used=known($('sn').value)?.cats.slice(0,4)||[];
 swap('schips',[...new Set([...used,...allCats().slice(0,10),...(sh.cat?[sh.cat]:[])])].map(c=>el('button',{type:'button',className:(c===sh.cat?'on ':'')+(used.includes(c)?'used':''),ariaPressed:String(c===sh.cat),onclick:()=>{sh.cat=c;paintShared()}},catIcon(c),c)));
 seg('spay',[[0,'Efectivo o débito'],[1,cards[1]],[2,cards[2]]],sh.card,v=>{sh.card=v});
 const full=num($('samt').value),pc=Number($('spct').value.replace(',','.')),done=$('sdone').checked;
 if(!(full>0)||(!loan&&!(pc>=0&&pc<=100))){$('sprev').textContent='';return}
 const v={k:sh.kind,full,pct:loan?0:pc,who:sh.who,done:done?1:0},r=share(v),d=due({v});
 $('sprev').textContent=(r.x?'No suma a tus gastos'+(loan?'.':' hasta que pagues tu parte.'):'Suma '+money(r.p)+' a tus gastos.')+(d?' '+(d.owed?'Te deben ':'Debés ')+money(d.amt)+'.':' Queda saldado.')}
function openShared(id,i){
 const v=i?.v;sh={id:id||null,m:ym,kind:v?.k||'c',who:v?.who||'yo',cat:i&&v?.k!=='l'?i.c:'',card:+i?.t||0};
 $('sf').reset();$('sn').value=i?.n||'';$('samt').value=i?fmt(v?v.full:i.p):'';$('spct').value=v&&v.k==='c'?v.pct:50;$('sdone').checked=!!v?.done;
 $('serr').textContent='';const b=$('sdel');b.hidden=!id;delete b.dataset.sure;b.textContent='Borrar';paintShared();$('shd').showModal();reveal()}
$('snew').onclick=()=>openShared();
$('esplit').onclick=()=>{const id=$('esplit').dataset.id;$('dlg').returnValue='no';$('dlg').close();openShared(id,data[ym].items[id])};
$('scancel').onclick=()=>$('shd').close();
$('sn').oninput=()=>{if(!sh.id)sh.cat=auto(known($('sn').value))||'';paintShared()};
$('samt').addEventListener('input',e=>{mask(e);paintShared()});
$('spct').oninput=$('sdone').onchange=paintShared;
$('sf').onsubmit=e=>{e.preventDefault();
 const loan=sh.kind==='l',full=num($('samt').value),pc=Number($('spct').value.replace(',','.'));
 const n=$('sn').value.trim()||(loan?'Préstamo':''),c=loan?'Préstamos':sh.cat;
 if(!(full>0)||!n||!c){$('serr').textContent=loan?'Falta el monto del préstamo.':'Faltan datos: qué compraron, precio y categoría.';return}
 if(!loan&&!($('spct').value.trim()&&pc>=0&&pc<=100)){$('serr').textContent='Tu parte tiene que ser un número entre 0 y 100.';return}
 if(!ready){$('serr').textContent='Todavía no se cargaron los datos.';return}
 const id=sh.id||Date.now().toString(36)+Math.random().toString(36).slice(2,5),m=sh.m,before=sh.id?data[m]?.items?.[id]:null;
 const v={k:sh.kind,full,pct:loan?0:pc,who:sh.who,done:$('sdone').checked?1:0};
 const it={n,c,t:!loan&&sh.who==='yo'?sh.card:0,v,...share(v),...(before?{}:{o:Date.now(),ok:0,s:id})};
 write(m,{items:{[id]:it}});sync(m,id,before,{...before,...it});$('shd').close()};
$('sdel').onclick=()=>{const b=$('sdel');if(!b.dataset.sure){b.dataset.sure=1;b.textContent='Tocá de nuevo para borrar';return}
 const before=data[sh.m]?.items?.[sh.id];write(sh.m,{items:{[sh.id]:{del:1}}});sync(sh.m,sh.id,before,null);$('shd').close()};
function settle(m,id,i,done){const v={...i.v,done:done?1:0};write(m,{items:{[id]:{v,...share(v)}}})}
function renderShared(){
 const all=Object.keys(data).sort().flatMap(m=>items(m).filter(([,i])=>i.v).map(([id,i])=>({m,id,i,d:due(i)})));
 // los fijos copiados a meses futuros todavía no se deben
 const open=all.filter(e=>e.d&&e.m<=(ym>curMonth?ym:curMonth)), sum=o=>open.filter(e=>e.d.owed===o).reduce((t,e)=>t+e.d.amt,0);
 $('towed').textContent=money(sum(true));$('towe').textContent=money(sum(false));
 const line=e=>{const li=el('li',{className:e.d?(e.d.owed?'owed':'owe'):''});
  li.append(el('button',{type:'button',className:'nm',onclick:()=>{ym=e.m;render();openShared(e.id,e.i)}},el('span',{textContent:e.i.n}),el('small',{textContent:label(e.m)+' · '+note(e.i)})),
   el('button',{type:'button',className:'paid'+(e.d?'':' yes'),textContent:e.d?'Saldar':'✓ Saldado',ariaLabel:(e.d?'Marcar como saldado: ':'Volver a pendiente: ')+e.i.n,onclick:()=>settle(e.m,e.id,e.i,!!e.d)}));return li};
 const fill=(box,list,empty)=>$(box).replaceChildren(...(list.length?list.map(line):[el('li',{className:'mut',textContent:empty})]));
 fill('lpend',open.slice().reverse(),'No hay nada pendiente.');
 fill('lsaved',all.filter(e=>!e.d&&e.m===ym).reverse(),'Nada saldado en '+label(ym)+'.');
 $('smonth').textContent=label(ym)}

// ---------- comodidades ----------
// borrar pide un segundo toque
$('edel').addEventListener('click',e=>{const b=$('edel');if(!b.dataset.sure){e.preventDefault();b.dataset.sure=1;b.textContent='Tocá de nuevo para borrar'}});
$('dlg').addEventListener('close',()=>{const b=$('edel');delete b.dataset.sure;b.textContent='Borrar'});
// tocar fuera de una ventana la cierra, y ese toque no llega a lo que está detrás:
// se cierra cuando el toque termina (click), no cuando empieza
document.querySelectorAll('dialog').forEach(d=>{let started=false;
 const outside=e=>{if(e.target!==d)return false;const r=d.getBoundingClientRect();return e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom};
 d.addEventListener('pointerdown',e=>started=outside(e));
 d.addEventListener('mousedown',e=>{if(outside(e)||(d.id!=='cfg'&&e.target.closest('button')))e.preventDefault()}); // así el teclado no se cierra
 d.addEventListener('click',e=>{if(started&&outside(e)){d.returnValue='no';d.close()}started=false})});
// botón "atrás" del teléfono: primero cierra la ventana abierta, después vuelve a Inicio
addEventListener('popstate',()=>{const d=document.querySelector('dialog[open]');if(d){d.returnValue='no';d.close();if(view!=='home')history.pushState({v:view},'');return}go('home',true)});
// teclado (PC): N agrega, flechas cambian de mes
addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey||e.altKey||document.querySelector('dialog[open]')||!$('gate').hidden||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;
 if(e.key==='n'||e.key==='N'){e.preventDefault();$('plus').click()}
 else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){ym=shift(ym,e.key==='ArrowLeft'?-1:1);render();autoRoll()}});
// si quedó abierta y cambió el mes, se vuelve a cargar
document.addEventListener('visibilitychange',()=>{const d=new Date();if(!document.hidden&&d.getMonth()!==now.getMonth())location.reload()});

// ---------- íconos ----------
const CHEV=['....kk..','...kmk..','..kmmk..','.kmmk...','kmmk....','kmmk....','.kmmk...','..kmmk..','...kmk..','....kk..'];
document.querySelectorAll('[data-step]').forEach(b=>{b.innerHTML=pix(CHEV,['#14233a','#14233a','#14233a']);if(+b.dataset.step>0)b.firstChild.style.transform='scaleX(-1)'});
$('gear').innerHTML=pix(GEAR,BLUE);
[['dF',HOME,ORG],['d1',CARD,PINK],['d2',CARD,GREEN],['dG',BAG,BLUE],['dI',COIN,GREEN]].forEach(([id,m,c])=>document.querySelector('#'+id+' summary').insertAdjacentHTML('afterbegin',pix(m,c)));
const MONO={
nh:['.....##.....','....####....','...######...','..########..','.##########.','############','.##########.','.###....###.','.###....###.','.###....###.','.###....###.'],
plus:['.....##.....','....####....','....####....','....####....','.##########.','############','############','.##########.','....####....','....####....','....####....','.....##.....'],
nd:['.###......##','##.##....##.','##.##...##..','.###...##...','......##....','.....##.....','....##......','...##...###.','..##...##.##','.##....##.##','##......###.'],
nb:['...........##.','..........####','..........####','......##..####','.....####.####','.....####.####','.##..####.####','####.####.####','####.####.####','####.####.####','####.####.####']};
for(const [id,m] of Object.entries(MONO)){let d='';m.forEach((r,y)=>[...r].forEach((c,x)=>{if(c==='#')d+='M'+x+' '+y+'h1v1h-1z'}));
 $(id).querySelector('span').innerHTML='<svg class="pi" viewBox="0 0 '+m[0].length+' '+m.length+'" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="'+d+'"/></svg>'}
// Agregar queda marcado mientras su ventana está abierta
{const tabs=['nh','plus','nb','nd'].map($);let prev;
 $('plus').addEventListener('click',()=>{prev=tabs.find(t=>t.classList.contains('cur'))||prev;tabs.forEach(t=>t.classList.toggle('cur',t===$('plus')))});
 $('addd').addEventListener('close',()=>tabs.forEach(t=>t.classList.toggle('cur',t===(prev||tabs[0]))))}

// ---------- PC: paneles abiertos al entrar; se pueden cerrar y queda recordado ----------
const desk=matchMedia('(min-width:900px) and (hover:hover) and (pointer:fine)');
const closed=()=>{try{return JSON.parse(localStorage.getItem('muniflow:cerradas'))||[]}catch(e){return[]}};
const layout=()=>{if(desk.matches){const c=closed();document.querySelectorAll('details').forEach(d=>d.open=!c.includes(d.id))}};
document.querySelectorAll('details>summary').forEach(s=>s.addEventListener('click',e=>{if(!desk.matches||e.target.closest('button'))return;
 const d=s.parentElement,c=closed().filter(i=>i!==d.id);if(d.open)c.push(d.id);try{localStorage.setItem('muniflow:cerradas',JSON.stringify(c))}catch(e){}}));
desk.addEventListener('change',layout);layout();

// ---------- arranque ----------
(async()=>{
 db=await connect();
 if(!db){hide();return}
 const slow=setTimeout(()=>$('msg').textContent='Está tardando. Revisá la conexión.',10000);
 db.collection('meses').limit(1000).onSnapshot(s=>{
  data={};s.docs.forEach(d=>data[d.id]=d.data());
  synced=s.metadata.synced;
  if(!s.metadata.fromCache){ready=true;clearTimeout(slow);$('msg').textContent=s.docs.length?'':'Todavía no hay datos. Para traer los tuyos: engranaje → Importar un respaldo.';setTimeout(hide,400)}
  buildBook();render();autoRoll();
 },()=>{clearTimeout(slow);$('msg').textContent='No se pudieron cargar los datos. Recargá la página.'});
 db.doc('config/auto').onSnapshot(s=>{if(s.exists){setRules(s.data());buildBook();render()}});
 db.doc('config/main').onSnapshot(s=>{if(s.exists){cards={...cards,...s.data().cards};removed={...(s.data().removed||{})};buildBook();render()}});
 $('exp').hidden=false;
})();
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
