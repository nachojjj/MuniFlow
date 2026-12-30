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
function el(t,props,...kids){const e=Object.assign(document.createElement(t),props);e.append(...kids);return e}
const items=m=>Object.entries(data[m]?.items||{}).filter(([,i])=>i&&!i.del).sort((a,b)=>a[1].o-b[1].o);
const inc=m=>data[m]?.inc||{};
const total=m=>items(m).reduce((t,[,i])=>t+(i.x?0:i.p),0);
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
  if(!there[id])out[id]={n:name,p:i.p,c:now_(i.c),o:x,t:+i.t||0,x:i.x||0,ok:0,...extra}});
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
  if(is){const base={n:ca?ca.base:after.n,p:after.p,c:now_(after.c),t:+after.t||0,x:after.x||0,s:after.s||id};
   if(!ca)next={...base,q:0,Q:0};else if(ca.q+d<=ca.Q)next={...base,q:ca.q+d,Q:ca.Q,g:after.g||id}}
  if(hit)write(k,{items:{[hit[0]]:next||{del:1}}});
  else if(next&&!was)write(k,{items:{['s'+id]:{...next,o:Date.now(),ok:0,del:0}}});
 }
}
function buildBook(){
 book=new Map();
 for(const m of Object.keys(data).sort()) for(const [,i] of items(m)){
  const nm=inst(i,m)?.base||i.n, k=norm(nm); const b=book.get(k)||{n:nm,count:0,cats:[]};
  b.n=nm; b.count++; const ic=now_(i.c); b.cats=[ic,...b.cats.filter(c=>c!==ic)]; b.t=i.t; book.set(k,b);
 }
}
function allCats(){const c={};for(const m of Object.keys(data))for(const [,i] of items(m))c[i.c]=(c[i.c]||0)+(m>=(now.getFullYear()-1)+'-01'?1000:1);
 if(!c[FIX])c[FIX]=1;return Object.keys(c).filter(k=>!removed[k]).sort((a,b)=>c[b]-c[a])}
function chips(){
 const used=book.get(norm($('n').value))?.cats||[], adding=!$('nc').hidden;
 const all=[...new Set([...used,...allCats().slice(0,8),...(cat?[cat]:[])])];
 $('chips').replaceChildren(...all.map(c=>el('button',{type:'button',className:(c===cat&&!adding?'on ':'')+(used.includes(c)?'used':''),onclick:()=>{cat=c;$('nc').hidden=true;$('nc').value='';chips()}},catIcon(c),c)),
  el('button',{type:'button',textContent:'+',ariaLabel:'Nueva categoría',className:adding?'on':'',onclick:()=>{$('nc').hidden=false;chips();$('nc').focus()}}));
}
function suggest(){
 const q=norm($('n').value);
 sugs=q?[...book.entries()].filter(([k])=>k.includes(q)).sort((a,b)=>(b[0].startsWith(q)-a[0].startsWith(q))||b[1].count-a[1].count).slice(0,6).map(e=>e[1]):[];
 $('sug').hidden=!sugs.length;
 $('sug').replaceChildren(...sugs.map((b,x)=>el('button',{type:'button',className:x===sel?'sel':'',onpointerdown:e=>{e.preventDefault();pick(b)}},el('span',{textContent:b.n}),el('small',{textContent:b.cats[0]}))));
}
function pick(b){$('n').value=b.n;cat=b.cats[0];$('nc').hidden=true;$('nc').value='';setCard(+b.t||0);$('sug').hidden=true;sugs=[];chips();$('p').focus()}
function setCard(v){card=v;$('pay').replaceChildren(...['Efectivo o débito',cards[1],cards[2]].map((t,x)=>el('button',{type:'button',textContent:t,className:x===card?'on':'',onclick:()=>setCard(x)})))}
$('n').oninput=()=>{sel=0;const b=book.get(norm($('n').value));cat=b?b.cats[0]:'';suggest();chips()};
$('n').onkeydown=e=>{if($('sug').hidden)return;
 if(e.key==='ArrowDown'){sel=(sel+1)%sugs.length;suggest();e.preventDefault()}
 else if(e.key==='ArrowUp'){sel=(sel+sugs.length-1)%sugs.length;suggest();e.preventDefault()}
 else if(e.key==='Enter'){pick(sugs[sel]);e.preventDefault()}
 else if(e.key==='Escape')$('sug').hidden=true};
