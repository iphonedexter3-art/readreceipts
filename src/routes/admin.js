const router=require('express').Router();
const L=require('../lib'),{col,sha,audit,needAdmin,crypto,ObjectId}=L;
router.use(needAdmin);
const oid=s=>ObjectId.isValid(s)?new ObjectId(s):null,AL='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567',P={projection:{pass:0,totp:0,totpPending:0}};
router.get('/stats',async(req,res)=>{const now=new Date();
 const[users,subscribers,openCodes,sessions,settings]=await Promise.all([col('users').countDocuments(),col('users').countDocuments({subUntil:{$gt:now}}),col('licenses').countDocuments({status:'active'}),col('sessions').countDocuments(),col('settings').findOne({_id:'main'})]);
 res.json({db:'connected',users,subscribers,openCodes,sessions,settings:settings||{signupOpen:true}})});
router.get('/users',async(req,res)=>{const q=String(req.query.q||'').slice(0,60).replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 res.json(await col('users').find(q?{email:{$regex:q,$options:'i'}}:{},P).sort({createdAt:-1}).limit(100).toArray())});
router.patch('/users/:id',async(req,res)=>{const id=oid(req.params.id),b=req.body||{};if(!id)return res.status(400).json({error:'Bad id'});
 const u=await col('users').findOne({_id:id});if(!u)return res.status(404).json({error:'Not found'});const me=String(id)===String(req.user._id),set={};
 if(typeof b.disabled==='boolean'&&!me){set.disabled=b.disabled;if(b.disabled)await col('sessions').deleteMany({uid:id})}
 if(['user','admin'].includes(b.role)&&!me)set.role=b.role;
 if(Number.isFinite(b.grantDays)){const base=u.subUntil&&u.subUntil>new Date()?u.subUntil:new Date();
  set.subUntil=b.grantDays<0?new Date('9999-12-31'):b.grantDays===0?new Date():new Date(base.getTime()+b.grantDays*864e5)}
 if(!Object.keys(set).length)return res.json({ok:1});
 await col('users').updateOne({_id:id},{$set:set});audit(req,req.user.email,'user_update',u.email+' '+JSON.stringify(set));res.json({ok:1})});
router.delete('/users/:id',async(req,res)=>{const id=oid(req.params.id);if(!id||String(id)===String(req.user._id))return res.status(400).json({error:'Not allowed'});
 const u=await col('users').findOne({_id:id});await col('sessions').deleteMany({uid:id});await col('users').deleteOne({_id:id});audit(req,req.user.email,'user_delete',u&&u.email);res.json({ok:1})});
router.get('/licenses',async(req,res)=>res.json(await col('licenses').find().sort({createdAt:-1}).limit(200).toArray()));
router.post('/licenses',async(req,res)=>{const n=Math.min(Math.max(+req.body.count||1,1),50),days=Math.max(Math.floor(+req.body.days)||0,0),label=String(req.body.label||'').slice(0,60),codes=[];
 for(let i=0;i<n;i++){const c=[...crypto.randomBytes(20)].map(x=>AL[x%32]).join('');
  await col('licenses').insertOne({_id:sha('rr:'+c),status:'active',days,label,hint:c.slice(-4),createdAt:new Date(),createdBy:req.user.email});codes.push(c.match(/.{5}/g).join('-'))}
 audit(req,req.user.email,'codes_created',n+' x '+days+'d '+label);res.json({codes})});
router.post('/licenses/:id/revoke',async(req,res)=>{const l=await col('licenses').findOneAndUpdate({_id:String(req.params.id),status:{$in:['active','used']}},{$set:{status:'revoked'}});
 if(l&&l.redeemedBy)await col('users').updateOne({_id:l.redeemedBy},{$set:{subUntil:new Date()}});audit(req,req.user.email,'code_revoked',String(req.params.id).slice(0,6));res.json({ok:1})});
router.put('/settings',async(req,res)=>{await col('settings').updateOne({_id:'main'},{$set:{signupOpen:!!req.body.signupOpen}},{upsert:true});audit(req,req.user.email,'settings',JSON.stringify(req.body).slice(0,100));res.json({ok:1})});
router.get('/audit',async(req,res)=>res.json(await col('audit').find().sort({at:-1}).limit(200).toArray()));
router.get('/backup',async(req,res)=>{const users=await col('users').find({},P).toArray(),licenses=await col('licenses').find().toArray();audit(req,req.user.email,'backup');
 res.set('Content-Disposition','attachment; filename=readreceipts-backup.json').json({at:new Date(),users,licenses})});
module.exports=router;
