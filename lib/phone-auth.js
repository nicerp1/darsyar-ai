// Private app_data rows use the existing (username,key) primary key and RLS.
// im_* is excluded from bootstrap, client writes and advisor exports.
const {db,crypto,verifyPassword,getSession}=require('../api/_supabase');
const owner='kiankaki', phoneKey='im_verified_mobile';
const stamp=()=>new Date().toISOString();
const fail=(status,message)=>{throw Object.assign(new Error(message),{publicStatus:status})};
const digits=v=>String(v??'').replace(/[۰-۹٠-٩]/g,c=>String(c.charCodeAt(0)&15));
function normalizePhone(raw){
    const p=digits(raw).replace(/[\s()\-]/g,'').replace(/^(?:\+98|0098|98)(?=9\d{9}$)/,'0');
    return /^09\d{9}$/.test(p)?p:null;
}
const mac=s=>crypto.createHmac('sha256',process.env.SUPABASE_SERVICE_ROLE_KEY).update('ravand:otp:'+s).digest('hex');
const path=k=>'app_data?username=eq.'+owner+'&key=eq.'+k;
const row=(key,value,username=owner)=>({username,key,value,updated_at:stamp()});
async function read(k){return (await db(path(k)+'&select=value'))[0]?.value}
async function write(k,old,value){
    value.rev=crypto.randomUUID();
    const rows=old?await db(path(k)+'&value->>rev=eq.'+old.rev,{method:'PATCH',body:JSON.stringify({value,updated_at:stamp()})})
        :await db('app_data?on_conflict=username,key',{method:'POST',prefer:'resolution=ignore-duplicates,return=representation',body:JSON.stringify(row(k,value))});
    if(!rows?.length)fail(409,'درخواست دیگری در جریان است. دوباره تلاش کن.');
}
async function verified(username){
    return (await db('app_data?username=eq.'+encodeURIComponent(username)+'&key=eq.'+phoneKey+'&select=value'))[0]?.value;
}
async function lookup(phone){
    const rows=await db('app_data?key=eq.'+phoneKey+'&value->>number=eq.'+phone+'&select=username,value&limit=2');
    if(rows.length>1)fail(409,'برای بررسی شماره با پشتیبانی تماس بگیر.');
    return rows[0]?.value?.verifiedAt ? rows[0].username:null;
}
async function actor(req,purpose){
    if(purpose==='login'){
        const ownerName=await lookup(normalizePhone(req.body.phone));
        return ownerName ? ownerName+':'+(await verified(ownerName))?.rev : '';
    }
    if(!['change','link'].includes(purpose))return '';
    const user=await getSession(req,purpose==='change'?'username,password_hash':'username');
    if(!user)fail(401,'دوباره وارد حساب شو.');
    if(user.username!==req.body.expectedUser)fail(409,'حساب عوض شده. صفحه را تازه کن.');
    if(purpose==='change'){
        if(!verifyPassword(String(req.body.currentPassword||''),user.password_hash))fail(403,'رمز فعلی درست نیست.');
        const current=await verified(user.username);
        if(!current?.rev)fail(409,'اول شماره را تأیید کن.');
        return user.username+':'+current.rev;
    }
    if(await verified(user.username))fail(409,'شماره‌ات قبلاً تأیید شده.');
    return user.username;
}
async function send(req){
    const {purpose}=req.body||{},phone=normalizePhone(req.body?.phone);
    if(!phone||!['login','signup','link','change'].includes(purpose))fail(400,'شماره موبایل را با ۰۹ وارد کن.');
    if(!process.env.FARAZ_API_KEY)fail(503,'ارسال پیامک در حال حاضر در دسترس نیست. با رمز وارد شو.');
    const user=await actor(req,purpose);
    if(purpose==='change' && await lookup(phone))fail(409,'این شماره قبلاً ثبت شده.');
    const ip=(req.headers['x-vercel-forwarded-for']||req.socket?.remoteAddress||'unknown').split(',')[0].trim();
    const k='im_otp_'+mac(phone),ipKey='im_sms_'+mac(ip),now=Date.now();
    const [old,source]=await Promise.all([read(k),read(ipKey)]);
    if(crypto.randomInt(32)===0){
        const cutoff=encodeURIComponent(new Date(now-86400000).toISOString());
        await db('app_data?username=eq.'+owner+'&or=(key.like.im_otp_*,key.like.im_sms_*)&updated_at=lt.'+cutoff,{method:'DELETE'}).catch(()=>{});
    }
    const recent=r=>(r?.times||[]).filter(t=>t>now-3600000);
    if(recent(old).length>=5||recent(source).length>=25)fail(429,'تعداد درخواست‌ها زیاد بود. یک ساعت دیگه تلاش کن.');
    if(old?.next>now)fail(429,'برای ارسال دوباره '+Math.ceil((old.next-now)/1000)+' ثانیه صبر کن.');
    const code=String(crypto.randomInt(100000,1000000)),id=crypto.randomUUID();
    const challenge={id,purpose,user,hash:mac(id+code),times:[...recent(old),now],next:now+60000,expires:now+180000,tries:0,ready:false};
    await write(ipKey,source,{times:[...recent(source),now]});
    await write(k,old,challenge);
    let success=false;
    try{
        const response=await fetch('https://api.iranpayamak.com/ws/v1/sms/pattern',{
            method:'POST',redirect:'error',signal:AbortSignal.timeout(10000),
            headers:{'Api-Key':process.env.FARAZ_API_KEY.trim(),'Idempotency-Key':id,'Content-Type':'application/json'},
            body:JSON.stringify({code:process.env.FARAZ_PATTERN_CODE||'ClawOHDiWl',attributes:{code},recipient:phone,
                line_number:process.env.FARAZ_LINE_NUMBER||'90008361',number_format:'english'})
        });
        const body=await response.json();
        success=response.ok&&!!body&&!body.error&&body.success!==false&&!['error','failed',false].includes(body.status);
    }catch{}
    if(!success)fail(502,'پیامک ارسال نشد. یک دقیقه دیگه دوباره امتحان کن.');
    await write(k,challenge,{...challenge,ready:true});
    return {ok:true,challenge:id,cooldown:60,expiresIn:180};
}
async function consume(req,purpose){
    const body=req.body||{},phone=normalizePhone(body.phone),code=digits(body.code).trim();
    if(!phone||!/^\d{6}$/.test(code))fail(400,'شماره و کد شش‌رقمی رو بررسی کن.');
    const user=await actor(req,purpose),k='im_otp_'+mac(phone),old=await read(k);
    if(!old?.ready||old.id!==body.challenge||old.purpose!==purpose||old.user!==user||old.expires<=Date.now()||old.tries>=5)
        fail(400,'کد قابل استفاده نیست. کد تازه بگیر.');
    const ok=crypto.timingSafeEqual(Buffer.from(old.hash),Buffer.from(mac(old.id+code)));
    const next={...old,tries:old.tries+1,ready:!ok&&old.tries<4};
    if(!next.ready)delete next.hash;
    if(ok)next.next=Math.max(old.next,Date.now()+60000);
    await write(k,old,next);
    if(!ok)fail(400,next.ready?'کد درست نیست. دوباره بررسی کن.':'کد تازه بگیر.');
    return {phone,user};
}
// A unique reservation and the account record are inserted in one database statement.
// Bind the reservation to a random generation so deleting/recreating an account cannot restore it.
async function attach(username,phone,extra=[]){
    if(await lookup(phone))fail(409,'این شماره به حساب دیگری وصله. با شماره وارد شو.');
    const key='im_mobile_claim_'+crypto.createHash('sha256').update(phone).digest('hex');
    const stale=await read(key);
    if(stale){
        if(stale.pending)fail(409,'تغییر شماره در حال انجام است.');
        if(await lookup(phone))fail(409,'شماره قبلاً ثبت شده.');
        await db(path(key)+'&value->>rev=eq.'+stale.rev,{method:'DELETE'});
    }
    const rev=crypto.randomUUID();
    await db('app_data',{method:'POST',body:JSON.stringify([row(key,{rev}),row(phoneKey,{number:phone,verifiedAt:stamp(),rev},username),...extra])});
}
async function change(binding,phone){
    const [username,revision]=binding.split(':');
    const previous=await verified(username);
    if(!revision||previous?.rev!==revision||await lookup(phone))fail(409,'شماره تغییر کرده یا قبلاً ثبت شده.');
    const claim=n=>'im_mobile_claim_'+crypto.createHash('sha256').update(n).digest('hex');
    const key=claim(phone), stale=await read(key);
    if(stale){
        if(stale.pending||await lookup(phone))fail(409,'این شماره در دسترس نیست.');
        await db(path(key)+'&value->>rev=eq.'+stale.rev,{method:'DELETE'});
    }
    const rev=crypto.randomUUID();
    await db('app_data',{method:'POST',body:JSON.stringify([row(key,{rev,pending:true})])});
    const value={number:phone,verifiedAt:stamp(),rev};
    const updated=await db('app_data?username=eq.'+encodeURIComponent(username)+'&key=eq.'+phoneKey+'&value->>rev=eq.'+revision,
        {method:'PATCH',body:JSON.stringify({value,updated_at:stamp()})});
    if(!updated?.length){
        await db(path(key)+'&value->>rev=eq.'+rev,{method:'DELETE'});
        fail(409,'شماره تغییر کرده. دوباره تلاش کن.');
    }
    await db(path(key)+'&value->>rev=eq.'+rev,{method:'PATCH',body:JSON.stringify({value:{rev}})});
    await db(path(claim(previous.number))+'&value->>rev=eq.'+revision,{method:'DELETE'});
}
function error(res,e){
    return res.status(e.publicStatus||503).json({error:e.publicStatus?e.message:'درخواست انجام نشد. کمی بعد دوباره امتحان کن.'});
}
function guard(req,res){
    res.setHeader('Cache-Control','no-store');
    if(req.method!=='POST'||!/^application\/json\b/i.test(req.headers['content-type']||'')||req.headers['sec-fetch-site']==='cross-site')fail(400,'درخواست معتبر نیست.');
}
module.exports={change,send,consume,attach,lookup,verified,guard,error,normalizePhone,fail,row};
