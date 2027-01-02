// Íconos pixel art: k borde, l luz, m base, d sombra
function pix(map,c,cls){const col={k:'#14233a',l:c[0],m:c[1],d:c[2]};let h='';map.forEach((row,y)=>[...row].forEach((ch,x)=>{if(col[ch])h+=`<rect x="${x}" y="${y}" width="1.03" height="1.03" fill="${col[ch]}"/>`}));
 return`<svg class="${cls||'pi'}" viewBox="0 0 ${map[0].length} ${map.length}" aria-hidden="true">${h}</svg>`}
const BLUE=['#96a9c1','#6c81a1','#405273'],PINK=['#fee1b8','#f2b888','#eb9661'],GREEN=['#d4c692','#a6b04f','#819447'],ORG=['#fdd179','#de9f47','#a57855'],PUR=['#bcad9f','#7a5859','#593e47'],TEAL=['#cae6d9','#89a477','#546756'],RED=['#eb9661','#b55945','#734c44'],NAVY=['#6c81a1','#405273','#14233a'],SKY=['#f1f6f0','#a4c5af','#89a477'],BRN=['#a57855','#734c44','#3d3333'],GRY=['#d5d6db','#87857c','#636663'];
const HOME=['......kk......','.....kllk.....','....klmmdk....','...klmmmmdk...','..klmmmmmmdk..','.klmmmmmmmmdk.','kkkmmmmmmmmkkk','..klmmmmmmdk..','..klmkkkkmdk..','..klmkllkmdk..','..klmkllkmdk..','..kkkkkkkkkk..'];
const CARD=['.kkkkkkkkkkkk.','klllllllllllmk','kmmmmmmmmmmmdk','kkkkkkkkkkkkkk','kkkkkkkkkkkkkk','kmmmmmmmmmmmdk','kmllllmmmmmmdk','kmmmmmmmmmmmdk','kdddddddddddkk','.kkkkkkkkkkkk.'];
const BAG=['.....kkkk.....','....k....k....','....k....k....','.kkkkkkkkkkkk.','.kllllllllmdk.','.klmkmmmmkmdk.','.klmmmmmmmmdk.','.klmmmmmmmmdk.','.klmmmmmmmmdk.','.kmddddddddkk.','..kkkkkkkkkk..'];
const BARS=['..........kkkk','..........klmk','..........kmmk','.....kkkk.kmdk','.....klmk.kmdk','.....kmmk.kmdk','kkkk.kmdk.kmdk','klmk.kmdk.kmdk','kmmk.kmdk.kmdk','kmdk.kmdk.kmdk','kkkk.kkkk.kkkk'];
const PLUS=['....kkkk....','....kllk....','....klmk....','....klmk....','kkkkklmkkkkk','klllllmllllk','kmmmmmmmmmdk','kkkkkmdkkkkk','....kmdk....','....kmdk....','....kddk....','....kkkk....'];
const GEAR=['.....kkkk.....','..kk.klmk.kk..','.klmkklmkkmdk.','.kmmmmmmmmmdk.','..kmmmkkmmmk..','kkkmmk..kmmkkk','klmmmk..kmmmdk','kkkmmmkkmmmkkk','..kmmmmmmmmk..','.klmkkmdkkmdk.','..kk.kmdk.kk..','.....kkkk.....'];
const BIN=['....kkkk....','.kkkkkkkkkk.','.kllllllllk.','.kkkkkkkkkk.','..klmlmlmk..','..klklklkk..','..klklklkk..','..klklklkk..','..klklklkk..','..kmmmmmmk..','..kkkkkkkk..'];
const DOWN=['....kkkk....','....kmmk....','....kmmk....','.kkkkmmkkkk.','..kmmmmmmk..','...kmmmmk...','....kmmk....','k....kk....k','kk........kk','kmkkkkkkkkmk','kkkkkkkkkkkk'];
const UP=['.....kk.....','....kmmk....','...kmmmmk...','..kmmmmmmk..','.kkkkmmkkkk.','....kmmk....','....kmmk....','k...kkkk...k','kk........kk','kmkkkkkkkkmk','kkkkkkkkkkkk'];
const EXIT=['kkkkkkkk....','kmmmmmmk....','kmmmmmmk.k..','kmmmmmmk.kk.','kmmmkkkkkkkk','kmmmkkkkkkkk','kmmmmmmk.kk.','kmmmmmmk.k..','kmmmmmmk....','kkkkkkkk....'];
const BURGER=['...kkkkkk...','.kklllllmkk.','klmlmmlmmmdk','klmmmmmmmmdk','kkkkkkkkkkkk','kddddddddddk','kkkkkkkkkkkk','klmmmmmmmmdk','.kddddddddk.','..kkkkkkkk..'];
const APPLE=['......kk....','.....kk.....','..kkkkkkkk..','.kllmkkmmmk.','klllmmmmmmdk','kllmmmmmmmdk','klmmmmmmmmdk','klmmmmmmmddk','.kmmmmmmddk.','..kmmkkmdk..','...kk..kk...'];
const DROP=['.....kk.....','....klmk....','....klmk....','...klmmmk...','..klmmmmdk..','.kllmmmmmdk.','.klmmmmmmdk.','.klmmmmmmdk.','.kmlmmmmddk.','..kmmmmddk..','...kkkkkk...'];
const GLASS=['kkkkkkkkkkkk','klllllllllmk','.klmmmmmmdk.','..klmmmmdk..','...klmmdk...','....kmdk....','.....kk.....','.....kk.....','.....kk.....','...kkkkkk...'];
const BUS=['.kkkkkkkkkk.','klllllllllmk','kmkkkmmkkkdk','kmkllmmkllkk','kmkkkmmkkkdk','kmmmmmmmmmdk','kmlmmmmmmldk','kddddddddddk','.kkkkkkkkkk.','.kkk....kkk.'];
const HEALTH=['kkkkkkkkkkkk','kllllkklllmk','klmmkllkmmdk','klmmkllkmmdk','klkkkllkkkdk','kkllllllllkk','kkllllllllkk','klkkkllkkkdk','klmmkllkmmdk','kmdddkkdddkk','kkkkkkkkkkkk'];
const SHIRT=['..kkk..kkk..','.kllmkkmmmk.','klllmmmmmmdk','klmmmmmmmmdk','kkkmmmmmmkkk','..klmmmmdk..','..klmmmmdk..','..klmmmmdk..','..kmddddkk..','..kkkkkkkk..'];
const STAR=['.....kk.....','....kllk....','....klmk....','kkkkklmkkkkk','klllllmmmmdk','.kmmmmmmmdk.','..klmmmmdk..','..klmmmmdk..','.klmmkkmmdk.','.kmdk..kmdk.','.kkk....kkk.'];
const HEART=['.kkk....kkk.','kllmk..kmmmk','klllmkkmmmdk','kllmmmmmmmdk','klmmmmmmmmdk','.kmmmmmmmdk.','..kmmmmmdk..','...kmmmdk...','....kmdk....','.....kk.....'];
const GIFT=['..kk....kk..','.k..k..k..k.','..kkkkkkkk..','kkkkkllkkkkk','klmmkllkmmdk','kkkkkllkkkkk','.klmkllkmdk.','.klmkllkmdk.','.klmkllkmdk.','.kkkkkkkkkk.'];
const SCREEN=['kkkkkkkkkkkk','klllllllllmk','klkkkkkkkkdk','klklmmmmmkdk','klkmmmmmmkdk','klkkkkkkkkdk','kmddddddddkk','kkkkkkkkkkkk','....kmdk....','..kkkkkkkk..'];
const COIN=['...kkkkkk...','..kllllllk..','.klmmkkmmdk.','klmmkkkkmmdk','klmkkmmmmmdk','klmmkkkkmmdk','klmmmmmkkmdk','klmmkkkkmmdk','.klmmkkmmdk.','..kddddddk..','...kkkkkk...'];
const PAW=['...kk..kk...','..kmmkkmmk..','kk.kk..kk.kk','kmk......kmk','.kk..kk..kk.','...kkmmkk...','..klmmmmdk..','.klmmmmmmdk.','.kmmmkkmmdk.','..kkk..kkk..'];
const TAG=['kkkkkkk.....','klllllmk....','klkklmmmk...','klkklmmmmk..','klmmmmmmmmk.','kmmmmmmmmmdk','.kmmmmmmmdk.','..kmmmmmdk..','...kmmmdk...','....kkkk....'];
const CATS=[[/fijo/,HOME,ORG],[/chatarra|delivery/,BURGER,BRN],[/comida|super|alimento/,APPLE,GREEN],[/hogar|casa/,HOME,BLUE],[/cuidado|higiene|belleza/,DROP,PINK],[/salida|bar|ocio/,GLASS,PUR],[/transporte|viaje|nafta|auto/,BUS,TEAL],[/salud|farmacia|medic/,HEALTH,RED],[/ropa|indumentaria/,SHIRT,SKY],[/extra/,STAR,PINK],[/pareja|novi/,HEART,RED],[/regalo/,GIFT,PUR],[/compu|tecno|pc/,SCREEN,NAVY],[/ahorro|invers|deuda|prestamo|impuesto/,COIN,GREEN],[/perro|mascota|gato|cachorro/,PAW,BRN]];
function look(name){const n=String(name).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
 if(n==='otros'||n==='sin categoria')return[TAG,GRY];
 const f=CATS.find(c=>c[0].test(n));if(f)return[f[1],f[2]];
 const all=[BLUE,PINK,ORG,PUR,TEAL,GREEN,NAVY];return[TAG,all[[...n].reduce((a,c)=>a+c.charCodeAt(0),0)%all.length]]}
const catColor=n=>look(n)[1][1];
function catIcon(n){const s=document.createElement('span');s.className='ci';const[m,c]=look(n);s.innerHTML=pix(m,c);return s}
