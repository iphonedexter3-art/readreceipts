(async()=>{const q=RR.q,api=RR.api,esc=RR.esc;if(!await RR.nav()){location.href='/login';return}
const say=(id,t,ok)=>{q(id).textContent=t;q(id).className='msg'+(ok?' ok':'')};
const run=(id,m,fn)=>q(id).onclick=async()=>{try{await fn();say(m,'Done',1);draw()}catch(e){say(m,e.message)}};
async function draw(){const m=await api('/me');q('#name').value=m.name;
 q('#sub').textContent=m.active?(new Date(m.subUntil).getFullYear()>=9999?'Pro (lifetime)':'Pro until '+new Date(m.subUntil).toLocaleDateString()):'No active plan';
 q('#tf').textContent=m.totpOn?'2FA is on.':'2FA is off.';q('#t1').hidden=m.totpOn;q('#t3').hidden=!m.totpOn;q('#tc').hidden=!m.totpOn&&q('#t2').hidden;
 const s=await api('/me/sessions');q('#ss').innerHTML=s.map(x=>'<tr><td>'+esc(x.ua.slice(0,60))+'<br><small>'+esc(x.ip)+'</small></td><td>'+new Date(x.seen).toLocaleString()+'</td><td>'+(x.current?'this device':'<button class="btn ghost" data-s="'+esc(x.id)+'">Revoke</button>')+'</td></tr>').join('')}
run('#sv','#m1',()=>api('/me','PATCH',{name:q('#name').value}));
run('#rd','#m2',()=>api('/licenses/redeem','POST',{code:q('#code').value}));
run('#pwb','#m3',()=>api('/me/password','POST',{current:q('#cur').value,password:q('#np').value}));
q('#t1').onclick=async()=>{try{const r=await api('/me/2fa/setup','POST');q('#sk').textContent=r.secret;q('#tfBox').hidden=false;q('#tc').hidden=false;q('#t2').hidden=false;q('#t1').hidden=true}catch(e){say('#m4',e.message)}};
run('#t2','#m4',async()=>{await api('/me/2fa/enable','POST',{code:q('#tc').value});q('#tfBox').hidden=true;q('#t2').hidden=true;q('#tc').value=''});
run('#t3','#m4',async()=>{await api('/me/2fa/disable','POST',{code:q('#tc').value});q('#tc').value=''});
q('#ss').onclick=async e=>{const id=e.target.dataset&&e.target.dataset.s;if(id){await api('/me/sessions/'+id,'DELETE');draw()}};
q('#la').onclick=async()=>{await api('/me/logout-all','POST');location.href='/login'};
q('#del').onclick=async()=>{if(!confirm('Delete your account permanently?'))return;try{await api('/me','DELETE',{password:q('#dp').value});location.href='/'}catch(e){say('#m5',e.message)}};
draw()})();