$('n').onblur=()=>$('sug').hidden=true;
$('plus').onclick=()=>{$('f').reset();cat='';$('nc').hidden=true;$('sug').hidden=true;$('err').textContent='';setCard(0);chips();$('addd').showModal();$('n').focus()};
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
 const c=inst(i,ym),base=c?c.base:i.n;
 $('en').value=base;$('ep').value=fmt(i.p);$('ec').replaceChildren(...[...new Set([i.c,...allCats()])].map(c=>el('option',{textContent:c,value:c})));$('ec').value=i.c;
 $('et').replaceChildren(...['Efectivo o débito',cards[1],cards[2]].map((t,x)=>el('option',{textContent:t,value:String(x)})));$('et').value=String(+i.t||0);$('ex').checked=!!i.x;
 $('eQ').value=c?c.Q:'';$('eq').value=c?c.q:'';
 const m=ym;$('dlg').returnValue='no';$('dlg').showModal();
 $('dlg').onclose=()=>{const r=$('dlg').returnValue;
  if(r==='del'){write(m,{items:{[id]:{del:1}}});sync(m,id,i,null)}
  if(r==='ok'){const p=num($('ep').value),Q=parseInt($('eQ').value)||0,q=Math.min(Math.max(parseInt($('eq').value)||1,1),Q);
   const ch={n:$('en').value.trim()||base,p:p>=0?p:i.p,c:$('ec').value,t:+$('et').value,x:$('ex').checked?1:0,q:Q>1?q:0,Q:Q>1?Q:0,s:i.s||id,...(Q>1?{g:i.g||(c?gid(i,c):id)}:{})};
   write(m,{items:{[id]:ch}});sync(m,id,i,{...i,...ch})}};
}
$('copy').onclick=()=>{$('copy').hidden=true;load(ym)};
const label=m=>MES[+m.slice(5)-1]+' '+m.slice(0,4);
const shift=(m,d)=>{const x=new Date(+m.slice(0,4),+m.slice(5)-1+d,1);return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')};
let vsPick='', synced=false;
const colorOf=catColor;
const byCat=m=>{const by={};items(m).forEach(([,i])=>{if(!i.x)by[i.c]=(by[i.c]||0)+i.p});return by};
function row(id,i,check){
 const li=el('li',{className:(i.ok?'ok ':'')+(i.x?'x':'')});
 if(check)li.append(el('button',{className:'chk',textContent:i.ok?'✓':'',ariaLabel:(i.ok?'Quitar pagado: ':'Marcar pagado: ')+i.n,onclick:()=>write(ym,{items:{[id]:{ok:i.ok?0:1}}})}));
 const c=inst(i,ym);
 li.append(el('button',{className:'nm',onclick:()=>edit(id,i)},el('span',{textContent:c?c.base:i.n}),el('small',{textContent:i.c+(c?' · cuota '+c.q+' de '+c.Q:'')+(i.x?' · no suma':'')})),el('strong',{textContent:money(i.p)}));return li}
function panel(key,list,check){
 const sum=list.reduce((t,[,i])=>t+(i.x?0:i.p),0),owed=list.filter(([,i])=>!i.ok).reduce((t,[,i])=>t+i.p,0);
 $('s'+key).textContent=money(sum)+(key!=='G'&&owed?' · falta pagar '+money(owed):'');
 $('l'+key).replaceChildren(...(list.length?list.map(([id,i])=>row(id,i,check)):[el('li',{className:'mut',textContent:'Nada cargado.'})]))}
function render(){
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
  b.onclick=e=>{e.preventDefault();const o={};l.forEach(([id])=>o[id]={ok:done?0:1});write(ym,{items:o})}});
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
function fillCfg(){$('t1').value=cards[1];$('t2').value=cards[2];const l=allCats().filter(c=>c!==FIX).sort();const v=$('rf').value;$('rf').replaceChildren(...l.map(c=>el('option',{textContent:c,value:c})));if(l.includes(v))$('rf').value=v;
 const w=$('df').value,opt=c=>el('option',{textContent:c,value:c});$('df').replaceChildren(...l.filter(c=>c!=='Sin categoría').map(opt));if(l.includes(w))$('df').value=w;fillDest()}
