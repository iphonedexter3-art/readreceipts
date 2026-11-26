(async()=>{const q=RR.q,me=await RR.nav();if(!me){location.href='/login';return}
if(!me.active){q('#gate').hidden=false;q('#rd').onclick=async()=>{try{await RR.api('/licenses/redeem','POST',{code:q('#code').value});location.reload()}catch(e){q('#gm').textContent=e.message}};return}
q('#app').hidden=false;const s=document.createElement('script');s.src='/api/engine.js';document.body.appendChild(s)})();
