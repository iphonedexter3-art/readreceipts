const crypto=require('crypto'),{MongoClient,ObjectId}=require('mongodb');
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const rand=n=>crypto.randomBytes(n).toString('base64url');
const AL='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567',COOKIE='rr_sid';
const b32=b=>{let bits='',o='';for(const x of b)bits+=x.toString(2).padStart(8,'0');for(let i=0;i<bits.length;i+=5)o+=AL[parseInt(bits.slice(i,i+5).padEnd(5,'0'),2)];return o};
const unb32=s=>{let bits='';for(const c of s)bits+=AL.indexOf(c).toString(2).padStart(5,'0');const o=[];for(let i=0;i+8<=bits.length;i+=8)o.push(parseInt(bits.slice(i,i+8),2));return Buffer.from(o)};
const hotp=(k,c)=>{const b=Buffer.alloc(8);b.writeBigUInt64BE(BigInt(c));const h=crypto.createHmac('sha1',unb32(k)).update(b).digest(),o=h[19]&15;return String((h.readUInt32BE(o)&0x7fffffff)%1e6).padStart(6,'0')};
const totpOk=(k,code)=>{const c=Math.floor(Date.now()/3e4);return[-1,0,1].some(d=>hotp(k,c+d)===String(code).trim())};
const key=k=>crypto.createHash('sha256').update(String(k)).digest();
const seal=(t,k)=>{const iv=crypto.randomBytes(12),c=crypto.createCipheriv('aes-256-gcm',key(k),iv),ct=Buffer.concat([c.update(t,'utf8'),c.final()]);return Buffer.concat([iv,c.getAuthTag(),ct])};
const open=(b,k)=>{const d=crypto.createDecipheriv('aes-256-gcm',key(k),b.subarray(0,12));d.setAuthTag(b.subarray(12,28));return Buffer.concat([d.update(b.subarray(28)),d.final()]).toString('utf8')};
let db;const col=n=>db.collection(n);
async function connect(){const c=new MongoClient(process.env.MONGODB_URI);await c.connect();db=c.db(process.env.DB_NAME||'readreceipts');
 await Promise.all([col('users').createIndex({email:1},{unique:true}),col('sessions').createIndex({exp:1},{expireAfterSeconds:0}),col('sessions').createIndex({th:1},{unique:true}),col('licenses').createIndex({status:1}),col('audit').createIndex({at:-1})]);return db}
const audit=(req,actor,action,detail)=>col('audit').insertOne({at:new Date(),actor:String(actor||'-'),action,detail:String(detail||'').slice(0,300),ip:req&&req.ip});
async function makeSession(req,res,u){const t=rand(32);await col('sessions').insertOne({th:sha(t),uid:u._id,ua:String(req.get('user-agent')||'').slice(0,160),ip:req.ip,at:new Date(),seen:new Date(),exp:new Date(Date.now()+7*864e5)});
 res.cookie(COOKIE,t,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'strict',maxAge:7*864e5,path:'/'})}
async function session(req,_res,next){req.user=null;const t=req.cookies&&req.cookies[COOKIE];
 if(typeof t==='string'){const s=await col('sessions').findOne({th:sha(t),exp:{$gt:new Date()}});
  if(s){const u=await col('users').findOne({_id:s.uid});if(u&&!u.disabled){req.user=u;req.sid=s._id;col('sessions').updateOne({_id:s._id},{$set:{seen:new Date(),exp:new Date(Date.now()+7*864e5)}})}}}next()}
const needUser=(req,res,next)=>req.user?next():res.status(401).json({error:'Please log in.'});
const needAdmin=(req,res,next)=>req.user&&req.user.role==='admin'&&req.user.totpOn?next():res.status(404).json({error:'Not found'});
const subActive=u=>!!(u&&u.subUntil&&new Date(u.subUntil)>new Date());
const csrf=(req,res,next)=>['GET','HEAD','OPTIONS'].includes(req.method)||req.get('x-rr')==='1'?next():res.status(403).json({error:'Blocked'});
module.exports={crypto,ObjectId,sha,rand,b32,totpOk,hotp,seal,open,connect,col,audit,makeSession,session,needUser,needAdmin,subActive,csrf,COOKIE};
