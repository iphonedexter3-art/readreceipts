require('express-async-errors');
require("dotenv").config()
const express=require('express'),helmet=require('helmet'),rl=require('express-rate-limit'),cookieParser=require('cookie-parser'),path=require('path'),fs=require('fs');
for(const k of['MONGODB_URI','APP_SECRET','ENGINE_KEY','ADMIN_PATH'])if(!process.env[k]){console.error('Missing env var: '+k);process.exit(1)}
const L=require('./src/lib'),AP=process.env.ADMIN_PATH.replace(/[^a-zA-Z0-9_-]/g,''),P=p=>path.join(__dirname,p);
const app=express();app.set('trust proxy',1);app.disable('x-powered-by');
app.use(helmet({contentSecurityPolicy:{directives:{defaultSrc:["'self'"],scriptSrc:["'self'"],styleSrc:["'self'","'unsafe-inline'"],imgSrc:["'self'",'data:'],connectSrc:["'self'"],frameAncestors:["'none'"],objectSrc:["'none'"],baseUri:["'self'"],formAction:["'self'"],upgradeInsecureRequests:process.env.NODE_ENV==='production'?[]:null}}}));
app.get('/health',(q,r)=>r.send('ok'));
for(const d of['css','js','assets'])app.use('/'+d,express.static(P('public/'+d),{maxAge:'1h'}));
app.use(express.json({limit:'50kb'}),cookieParser(),L.session);
const toLogin=(q,r,n)=>q.user?n():r.redirect('/login'),page=f=>(q,r)=>r.sendFile(P(f));
app.use('/api',rl({windowMs:60e3,limit:150}),L.csrf);
app.use('/api',require('./src/routes/auth'),require('./src/routes/access'));
app.use('/api/admin',require('./src/routes/admin'));
app.get('/',page('public/index.html'));
app.get(['/login','/signup'],page('public/auth.html'));
app.get('/app',toLogin,page('public/app.html'));
app.get('/settings',toLogin,page('public/settings.html'));
app.get('/'+AP,L.needAdmin,(q,r)=>r.type('html').send(fs.readFileSync(P('private/admin.html'),'utf8').replace('__AP__',AP)));
app.get('/'+AP+'/admin.js',L.needAdmin,page('private/admin.js'));
app.use((q,r)=>r.status(404).send('Not found'));
app.use((e,q,r,n)=>{console.error(e);r.status(500).json({error:'Server error'})});
const argon2=require('argon2');
async function boot(){
 const ep=P('private/engine.enc'),sp=P('engine.src.js');
 if(!fs.existsSync(ep)&&fs.existsSync(sp)){fs.mkdirSync(P('private'),{recursive:true});fs.writeFileSync(ep,L.seal(fs.readFileSync(sp,'utf8'),process.env.ENGINE_KEY));console.log('Engine encrypted')}
 const au=(process.env.ADMIN_USER||'').toLowerCase(),ap=process.env.ADMIN_PASS;
 if(au&&ap&&ap.length>=10&&!await L.col('users').findOne({email:au})){await L.col('users').insertOne({email:au,name:au,role:'admin',pass:await argon2.hash(ap,{type:argon2.argon2id}),createdAt:new Date(),subUntil:new Date('9999-12-31'),failed:0});console.log('Admin created')}
 await L.col('settings').updateOne({_id:'main'},{$setOnInsert:{signupOpen:true}},{upsert:true})}
L.connect().then(boot).then(()=>app.listen(process.env.PORT||3000,()=>console.log('ReadReceipts up'))).catch(e=>{console.error('DB connection failed',e.message);process.exit(1)});
