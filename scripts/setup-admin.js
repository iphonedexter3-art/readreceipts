const argon2=require('argon2'),L=require('../src/lib');
(async()=>{const user=(process.env.ADMIN_USER||'dexter').toLowerCase(),pass=process.env.ADMIN_PASS;
 if(!pass||pass.length<10){console.error('Set ADMIN_PASS (10+ chars) in .env for this one run.');process.exit(1)}
 await L.connect();
 await L.col('users').updateOne({email:user},{$set:{email:user,name:user,role:'admin',pass:await argon2.hash(pass,{type:argon2.argon2id}),disabled:false},$setOnInsert:{createdAt:new Date(),subUntil:new Date('9999-12-31'),failed:0}},{upsert:true});
 await L.col('settings').updateOne({_id:'main'},{$setOnInsert:{signupOpen:true}},{upsert:true});
 console.log('Admin "'+user+'" ready. Log in, enable 2FA at /settings, then remove ADMIN_PASS from .env.');process.exit(0)})();