function fillDest(){const a=$('df').value;$('dt').replaceChildren(...[...new Set(['Sin categoría',...allCats()])].filter(c=>c!==a&&c!==FIX).map(c=>el('option',{textContent:c,value:c})))}
const saveCfg=()=>db.doc('config/main').set({cards,removed});
let armed='';
$('df').onchange=()=>{armed='';$('delc').textContent='Eliminar';fillDest()};
$('delc').onclick=async()=>{const a=$('df').value,b=$('dt').value;if(!ready||!a||!b)return;
 if(armed!==a){armed=a;$('delc').textContent='Tocá de nuevo para eliminar "'+a+'"';return}
 armed='';$('delc').textContent='Eliminar';$('delc').disabled=true;$('cmsg').textContent='Eliminando… no cierres la app.';let ok=true;
 for(const m of Object.keys(data).filter(m=>m>=curMonth)){const o={};items(m).forEach(([id,i])=>{if(i.c===a)o[id]={c:b}});if(Object.keys(o).length&&!await write(m,{items:o})){ok=false;break}}
 if(ok){delete removed[b];removed[a]=b;try{await saveCfg()}catch(e){ok=false}}
 $('delc').disabled=false;$('cmsg').textContent=ok?'Listo: eliminaste "'+a+'".':'Se cortó a mitad de camino. Repetí el cambio para terminarlo.';buildBook();render();fillCfg()};
$('gear').onclick=()=>{fillCfg();$('cmsg').textContent='';$('rt').value='';armed='';$('delc').textContent='Eliminar';$('cfg').showModal()};
$('cclose').onclick=()=>$('cfg').close();
$('savet').onclick=async()=>{if(!ready)return;const c={1:$('t1').value.trim()||'Tarjeta 1',2:$('t2').value.trim()||'Tarjeta 2'};
 try{await db.doc('config/main').set({cards:c,removed});cards=c;render();$('cmsg').textContent='Nombres guardados.'}catch(e){$('cmsg').textContent='No se pudo guardar. Probá de nuevo.'}};
$('ren').onclick=async()=>{const a=$('rf').value,b=$('rt').value.trim();if(!ready||!a||!b||a===b||b===FIX){$('cmsg').textContent='Elegí una categoría y escribí un nombre distinto.';return}
 $('ren').disabled=true;$('cmsg').textContent='Renombrando… no cierres la app.';let ok=true;
 for(const m of Object.keys(data)){const o={};items(m).forEach(([id,i])=>{if(i.c===a)o[id]={c:b}});if(Object.keys(o).length&&!await write(m,{items:o})){ok=false;break}}
 $('ren').disabled=false;$('cmsg').textContent=ok?'Listo: "'+a+'" ahora es "'+b+'".':'Se cortó a mitad de camino. Repetí el cambio para terminarlo.';if(ok)$('rt').value='';fillCfg()};
document.querySelectorAll('[data-i]').forEach(e=>e.onchange=()=>{const v=e.value===''?0:num(e.value);if(v>=0)write(ym,{inc:{[e.dataset.i]:v}})});
MES.forEach((n,x)=>$('mo').add(new Option(n,String(x+1).padStart(2,'0'))));
for(let y=2021;y<=now.getFullYear()+2;y++)$('yr').add(new Option(y,y));
$('mo').onchange=$('yr').onchange=()=>{ym=$('yr').value+'-'+$('mo').value;render();autoRoll()};
$('vs').onchange=()=>{vsPick=$('vs').value;render()};
document.querySelectorAll('[data-step]').forEach(b=>b.onclick=()=>{ym=shift(ym,+b.dataset.step);render();autoRoll()});
function go(b,fromBack){if(b&&!fromBack&&$('balance').hidden)history.pushState({bal:1},'');[['nh',!b],['nb',b]].forEach(([i,on])=>on?$(i).setAttribute('aria-current','page'):$(i).removeAttribute('aria-current'));$('home').hidden=b;$('balance').hidden=!b;$('nh').classList.toggle('cur',!b);$('nb').classList.toggle('cur',b);scrollTo(0,0)}
$('nh').onclick=()=>go(false);$('nb').onclick=()=>go(true);
const hide=()=>$('splash').hidden=true;setTimeout(hide,3500);
render();setCard(0);

