(async()=>{const q=RR.q,su=location.pathname==='/signup';RR.nav();
q('#title').textContent=su?'Create your account':'Welcome back';q('#name').hidden=!su;
q('#alt').innerHTML=su?'Have an account? <a href="/login">Log in</a>':'New here? <a href="/signup">Sign up</a>';
const go=async()=>{q('#m').textContent='';try{await RR.api(su?'/auth/signup':'/auth/login','POST',{email:q('#email').value,password:q('#pw').value,name:q('#name').value,totp:q('#totp').value});location.href='/app'}
 catch(e){if(e.data&&e.data.need2fa)q('#totp').hidden=false;q('#m').textContent=e.message}};
q('#go').onclick=go;document.addEventListener('keydown',e=>{if(e.key==='Enter')go()})})();
