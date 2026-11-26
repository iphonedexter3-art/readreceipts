
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const STOP=new Set("the a an and or but to of in on at is it i you me my we he she they this that for with so be are was not no yes ok do dont im its u ur ya na la de el que y en un es se lo con por para ka ki ko hai ye toh bhi hi nahi kya have has had will just like what your from there then than get got can all out up if as by about when how who why been were would could one too very also more https http www com".split(" "));
let MSGS=[],NAMES=[];
const HDR=/^\[?(\d{1,4})[\/.\-](\d{1,2})[\/.\-](\d{1,4}),?\s+(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?\s*([APap]\.?[Mm]\.?)?\]?\s*(?:-\s*)?(.*)$/;
function parse(t){
  const raw=[];
  for(let l of t.split(/\r?\n/)){
    l=l.replace(/[\u200e\u200f\u202a-\u202e]/g,'').replace(/[\u202f\u00a0]/g,' ');
    const m=l.match(HDR);
    if(m){
      const rest=m[8],i=rest.indexOf(': ');
      if(i<0){raw.push({sys:1});continue}
      raw.push({a:+m[1],b:+m[2],c:+m[3],h:+m[4],mi:+m[5],s:+(m[6]||0),ap:m[7],n:rest.slice(0,i).trim(),t:rest.slice(i+2)});
    }else if(raw.length&&!raw[raw.length-1].sys)raw[raw.length-1].t+='\n'+l;
  }
  const r=raw.filter(x=>!x.sys);
  if(!r.length)return [];
  const dayFirst=!(r.some(x=>x.b>12)&&!r.some(x=>x.a>12));
  return r.map(x=>{
    let y,mo,d;
    if(x.a>31){y=x.a;mo=x.b;d=x.c}else{y=x.c<100?2000+x.c:x.c;d=dayFirst?x.a:x.b;mo=dayFirst?x.b:x.a}
    let h=x.h;if(x.ap){const pm=/p/i.test(x.ap);if(pm&&h<12)h+=12;if(!pm&&h==12)h=0}
    return{ts:new Date(y,mo-1,d,h,x.mi,x.s).getTime(),n:x.n,t:x.t}
  }).filter(x=>!isNaN(x.ts));
}
const med=a=>{if(!a.length)return null;a=[...a].sort((x,y)=>x-y);const m=a.length>>1;return a.length%2?a[m]:(a[m-1]+a[m])/2};
const dur=s=>s==null?'n/a':s<60?Math.round(s)+'s':s<3600?Math.round(s/60)+'m':Math.floor(s/3600)+'h '+Math.round(s%3600/60)+'m';
const fd=ts=>new Date(ts).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'});
const isMedia=t=>/omitted|^<attached|\(file attached\)/i.test(t);
const isDel=t=>/This message was deleted|You deleted this message/i.test(t);
const EMO=/\p{Extended_Pictographic}/gu;

function analyze(me){
  const them=NAMES.find(n=>n!==me);
  const P=[me,them];
  const m=MSGS.filter(x=>P.includes(x.n)).sort((x,y)=>x.ts-y.ts);
  const S={};P.forEach(p=>S[p]={n:0,words:0,rt:[],start:0,del:0,media:0,q:0,emo:0,one:0,night:0,lor:0,dbl:0,long:null,wc:{},mt:{},links:[],emoc:{},emoOnly:0,textMsgs:0,laugh:0,sorry:0,love:0,caps:0,gm:0,gn:0});
  const gaps=[];let prev=null;
  m.forEach((x,i)=>{
    const s=S[x.n];s.n++;
    if(isDel(x.t)){s.del++;return}
    if(isMedia(x.t)){s.media++;const k=((x.t.match(/sticker|gif|image|photo|video|audio|voice|document|contact|location/i)||['other'])[0]).toLowerCase();s.mt[k]=(s.mt[k]||0)+1;return}
    const w=(x.t.toLowerCase().match(/[\p{L}\p{N}']+/gu)||[]);
    s.words+=w.length;if(w.length===1)s.one++;
    if(/\?/.test(x.t))s.q++;
    const em=x.t.match(EMO)||[];s.emo+=em.length;em.forEach(e=>s.emoc[e]=(s.emoc[e]||0)+1);
    if(em.length&&!w.length)s.emoOnly++;else if(w.length)s.textMsgs++;
    (x.t.match(/https?:\/\/\S+/g)||[]).forEach(u=>s.links.push({u:u.replace(/[).,]+$/,''),ts:x.ts}));
    if(/\b(ha){2,}|lol|lmao|😂|🤣|\bhehe/i.test(x.t))s.laugh++;
    if(/\b(sorry|my bad|apolog)/i.test(x.t))s.sorry++;
    if(/love you|miss you|luv u|love u|miss u/i.test(x.t))s.love++;
    if(/good morning|\bgm\b/i.test(x.t))s.gm++;if(/good ?night|\bgn\b/i.test(x.t))s.gn++;
    const lt=x.t.replace(/[^A-Za-z]/g,'');if(lt.length>=6&&lt===lt.toUpperCase())s.caps++;
    const hr=new Date(x.ts).getHours();if(hr<5)s.night++;
    if(!s.long||x.t.length>s.long.t.length)s.long=x;
    w.forEach(k=>{if(k.length>2&&!STOP.has(k)&&!/^\d+$/.test(k))s.wc[k]=(s.wc[k]||0)+1});
  });
  m.forEach((x,i)=>{
    if(i===0||x.ts-m[i-1].ts>=6*3600e3)S[x.n].start++;
    if(i>0){
      const g=(x.ts-m[i-1].ts)/1000;
      if(x.n!==m[i-1].n&&g<12*3600)S[x.n].rt.push(g);
      if(x.n===m[i-1].n&&g<300)S[x.n].dbl++;
      const same=x.n===m[i-1].n;
      if((same&&g>=12*3600)||(!same&&g>=24*3600)){S[m[i-1].n].lor++;gaps.push({g,x:m[i-1]})}
    }
  });
  gaps.sort((a,b)=>b.g-a.g);
  const mo={};m.forEach(x=>{const d=new Date(x.ts);const k=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');mo[k]=(mo[k]||0)+1});
  // shared words
  const shared=Object.keys(S[me].wc).filter(k=>S[me].wc[k]>=4&&(S[them].wc[k]||0)>=4&&k.length>3).sort((a,b)=>Math.min(S[me].wc[b],S[them].wc[b])-Math.min(S[me].wc[a],S[them].wc[a])).slice(0,10);
  const top=p=>Object.entries(S[p].wc).sort((a,b)=>b[1]-a[1]).slice(0,10).map(e=>e[0]);
  const tot=m.length;
  P.forEach(p=>{const s=S[p];s.med=med(s.rt);s.share=s.n/tot;
    const speed=s.med==null?30:Math.max(0,Math.min(100,100-Math.log10(Math.max(s.med,30)/30)*45));
    const eng=Math.min(100,s.share/.5*100);
    const qs=Math.min(100,s.q/Math.max(1,s.n)*300);
    const st=Math.min(100,tot?s.start/Math.max(1,S[P[0]].start+S[P[1]].start)*200:0);
    s.score=Math.round(speed*.35+eng*.3+qs*.15+st*.2)});
  const hrs=Array(24).fill(0),wd=Array(7).fill(0),pd={};
  m.forEach(x=>{const d=new Date(x.ts);hrs[d.getHours()]++;wd[d.getDay()]++;const k=d.toDateString();pd[k]=(pd[k]||0)+1});
  const dl=Object.keys(pd).map(s=>new Date(s).getTime()).sort((p,q)=>p-q);let best=1,cur=1;
  for(let i=1;i<dl.length;i++){if(Math.round((dl[i]-dl[i-1])/864e5)===1){cur++;if(cur>best)best=cur}else cur=1}
  const bd=Object.entries(pd).sort((p,q)=>q[1]-p[1])[0]||['n/a',0];
  let silence=0;for(let i=1;i<m.length;i++){const g=m[i].ts-m[i-1].ts;if(g>silence)silence=g}
  return{P,S,m,gaps,mo,shared,top,tot,hrs,wd,best,bd,silence,ndays:dl.length}
}
function flags(A){
  const[me,them]=A.P,a=A.S[me],b=A.S[them],f=[],g=[];
  const rr=a.n/b.n;
  if(rr>1.4)f.push(`You send ${rr.toFixed(1)}x more messages than ${them}.`);else if(rr<.7)f.push(`${them} sends ${(1/rr).toFixed(1)}x more messages than you.`);else g.push('Message volume is fairly balanced.');
  if(a.med&&b.med){const r=b.med/a.med;if(r>2)f.push(`${them} takes ${r.toFixed(1)}x longer to reply than you.`);else if(r<.5)f.push(`You take ${(1/r).toFixed(1)}x longer to reply than ${them}.`);else g.push('Reply speeds are similar.')}
  if(a.lor>=3)f.push(`You were left waiting 12h+ at least ${a.lor} times.`);
  if(b.lor>=3)f.push(`${them} was left waiting 12h+ ${b.lor} times.`);
  const sa=a.start/(a.start+b.start||1);
  if(sa>.7)f.push(`You start ${Math.round(sa*100)}% of conversations.`);else if(sa<.3)f.push(`${them} starts ${Math.round((1-sa)*100)}% of conversations.`);else g.push('Both of you start conversations.');
  [[me,a],[them,b]].forEach(([n,s])=>{if(s.one/Math.max(1,s.n)>.35)f.push(`${n===me?'You':n} send lots of one-word replies (${Math.round(s.one/s.n*100)}%).`);if(s.night/Math.max(1,s.n)>.15)f.push(`${n===me?'You':n} text a lot between midnight and 5am.`);if(s.del>=5)f.push(`${n===me?'You':n} deleted ${s.del} messages.`)});
  return{f,g}
}
function prompt(A){
  const[me,them]=A.P,a=A.S[me],b=A.S[them];
  return `You are a blunt but kind relationship-chat analyst. Here are stats from my WhatsApp chat with ${them} (I am ${me}).\nMessages: me ${a.n}, them ${b.n}. Median reply time: me ${dur(a.med)}, them ${dur(b.med)}. Conversation starters: me ${a.start}, them ${b.start}. Left waiting 12h+: me ${a.lor}, them ${b.lor}. Chat span: ${fd(A.m[0].ts)} to ${fd(A.m[A.m.length-1].ts)}.\nTheir top words: ${A.top(them).join(', ')}. Mine: ${A.top(me).join(', ')}.\n\nI will paste the last ~100 messages below. Give me: 1) Interest level for each of us, 2) their attachment style, 3) red flags, 4) what ${them} really means in their most ambiguous messages, 5) the best next move, with a suggested message.\n\n[PASTE LAST ~100 MESSAGES HERE]`
}
function extra(A,me,them,two,chips){
 const a=A.S[me],b=A.S[them],E=esc,t1=E(them.split(' ')[0]);
 const win=(x,y)=>x>y?'You':y>x?them:null;
 const mini=(h,rows)=>`<div class='mini'><span class='h'>${h}</span><b class='h you'>you</b><b class='h them'>${t1}</b>${rows.map(r=>`<span>${r[0]}</span><b>${r[1]}</b><b>${r[2]}</b>`).join('')}</div>`;
 const pct=s=>{const t=s.emoOnly+s.textMsgs;return t?Math.round(s.emoOnly/t*100):0};
 const cnt=(s,re)=>Object.entries(s.mt).filter(e=>re.test(e[0])).reduce((n,e)=>n+e[1],0);
 const topE=s=>Object.entries(s.emoc).sort((x,y)=>y[1]-x[1]).slice(0,8).map(e=>e[0]+' '+e[1]);
 const isR=u=>/instagram\.com\/(reel|reels|p|tv)\/|tiktok\.com|youtube\.com\/shorts|fb\.watch|facebook\.com\/reel/i.test(u);
 const rl=s=>s.links.filter(l=>isR(l.u)).length;
 const dom=u=>{try{return new URL(u).hostname.replace(/^www\./,'')}catch(e){return 'link'}};
 const all=[...a.links.map(l=>({...l,n:'You'})),...b.links.map(l=>({...l,n:them}))].sort((x,y)=>y.ts-x.ts);
 const dc={};all.forEach(l=>{const d=dom(l.u);dc[d]=(dc[d]||0)+1});
 const doms=Object.entries(dc).sort((x,y)=>y[1]-x[1]).slice(0,6).map(e=>e[0]+' '+e[1]);
 const typed=[...Object.keys(a.mt),...Object.keys(b.mt)].some(k=>k!=='other');
 const S=/sticker/,V=/audio|voice/;
 const aws=[['✍️','Essay writer',win(a.words/Math.max(1,a.n),b.words/Math.max(1,b.n))],['⚡','Speed demon',a.med&&b.med?win(b.med,a.med):null],['👻','Ghost of the year',win(b.lor,a.lor)],['😂','Class clown',win(a.laugh,b.laugh)],['🤪','Emoji addict',win(a.emo,b.emo)],['🧷','Sticker lord',win(cnt(a,S),cnt(b,S))],['🎤','Voice note fan',win(cnt(a,V),cnt(b,V))],['🎬','Reel dealer',win(rl(a),rl(b))],['🌙','Night owl',win(a.night,b.night)],['🔊','Loudest',win(a.caps,b.caps)],['🫶','Softest',win(a.love,b.love)],['🙇','Apologiser',win(a.sorry,b.sorry)],['🚀','Chat starter',win(a.start,b.start)],['💬','Chatterbox',win(a.n,b.n)]].filter(x=>x[2]);
 const aw=chips(aws.map(x=>x[0]+' '+x[1]+': '+x[2]));
 const mxh=Math.max(...A.hrs),pk=A.hrs.indexOf(mxh),D=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'],hl=h=>(h%12||12)+(h<12?'am':'pm');
 const rest=`<div class='card e'><h2>Words vs emojis</h2>${mini('replies',[['Emoji-only %',pct(a)+'%',pct(b)+'%'],['Text messages',a.textMsgs,b.textMsgs],['Emoji-only msgs',a.emoOnly,b.emoOnly],['Total emojis',a.emo,b.emo]])}<p style='margin:12px 0 8px'><b>${pct(a)<=pct(b)?'You':E(them)}</b> replies with words more.</p><p class='mute' style='margin:0 0 6px'>Your top emojis</p>${chips(topE(a))}<p class='mute' style='margin:10px 0 6px'>${t1}'s top emojis</p>${chips(topE(b))}</div>
<div class='card c'><h2>Stickers and media</h2>${mini('sent',[['Stickers',cnt(a,S),cnt(b,S)],['GIFs',cnt(a,/gif/),cnt(b,/gif/)],['Photos',cnt(a,/image|photo/),cnt(b,/image|photo/)],['Videos',cnt(a,/video/),cnt(b,/video/)],['Voice notes',cnt(a,V),cnt(b,V)],['Documents',cnt(a,/document/),cnt(b,/document/)],['All media',a.media,b.media]])}${typed?'':'<p class=\'mute\' style=\'margin:10px 0 0\'>Your export does not label media types (common on Android). iPhone exports do.</p>'}</div>
<div class='card a'><h2>Reels and links</h2>${two('you',rl(a),E(them),rl(b))}<p class='mute' style='margin:10px 0'>Reels, TikToks and Shorts shared. All links: you ${a.links.length}, ${t1} ${b.links.length}.</p>${chips(doms)}${all.slice(0,8).map(l=>`<div class='q'><a class='lk' href='${E(l.u)}' target='_blank' rel='noopener noreferrer'>${E(l.u.slice(0,100))}</a><div class='mute'>${E(l.n)}, ${fd(l.ts)}${isR(l.u)?' · reel':''}</div></div>`).join('')}</div>
<div class='card b'><h2>Vibe counters</h2>${mini('count',[['Laughs (haha, lol, 😂)',a.laugh,b.laugh],['Sorry',a.sorry,b.sorry],['Love / miss you',a.love,b.love],['Good morning',a.gm,b.gm],['Good night',a.gn,b.gn],['ALL CAPS',a.caps,b.caps],['Questions asked',a.q,b.q],['Double texts',a.dbl,b.dbl],['Texts 12am to 5am',a.night,b.night]])}</div>
<div class='card d'><h2>Busiest hours</h2><div class='months'>${A.hrs.map((v,h)=>`<i title='${hl(h)}: ${v}' style='height:${Math.max(2,v/mxh*100)}%'></i>`).join('')}</div><p class='mute' style='margin:8px 0 10px'>Peak: ${hl(pk)}. Left is midnight, right is 11pm.</p>${chips(D.map((d,i)=>d+' '+A.wd[i]))}</div>
<div class='card'><h2>Records</h2>${chips(['🔥 '+A.best+'-day streak','📅 '+A.ndays+' active days','💥 Busiest day: '+A.bd[0]+' ('+A.bd[1]+' msgs)','🧊 Longest silence: '+dur(A.silence/1000)])}</div>`;
 return{aw,rest};
}
function render(){
  const me=$('#who').value,A=analyze(me),[, them]=A.P,a=A.S[me],b=A.S[them],F=flags(A);
  const first=A.m[0],mk=Object.keys(A.mo).sort().slice(-24),mx=Math.max(...mk.map(k=>A.mo[k]));
  const chips=l=>`<div class="chips">${l.length?l.map(w=>`<span>${esc(w)}</span>`).join(''):'<span>not enough data</span>'}</div>`;
  const two=(l1,v1,l2,v2)=>`<div class="row"><div><div class="lbl you">${l1}</div><div class="big">${v1}</div></div><div><div class="lbl them">${l2}</div><div class="big">${v2}</div></div></div>`;
  const ring=(n,s,c)=>`<div class="ringw"><svg viewBox="0 0 100 100" width="130" height="130"><circle cx="50" cy="50" r="42" fill="none" stroke="rgba(0,0,0,.12)" stroke-width="10"/><circle class="rg" data-s="${s}" cx="50" cy="50" r="42" fill="none" stroke="${c}" stroke-width="10" stroke-linecap="round" stroke-dasharray="264" stroke-dashoffset="264" transform="rotate(-90 50 50)"/><text x="50" y="58" text-anchor="middle" class="rt">${s}</text></svg><div class="lbl">${n}</div></div>`;
  const bar=(n,s,c)=>`<div class="lbl">${n} <span class="mute">${s}/100</span></div><div class="bar"><i style="width:${s}%;background:${c}"></i></div>`;
  const q=m=>m?`<div class="q">${esc(m.t.slice(0,400))}${m.t.length>400?'…':''}<div class="mute">${esc(m.n)}, ${fd(m.ts)}</div></div>`:'';
  const dr=(k)=>A.m.filter(x=>0).length;
  $('#res').innerHTML=`
  <div class="card a"><h2>Messages</h2>${two('you',a.n.toLocaleString(),esc(them),b.n.toLocaleString())}
   <p class="mute" style="margin:12px 0 0">${fd(A.m[0].ts)} to ${fd(A.m[A.m.length-1].ts)}. Avg ${Math.round(a.words/Math.max(1,a.n))} words per message from you, ${Math.round(b.words/Math.max(1,b.n))} from them.</p></div>
  <div class="card d"><h2>Awards</h2>${extra(A,me,them,two,chips).aw}</div>
  <div class="card b"><h2>Median response time</h2>${two('you',dur(a.med),esc(them),dur(b.med))}</div>
  <div class="card c"><h2>Deleted messages and media</h2>${two('you',a.del+' / '+a.media,esc(them),b.del+' / '+b.media)}<p class="mute" style="margin:10px 0 0">deleted / media sent. WhatsApp exports can't show who blocked whom.</p></div>
  <div class="card d"><h2>First message</h2><div class="q">${esc(first.t.slice(0,300))}<div class="mute">${esc(first.n)}, ${fd(first.ts)}</div></div></div>
  <div class="card b"><h2>Interest level</h2><div class="row" style="justify-content:space-around">${ring('you',a.score,'var(--you)')}${ring(esc(them),b.score,'var(--them)')}</div><p class="mute" style="margin:0">Rule of thumb from reply speed, volume, questions and who starts chats.</p></div>
  <div class="card a"><h2>Conversation starter</h2>${two('you',a.start,esc(them),b.start)}<p class="mute" style="margin:10px 0 0">New conversation = 6h+ of silence before it.</p></div>
  <div class="card e"><h2>Longest message</h2>${q(a.long)}${q(b.long)}</div>
  <div class="card"><h2 style="color:#e0194b">Red flags</h2>${F.f.length?`<ul>${F.f.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:'<p class="mute" style="margin:0">None detected.</p>'}${F.g.length?`<h2 style="margin-top:14px;color:var(--hi)">Green flags</h2><ul>${F.g.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}</div>
  <div class="card a"><h2 class="you">Top words (you)</h2>${chips(A.top(me))}</div>
  <div class="card b"><h2 class="them">Top words (${esc(them)})</h2>${chips(A.top(them))}</div>
  <div class="card d"><h2>Only you two say this</h2>${chips(A.shared)}<p class="mute" style="margin:10px 0 0">Words you both use a lot. Your private vocabulary.</p></div>
  <div class="card c"><h2>Left on read</h2>${two('you',a.lor,esc(them),b.lor)}<p class="mute" style="margin:10px 0 0">Messages followed by 12h+ of silence from the other side (or a reply after 24h+).</p>${A.gaps.slice(0,3).map(x=>`<div class="q">${esc(x.x.t.slice(0,160))}<div class="mute">${esc(x.x.n)}, ${fd(x.x.ts)}, waited ${dur(x.g)}</div></div>`).join('')}</div>
  <div class="card"><h2>How it went</h2><div class="months">${mk.map(k=>`<i title="${k}: ${A.mo[k]}" style="height:${Math.max(2,A.mo[k]/mx*100)}%"></i>`).join('')}</div><p class="mute" style="margin:8px 0 0">Messages per month, last ${mk.length} months.</p></div>
  ${extra(A,me,them,two,chips).rest}
  <div class="card b"><h2>Attachment style, what they really mean, the move</h2><p style="margin:0 0 10px">These need a language model reading the actual messages. Copy this prompt into Claude, then paste your last ~100 messages where it says.</p><textarea id="pr" readonly></textarea><button class="go" id="cp" style="margin-top:10px">Copy prompt</button></div>`;
  $('#pr').value=prompt(A);fx();
  $('#cp').onclick=async()=>{const t=$('#pr');try{await navigator.clipboard.writeText(t.value)}catch(e){t.select();document.execCommand('copy')}$('#cp').textContent='Copied'};
}
function fx(){
 const reduce=matchMedia('(prefers-reduced-motion:reduce)').matches;
 const cards=[...document.querySelectorAll('#res .card')];
 const grow=c=>c.querySelectorAll('.bar i,.months i').forEach((b,i)=>setTimeout(()=>{if(b.dataset.w)b.style.width=b.dataset.w;if(b.dataset.h)b.style.height=b.dataset.h},200+i*25));
 cards.forEach(c=>{c.querySelectorAll('.bar i').forEach(b=>{b.dataset.w=b.style.width;if(!reduce)b.style.width='0'});c.querySelectorAll('.months i').forEach(b=>{b.dataset.h=b.style.height;if(!reduce)b.style.height='2px'});c.querySelectorAll('.chips span').forEach((s,i)=>s.style.animationDelay=(400+i*60)+'ms')});
 if(reduce){document.querySelectorAll('.rg').forEach(r=>r.style.strokeDashoffset=264*(1-r.dataset.s/100));return}
 const io=new IntersectionObserver(es=>es.forEach(e=>{
  if(!e.isIntersecting)return;const c=e.target;io.unobserve(c);c.classList.add('in');grow(c);c.querySelectorAll('.rg').forEach(r=>r.style.strokeDashoffset=264*(1-r.dataset.s/100));
  setTimeout(()=>c.style.transitionDelay='',1300);
  c.querySelectorAll('.big').forEach(el=>{const raw=el.textContent;if(!/^[\d,]+$/.test(raw))return;const to=+raw.replace(/,/g,''),t0=performance.now();const step=t=>{const p=Math.min(1,(t-t0)/1200);el.textContent=Math.round(to*(1-Math.pow(1-p,3))).toLocaleString();if(p<1)requestAnimationFrame(step)};requestAnimationFrame(step)});
 }),{threshold:.15});
 cards.forEach((c,i)=>{c.classList.add('rv');c.style.transitionDelay=(i<4?i*110:0)+'ms';io.observe(c)});
}
function scan(cb){
 if(matchMedia('(prefers-reduced-motion:reduce)').matches)return cb();
 const d=document.createElement('div');d.className='scan';
 d.innerHTML='<div class="box"><div class="ph"><i></i><i></i><i></i><i></i></div><b id="sc">Reading the vibes…</b></div>';
 document.body.appendChild(d);
 const T=['Reading the vibes…','Counting double texts…','Timing the replies…','Spotting red flags…'];
 let i=0;const iv=setInterval(()=>{i++;const e=d.querySelector('#sc');if(e&&T[i])e.textContent=T[i]},450);
 setTimeout(()=>{clearInterval(iv);d.style.transition='opacity .4s';d.style.opacity=0;cb();setTimeout(()=>d.remove(),450)},1900);
}
function confetti(){
 if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;
 const c=document.createElement('canvas');c.className='cf';document.body.appendChild(c);
 const x=c.getContext('2d'),W=c.width=innerWidth,H=c.height=innerHeight,col=['#25d366','#ff6fa5','#a98bff','#ffd36b','#ffa97a'];
 const P=Array.from({length:140},()=>({x:W/2,y:H*.6,vx:(Math.random()-.5)*16,vy:-Math.random()*18-6,r:Math.random()*6+4,a:Math.random()*6,va:(Math.random()-.5)*.4,c:col[Math.random()*5|0]}));
 let t0=null;
 const f=t=>{if(t0==null)t0=t;const el=t-t0;x.clearRect(0,0,W,H);
  P.forEach(p=>{p.vy+=.45;p.vx*=.99;p.x+=p.vx;p.y+=p.vy;p.a+=p.va;x.save();x.translate(p.x,p.y);x.rotate(p.a);x.fillStyle=p.c;x.globalAlpha=Math.max(0,1-el/2600);x.fillRect(-p.r/2,-p.r/3,p.r,p.r*.6);x.restore()});
  if(el<2600)requestAnimationFrame(f);else c.remove()};
 requestAnimationFrame(f)
}
function load(f){
  $('#msg').innerHTML='';
  const r=new FileReader();
  r.onload=()=>{
    MSGS=parse(String(r.result));
    const c={};MSGS.forEach(x=>c[x.n]=(c[x.n]||0)+1);
    NAMES=Object.keys(c).sort((a,b)=>c[b]-c[a]);
    if(NAMES.length<2){$('#msg').innerHTML='<p class="err">Could not find two people in that file. Use an exported .txt (not a .zip).</p>';return}
    $('#who').innerHTML=NAMES.slice(0,8).map(n=>`<option>${esc(n)}</option>`).join('');
    scan(()=>{$('#out').classList.remove('hide');render();confetti();
    $('#out').scrollIntoView({behavior:'smooth'});});
  };
  r.readAsText(f);
}
$('#file').onchange=e=>e.target.files[0]&&load(e.target.files[0]);
$('#who').onchange=render;
const dz=$('#drop');dz.ondragover=e=>e.preventDefault();dz.ondrop=e=>{e.preventDefault();e.dataTransfer.files[0]&&load(e.dataTransfer.files[0])};