// ---------- respaldo y copia ----------
function download(name,type,text){const a=el('a',{href:URL.createObjectURL(new Blob([text],{type})),download:name});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000)}
function exportCsv(){
 const q=s=>'"'+String(s).replace(/^[=+\-@]/,"'$&").replace(/"/g,'""')+'"';
  const rows=['Mes;Bien o servicio;Precio;Categoría;Tarjeta;Pagado;Cuota'];
  Object.keys(data).sort().forEach(m=>items(m).forEach(([,i])=>rows.push([m,q(i.n),String(i.p).replace('.',','),q(i.c),i.t?q(cards[i.t]||'sí'):'',i.ok?'sí':'',i.Q?i.q+' de '+i.Q:''].join(';'))));
  download('muniflow.csv','text/csv;charset=utf-8','\ufeff'+rows.join('\n'))}
$('exp').onclick=$('exp2').onclick=exportCsv;
$('bak').onclick=()=>download('respaldo-muniflow-'+curMonth+'.json','application/json',JSON.stringify({meses:data,config:{cards,removed}}));
$('imp').onclick=()=>$('impf').click();
$('impf').onchange=async()=>{const f=$('impf').files[0];if(!f||!db)return;$('cmsg').textContent='Importando…';
 try{const n=await db.importData(JSON.parse(await f.text()));$('cmsg').textContent='Listo: se importaron '+n+' meses.'}
 catch(e){console.error(e);$('cmsg').textContent='No se pudo importar. Revisá el archivo y la conexión.'}
 $('impf').value=''};
$('out').onclick=()=>db&&db.signOut();

// ---------- comodidades ----------
// borrar pide un segundo toque
$('edel').addEventListener('click',e=>{const b=$('edel');if(!b.dataset.sure){e.preventDefault();b.dataset.sure=1;b.textContent='Tocá de nuevo para borrar'}});
$('dlg').addEventListener('close',()=>{const b=$('edel');delete b.dataset.sure;b.textContent='Borrar'});
// tocar fuera de una ventana la cierra
document.querySelectorAll('dialog').forEach(d=>d.addEventListener('pointerdown',e=>{if(e.target!==d)return;const r=d.getBoundingClientRect();
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom){d.returnValue='no';d.close()}}));
// botón "atrás" del teléfono: vuelve de Balance a Inicio
addEventListener('popstate',()=>go(false,true));
// teclado (PC): N agrega, flechas cambian de mes
addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey||e.altKey||document.querySelector('dialog[open]')||!$('gate').hidden||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;
 if(e.key==='n'||e.key==='N'){e.preventDefault();$('plus').click()}
 else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){ym=shift(ym,e.key==='ArrowLeft'?-1:1);render();autoRoll()}});
// si quedó abierta y cambió el mes, se vuelve a cargar
document.addEventListener('visibilitychange',()=>{const d=new Date();if(!document.hidden&&d.getMonth()!==now.getMonth())location.reload()});

// ---------- íconos ----------
const CHEV=['....kk..','...kmk..','..kmmk..','.kmmk...','kmmk....','kmmk....','.kmmk...','..kmmk..','...kmk..','....kk..'];
document.querySelectorAll('[data-step]').forEach(b=>{b.innerHTML=pix(CHEV,['#0b1a44','#0b1a44','#0b1a44']);if(+b.dataset.step>0)b.firstChild.style.transform='scaleX(-1)'});
$('gear').innerHTML=pix(GEAR,BLUE);
[['dF',HOME,ORG],['d1',CARD,PINK],['d2',CARD,GREEN],['dG',BAG,BLUE],['dI',COIN,GREEN]].forEach(([id,m,c])=>document.querySelector('#'+id+' summary').insertAdjacentHTML('afterbegin',pix(m,c)));
$('splash').firstElementChild.outerHTML=pix(BARS,GREEN,'logo');
const MONO={
nh:['.....##.....','....####....','...######...','..########..','.##########.','############','.##########.','.###....###.','.###....###.','.###....###.','.###....###.'],
plus:['.....##.....','....####....','....####....','....####....','.##########.','############','############','.##########.','....####....','....####....','....####....','.....##.....'],
nb:['...........##.','..........####','..........####','......##..####','.....####.####','.....####.####','.##..####.####','####.####.####','####.####.####','####.####.####','####.####.####']};
for(const [id,m] of Object.entries(MONO)){let d='';m.forEach((r,y)=>[...r].forEach((c,x)=>{if(c==='#')d+='M'+x+' '+y+'h1v1h-1z'}));
 $(id).querySelector('span').innerHTML='<svg class="pi" viewBox="0 0 '+m[0].length+' '+m.length+'" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="'+d+'"/></svg>'}
// Agregar queda marcado mientras su ventana está abierta
{const tabs=['nh','plus','nb'].map($);let prev;
 $('plus').addEventListener('click',()=>{prev=tabs.find(t=>t.classList.contains('cur'))||prev;tabs.forEach(t=>t.classList.toggle('cur',t===$('plus')))});
 $('addd').addEventListener('close',()=>tabs.forEach(t=>t.classList.toggle('cur',t===(prev||tabs[0]))))}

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
 db.doc('config/main').onSnapshot(s=>{if(s.exists){cards={...cards,...s.data().cards};removed={...(s.data().removed||{})};buildBook();render()}});
 $('exp').hidden=false;
})();
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
