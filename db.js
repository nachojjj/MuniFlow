// Guardado: copia en el equipo (sirve sin internet) + Supabase. Los cambios pendientes se envían al volver la conexión.
window.connect=(()=>{
const isObj=v=>v&&typeof v==='object'&&!Array.isArray(v);
function merge(a,b){const r=isObj(a)?{...a}:{};for(const[k,v]of Object.entries(b))r[k]=isObj(v)?merge(r[k],v):v;return r}
const load=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch(e){return d}};
const store=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}};

function connect(){return new Promise(resolve=>{
 const $=id=>document.getElementById(id), gate=$('gate'), say=t=>$('gmsg').textContent=t;
 if(!window.supabase){$('msg').textContent='No se pudo cargar la app. Revisá la conexión y recargá.';return resolve(null)}
 const sb=window.supabase.createClient(CONFIG.url,CONFIG.key);
 let started=false;
 const start=uid=>{if(started)return;started=true;gate.hidden=true;store('gastos:uid',uid);resolve(makeStore(sb,uid))};
 sb.auth.onAuthStateChange((_,session)=>{if(session)setTimeout(()=>start(session.user.id),0)});
 sb.auth.getSession().then(({data})=>{
  if(data.session)return start(data.session.user.id);
  const last=load('gastos:uid');
  if(last&&!navigator.onLine)return start(last);
  $('splash').hidden=true;gate.hidden=false});
 const creds=()=>({email:$('mail').value.trim(),password:$('pass').value});
 $('login').onsubmit=async e=>{e.preventDefault();say('Ingresando…');
  const{error}=await sb.auth.signInWithPassword(creds());
  if(error)say(/confirm/i.test(error.message)?'Falta confirmar el correo: abrí el mail que te llegó y tocá el enlace.':/invalid/i.test(error.message)?'Correo o contraseña incorrectos.':'No se pudo ingresar. Revisá la conexión.')};
 $('signup').onclick=async()=>{if(!$('login').reportValidity())return;say('Creando tu cuenta…');
  const{data,error}=await sb.auth.signUp({...creds(),options:{emailRedirectTo:location.origin+location.pathname}});
  if(error)say(/database|ya tiene/i.test(error.message)?'La app ya tiene una cuenta creada. Usá "Ingresar".':'No se pudo crear: '+error.message);
  else if(!data.session)say('Te mandé un correo. Tocá el enlace y después volvé acá a "Ingresar".')};
})}

function makeStore(sb,uid){
 const CK='gastos:cache:'+uid, QK='gastos:pend:'+uid;
 let cache=load(CK,{}), queue=load(QK,[]), synced=false, sending=false, last=0;
 const subs=new Set();
 // el aviso sale solo si el envío tarda más de 4 segundos
 let slow=0;const note=()=>{const s=document.getElementById('sync');
  if(!queue.length){clearTimeout(slow);slow=0;s.hidden=true;return}
  const text=()=>navigator.onLine?'Guardando tus cambios…':'Sin conexión. Tus cambios se envían cuando vuelva.';
  if(!s.hidden)s.textContent=text();
  else if(!slow)slow=setTimeout(()=>{slow=0;if(queue.length){s.textContent=text();s.hidden=false}},4000)};
 const emit=()=>{store(CK,cache);note();subs.forEach(f=>f())};
 const apply=(key,op)=>cache[key]=op.replace?op.data:merge(cache[key],op.data);
 const persist=()=>{if(!store(QK,queue))document.getElementById('msg').textContent='El equipo no deja guardar sin conexión.';note()};
 async function send(op){
  const[col,id]=op.key.split('/');
  return op.replace?sb.from('docs').upsert({user_id:uid,col,id,data:op.data,updated_at:new Date().toISOString()}):sb.rpc('merge_doc',{p_col:col,p_id:id,p_patch:op.data});
 }
 async function flush(){
  if(sending)return;sending=true;
  while(queue.length){
   let r;try{r=await send(queue[0])}catch(e){r={error:e}}
   if(r.error){console.error(r.error);if(navigator.onLine&&r.error.code)document.getElementById('msg').textContent='No se pudo guardar en la nube. Tu cambio queda en este equipo.';break}
   queue.shift();persist();
  }
  sending=false;note();
 }
 async function refresh(){
  last=Date.now();
  await flush();
  const{data,error}=await sb.from('docs').select('col,id,data').limit(1000);
  if(error){if(!synced){synced=false;emit()}return}
  const next={};data.forEach(r=>next[r.col+'/'+r.id]=r.data);
  cache=next;queue.forEach(op=>apply(op.key,op));synced=true;emit();
 }
 function write(key,data,replace){const op={key,data,replace};apply(key,op);queue.push(op);persist();emit();flush();return Promise.resolve()}
 const snap=key=>({id:key.split('/')[1],exists:key in cache,data:()=>structuredClone(cache[key])});
 sb.channel('docs').on('postgres_changes',{event:'*',schema:'public',table:'docs'},p=>{const r=p.new;if(!r||!r.col)return refresh();
   const key=r.col+'/'+r.id;cache[key]=r.data;queue.filter(o=>o.key===key).forEach(o=>apply(key,o));emit()}).subscribe();
 addEventListener('online',refresh);addEventListener('offline',note);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()-last>15000)refresh()});
 setInterval(()=>{if(queue.length&&navigator.onLine)flush()},15000);
 setTimeout(refresh,0);
 return{
  doc:key=>({get:async()=>({exists:true}),update:d=>write(key,d,false),set:d=>write(key,d,!key.startsWith('meses/')),
   onSnapshot:ok=>{const f=()=>ok(snap(key));subs.add(f);f()}}),
  collection:name=>({limit:()=>({onSnapshot:ok=>{const f=()=>{const keys=Object.keys(cache).filter(k=>k.startsWith(name+'/'));
    // con la copia del equipo ya se puede usar, haya o no conexión
    ok({docs:keys.map(snap),metadata:{fromCache:!synced&&!keys.length,synced}})};subs.add(f);f()}})}),
  async importData(d){
   const months=Object.entries(d.meses||{}).filter(([k])=>/^\d{4}-\d{2}$/.test(k));
   if(!months.length)throw new Error('El archivo no tiene meses');
   const rows=months.map(([id,data])=>({user_id:uid,col:'meses',id,data}));
   if(d.config)rows.push({user_id:uid,col:'config',id:'main',data:d.config});
   const{error}=await sb.from('docs').upsert(rows);if(error)throw error;
   queue=[];persist();await refresh();return months.length},
  async signOut(){
   await flush();
   if(queue.length&&!confirm('Hay cambios sin sincronizar que se van a perder. ¿Cerrar sesión igual?'))return;
   await sb.auth.signOut({scope:'local'});
   ['gastos:uid',CK,QK].forEach(k=>localStorage.removeItem(k));location.reload()}
 };
}
return connect;
})();
