window.RR=(()=>{const q=s=>document.querySelector(s);
async function api(p,m='GET',b){const r=await fetch('/api'+p,{method:m,headers:{'content-type':'application/json','x-rr':'1'},body:b?JSON.stringify(b):undefined,credentials:'same-origin'});
 const d=await r.json().catch(()=>({}));if(!r.ok)throw Object.assign(new Error(d.error||'Something went wrong'),{data:d,status:r.status});return d}
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function nav(){let me=null;try{me=await api('/me')}catch(e){}
 q('#nav').innerHTML='<a class="brand" href="/"><img src="/assets/logo.svg" width="28" height="28" alt="">Read<span>Receipts</span></a><span class="sp"></span>'+(me?'<a href="/app">App</a><a href="/settings">Settings</a><a href="#" id="lo">Log out</a>':'<a href="/login">Log in</a><a class="btn" href="/signup">Sign up</a>');
 const lo=q('#lo');if(lo)lo.onclick=async e=>{e.preventDefault();await api('/auth/logout','POST');location.href='/'};return me}
return{q,api,esc,nav}})();
