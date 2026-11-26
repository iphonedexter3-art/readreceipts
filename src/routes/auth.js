const router=require('express').Router(),argon2=require('argon2'),rl=require('express-rate-limit');
const L=require('../lib'),{col,audit,needUser,subActive,seal,open,totpOk,b32,crypto,ObjectId}=L;
const str=(v,n=200)=>typeof v==='string'?v.trim().slice(0,n):'';
const lim=rl({windowMs:15*60e3,limit:20,standardHeaders:true,legacyHeaders:false,message:{error:'Too many attempts. Try again later.'}});
const hash=p=>argon2.hash(p,{type:argon2.argon2id});
const pub=u=>({id:u._id,email:u.email,name:u.name,role:u.role,totpOn:!!u.totpOn,subUntil:u.subUntil||null,active:subActive(u)});
const sec=u=>open(Buffer.from(u,'base64'),process.env.APP_SECRET);
router.post('/auth/signup',lim,async(req,res)=>{
 const s=(await col('settings').findOne({_id:'main'}))||{};
 if(s.signupOpen===false)return res.status(403).json({error:'Signups are closed.'});
 const email=str(req.body.email).toLowerCase(),pw=str(req.body.password),name=str(req.body.name,60)||email.split('@')[0];
 if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)||pw.length<10)return res.status(400).json({error:'Valid email and a password of 10+ characters required.'});
 try{const r=await col('users').insertOne({email,name,role:'user',pass:await hash(pw),createdAt:new Date(),subUntil:null,failed:0});
  const u=await col('users').findOne({_id:r.insertedId});await L.makeSession(req,res,u);audit(req,email,'signup');res.json(pub(u))}
 catch(e){res.status(409).json({error:'Could not create that account.'})}});
router.post('/auth/login',lim,async(req,res)=>{
 const email=str(req.body.email).toLowerCase(),pw=str(req.body.password),code=str(req.body.totp,10);
 const u=await col('users').findOne({email}),bad=()=>res.status(401).json({error:'Wrong login details or code.'});
 if(!u||u.disabled)return bad();
 if(u.lockUntil&&u.lockUntil>new Date())return res.status(429).json({error:'Account locked for a while. Try again later.'});
 let ok=await argon2.verify(u.pass,pw).catch(()=>false);
 if(ok&&u.totpOn){if(!code)return res.status(401).json({error:'Enter your 2FA code.',need2fa:true});ok=totpOk(sec(u.totp),code)}
 if(!ok){const f=(u.failed||0)+1;await col('users').updateOne({_id:u._id},{$set:f>=5?{failed:0,lockUntil:new Date(Date.now()+15*60e3)}:{failed:f}});audit(req,email,'login_failed');return bad()}
 await col('users').updateOne({_id:u._id},{$set:{failed:0,lastLogin:new Date()}});await L.makeSession(req,res,u);audit(req,email,'login');res.json(pub(u))});
router.post('/auth/logout',async(req,res)=>{if(req.sid)await col('sessions').deleteOne({_id:req.sid});res.clearCookie(L.COOKIE);res.json({ok:1})});
router.get('/me',needUser,(req,res)=>res.json(pub(req.user)));
router.patch('/me',needUser,async(req,res)=>{await col('users').updateOne({_id:req.user._id},{$set:{name:str(req.body.name,60)||req.user.name}});res.json({ok:1})});
router.post('/me/password',needUser,lim,async(req,res)=>{const nw=str(req.body.password);
 if(nw.length<10||!await argon2.verify(req.user.pass,str(req.body.current)).catch(()=>false))return res.status(400).json({error:'Check your current password. The new one needs 10+ characters.'});
 await col('users').updateOne({_id:req.user._id},{$set:{pass:await hash(nw)}});await col('sessions').deleteMany({uid:req.user._id,_id:{$ne:req.sid}});audit(req,req.user.email,'password_change');res.json({ok:1})});
router.post('/me/2fa/setup',needUser,async(req,res)=>{const s=b32(crypto.randomBytes(20));
 await col('users').updateOne({_id:req.user._id},{$set:{totpPending:seal(s,process.env.APP_SECRET).toString('base64')}});
 res.json({secret:s,uri:'otpauth://totp/ReadReceipts:'+encodeURIComponent(req.user.email)+'?secret='+s+'&issuer=ReadReceipts'})});
router.post('/me/2fa/enable',needUser,async(req,res)=>{const p=req.user.totpPending;
 if(!p||!totpOk(sec(p),str(req.body.code,10)))return res.status(400).json({error:'Invalid code.'});
 await col('users').updateOne({_id:req.user._id},{$set:{totp:p,totpOn:true},$unset:{totpPending:1}});audit(req,req.user.email,'2fa_on');res.json({ok:1})});
router.post('/me/2fa/disable',needUser,async(req,res)=>{
 if(!req.user.totpOn||!totpOk(sec(req.user.totp),str(req.body.code,10)))return res.status(400).json({error:'Invalid code.'});
 await col('users').updateOne({_id:req.user._id},{$set:{totpOn:false},$unset:{totp:1}});audit(req,req.user.email,'2fa_off');res.json({ok:1})});
router.get('/me/sessions',needUser,async(req,res)=>{const l=await col('sessions').find({uid:req.user._id}).sort({seen:-1}).toArray();
 res.json(l.map(s=>({id:s._id,ua:s.ua,ip:s.ip,seen:s.seen,current:String(s._id)===String(req.sid)})))});
router.delete('/me/sessions/:id',needUser,async(req,res)=>{if(ObjectId.isValid(req.params.id))await col('sessions').deleteOne({_id:new ObjectId(req.params.id),uid:req.user._id});res.json({ok:1})});
router.post('/me/logout-all',needUser,async(req,res)=>{await col('sessions').deleteMany({uid:req.user._id});res.clearCookie(L.COOKIE);res.json({ok:1})});
router.delete('/me',needUser,lim,async(req,res)=>{
 if(req.user.role==='admin'||!await argon2.verify(req.user.pass,str(req.body.password)).catch(()=>false))return res.status(400).json({error:'Wrong password, or admin accounts cannot be self-deleted.'});
 await col('sessions').deleteMany({uid:req.user._id});await col('users').deleteOne({_id:req.user._id});audit(req,req.user.email,'account_deleted');res.clearCookie(L.COOKIE);res.json({ok:1})});
module.exports=router;
