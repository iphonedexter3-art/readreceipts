const router=require('express').Router(),rl=require('express-rate-limit'),fs=require('fs'),path=require('path');
const L=require('../lib'),{col,sha,audit,needUser,subActive,open}=L;
const lim=rl({windowMs:15*60e3,limit:15,message:{error:'Too many attempts. Try again later.'}});
router.post('/licenses/redeem',needUser,lim,async(req,res)=>{
 const raw=typeof req.body.code==='string'?req.body.code:'',code=raw.toUpperCase().replace(/[^A-Z2-7]/g,'');
 const l=code.length===20&&await col('licenses').findOneAndUpdate({_id:sha('rr:'+code),status:'active'},{$set:{status:'used',redeemedBy:req.user._id,redeemedAt:new Date()}});
 if(!l)return res.status(400).json({error:'That code is not valid or was already used.'});
 const base=subActive(req.user)?new Date(req.user.subUntil):new Date();
 const until=l.days===0?new Date('9999-12-31'):new Date(base.getTime()+l.days*864e5);
 await col('users').updateOne({_id:req.user._id},{$set:{subUntil:until}});audit(req,req.user.email,'redeem',l._id.slice(0,6));res.json({subUntil:until})});
let ENGINE=null;
router.get('/engine.js',needUser,(req,res)=>{
 if(!subActive(req.user))return res.status(403).type('text/plain').send('Subscription required');
 try{ENGINE=ENGINE||open(fs.readFileSync(path.join(__dirname,'../../private/engine.enc')),process.env.ENGINE_KEY)}catch(e){return res.status(500).type('text/plain').send('Engine unavailable')}
 res.set('Cache-Control','no-store').type('application/javascript').send(ENGINE)});
module.exports=router;
