(async()=>{const q=RR.q,api=RR.api,esc=RR.esc;await RR.nav();
const D=d=>d?new Date(d).toLocaleString():'-',tabs=['over','users','codes','set','audit'];
const ACT={'+30 days':{grantDays:30},'+365 days':{grantDays:365},Lifetime:{grantDays:-1},'Cancel plan':{grantDays:0},Disable:{disabled:true},Enable:{disabled:false},'Make admin':{role:'admin'},'Make user':{role:'user'},Delete:'del'};
const V={
 async over(){const s=await api('/admin/stats');q('#t-over').innerHTML='<div class="card a"><h2>Health</h2><p>Database: <b>'+esc(s.db)+'</b></p><p>Users: <b>'+s.users+'</b> | Subscribers: <b>'+s.subscribers+'</b></p><p>Unused codes: <b>'+s.openCodes+'</b> | Sessions: <b>'+s.sessions+'</b></p><button class="btn" id="bk">Download backup (JSON)</button></div>';
  q('#bk').onclick=async()=>{const r=await fetch('/api/admin/backup',{credentials:'same-origin'}),a=document.createElement('a');a.href=URL.createObjectURL(await r.blob());a.download='readreceipts-backup.json';a.click()}},
 async users(){const l=await api('/admin/users?q='+encodeURIComponent(q('#us').value||''));
  q('#ul').innerHTML=l.map(u=>'<tr><td>'+esc(u.email)+'<br><small>'+esc(u.role)+(u.disabled?' | disabled':'')+(u.totpOn?' | 2FA':'')+'</small></td><td>'+(u.subUntil&&new Date(u.subUntil)>new Date()?(new Date(u.subUntil).getFullYear()>=9999?'lifetime':D(u.subUntil)):'none')+'</td><td><select class="in" data-id="'+esc(u._id)+'"><option value="">Actions</option>'+Object.keys(ACT).map(k=>'<option>'+k+'</option>').join('')+'</select></td></tr>').join('')},
 async codes(){const l=await api('/admin/licenses');q('#cl2').innerHTML='<tr><th>Code</th><th>Status</th><th>Plan</th><th></th></tr>'+l.map(c=>'<tr><td>...'+esc(c.hint)+'<br><small>'+esc(c.label)+'</small></td><td>'+esc(c.status)+'</td><td>'+(c.days?c.days+'d':'lifetime')+'</td><td>'+(c.status==='revoked'?'':'<button class="btn ghost" data-r="'+esc(c._id)+'">Revoke</button>')+'</td></tr>').join('')},
 async set(){const s=(await api('/admin/stats')).settings;q('#so').checked=s.signupOpen!==false},
 async audit(){const l=await api('/admin/audit');q('#al').innerHTML=l.map(a=>'<tr><td>'+D(a.at)+'</td><td>'+esc(a.actor)+'</td><td>'+esc(a.action)+'<br><small>'+esc(a.detail)+'</small></td></tr>').join('')}};
const show=async t=>{tabs.forEach(x=>q('#t-'+x).hidden=x!==t);document.querySelectorAll('[data-t]').forEach(b=>b.className='btn'+(b.dataset.t===t?'':' ghost'));try{await V[t]()}catch(e){alert(e.message)}};
document.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>show(b.dataset.t));
q('#us').oninput=()=>V.users();
q('#ul').onchange=async e=>{const s=e.target,a=ACT[s.value];if(!s.dataset.id||!a)return;try{if(a==='del'){if(confirm('Delete this user?'))await api('/admin/users/'+s.dataset.id,'DELETE')}else await api('/admin/users/'+s.dataset.id,'PATCH',a)}catch(x){alert(x.message)}V.users()};
q('#cg').onclick=async()=>{try{const r=await api('/admin/licenses','POST',{days:+q('#cd').value,count:+q('#cn').value,label:q('#cl').value});q('#cout').textContent=r.codes.join('\n');V.codes()}catch(e){alert(e.message)}};
q('#cl2').onclick=async e=>{const id=e.target.dataset&&e.target.dataset.r;if(id&&confirm('Revoke this code? A redeemed plan is cancelled.')){await api('/admin/licenses/'+id+'/revoke','POST');V.codes()}};
q('#ss').onclick=async()=>{try{await api('/admin/settings','PUT',{signupOpen:q('#so').checked});q('#sm').textContent='Saved';q('#sm').className='msg ok'}catch(e){q('#sm').textContent=e.message}};
show('over')})();
