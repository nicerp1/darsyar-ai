const {db,getSession,getAccountType,getLinkedStudents,getDataValue,findStudentAdvisor,crypto}=require('../api/_supabase');
const enc=encodeURIComponent;
const path=(user,key)=>'app_data?username=eq.'+enc(user)+'&key=eq.'+enc(key);
const save=(username,key,value)=>db('app_data?on_conflict=username,key',{method:'POST',prefer:'resolution=merge-duplicates,return=minimal',body:JSON.stringify({username,key,value,updated_at:new Date().toISOString()})});
const valid=s=>typeof s==='string' && /^[a-z0-9_.-]{3,32}$/.test(s);
const str=(v,n=240)=>typeof v==='string'?v.trim().slice(0,n):'';
function publicCard(res,profile){
    const escape=s=>String(s??'').replace(/[<>"'&]/g,c=>'&#'+c.charCodeAt(0)+';');
    res.setHeader('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'; font-src 'self'; base-uri 'none'; frame-ancestors 'none'");
    res.setHeader('Content-Type','text/html; charset=utf-8');
    if(!profile?.published)return res.status(404).send('صفحهٔ معرفی فعال نیست.');
    return res.status(200).send(`<!doctype html><html dir="rtl" lang="fa"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escape(profile.name)} | مشاورهٔ روند</title>
        <style>@font-face{font-family:r;src:url(/fonts/KalamehWeb-Regular.woff2)}body{margin:0;background:linear-gradient(140deg,#e1ebff,#faf9ff);font:18px/1.9 r,Tahoma,sans-serif;display:grid;place-items:center;min-height:100dvh;color:#24244b}main{width:min(82vw,560px);box-sizing:border-box;padding:clamp(20px,5vw,52px);background:white;border-radius:32px;box-shadow:0 15px 64px #46458b20;overflow-wrap:anywhere}p{white-space:pre-wrap}a{display:inline-block;background:#5847c7;color:white;padding:10px 24px;border-radius:15px;text-decoration:none}small{color:#6753ad}</style>
        <main><small>روند · مشاورهٔ تحصیلی</small><h1>${escape(profile.name)}</h1><p>${escape(profile.bio)}</p><p>برای ارتباط از پیام‌رسان روند، نام کاربری <bdi>@${escape(profile.username)}</bdi> را جست‌وجو کن.</p><a href="/">ورود به روند</a></main></html>`);
}

module.exports=async function coaching(req,res){
    res.setHeader('Cache-Control','private, no-store');
    const send=data=>res.status(200).json(data);
    const deny=(status=403)=>res.status(status).json({error:status===400?'اطلاعات واردشده معتبر نیست.':'دسترسی به این پرونده امکان‌پذیر نیست.'});
    try{
        if(req.method==='GET'&&valid(req.query?.profile)){
            const target=req.query.profile;
            const profile=await getAccountType(target)==='advisor'?await getDataValue(target,'im_coach_public'):null;
            return publicCard(res,profile);
        }
        if(req.headers['sec-fetch-site']==='cross-site')return deny();
        const user=await getSession(req,'username,name');
        if(!user)return deny(401);
        const me=user.username, role=await getAccountType(me), coach=role==='advisor';
        const post=req.method==='POST', b=post?req.body:req.query;
        if(!['GET','POST'].includes(req.method)||!b||(post&&!req.headers['content-type']?.startsWith('application/json')))return deny(400);
        if(post&&b.action==='publicCard'){
            if(!coach||typeof b.published!=='boolean')return deny();
            const profile={username:me,published:b.published,name:str(b.name,70),bio:str(b.bio,800)};
            if(profile.published&&(!profile.name||!profile.bio))return deny(400);
            await save(me,'im_coach_public',profile);
            return send(profile);
        }
        const advisor=coach?user:await findStudentAdvisor(me);
        if(post&&b.action==='reply'){
            if(role!=='student'||!valid(b.advisor)||typeof b.accept!=='boolean')return deny();
            const key='im_coach_invite_'+b.advisor;
            const invite=await getDataValue(me,key);
            if(!invite||invite.advisor!==b.advisor||invite.at!==b.at||await getAccountType(b.advisor)!=='advisor')return deny();
            if(b.accept){
                if(advisor&&advisor.username!==b.advisor)return deny();
                const linked=await getLinkedStudents(b.advisor);
                if(!linked.includes(me)){
                    await save(b.advisor,'linked_students',[...linked,me]);
                    try{await save(me,'im_coach_connected_'+b.advisor,{at:Date.now()})}catch{console.warn('Connection history unavailable')}
                }
            }
            await db(path(me,key)+'&value->>at=eq.'+invite.at,{method:'DELETE'});
            return send({ok:true});
        }
        const familyKey='im_coach_family';
        if(post&&b.action==='revokeFamily'){
            await db(path(me,familyKey),{method:'DELETE'});
            return send({ok:true});
        }
        if(post&&b.action==='shareFamily'){
            if(role!=='student'||!advisor||!valid(b.parent)||b.parent===me||b.parent===advisor.username)return deny();
            const parent=(await db('profiles?username=eq.'+enc(b.parent)+'&select=username'))[0];
            if(!parent)return deny(400);
            const data=await getDataValue(me,'im_coach_log_'+advisor.username,{events:[]});
            const reports=data.events.filter(e=>['exam','feedback'].includes(e.type)&&Array.isArray(b.ids)&&b.ids.includes(e.id))
                .slice(0,20).map(({title,text,type,at,total,correct,wrong})=>({title,text,type,at,total,correct,wrong}));
            if(!reports.length)return deny(400);
            await save(me,familyKey,{parent:b.parent,at:Date.now(),reports});
            return send({ok:true});
        }
        const students=coach?await getLinkedStudents(me):[];
        if(b.desk==='1'){
            if(!coach)return deny();
            return await require('./advisor-desk').handle({db,me,students,b,post,send,deny,getDataValue,res});
        }
        const student=coach?b.student:me;
        const notices=require('./coach-notices');
        if(!post&&b.mail==='1')return notices.mailbox({db,me,coach,send});
        if(post&&b.action==='announce'){
            if(!coach)return deny();
            return await notices.announce({db,me,students,b,send,deny});
        }
        if(b.planner==='1'){
            try{return await require('./coach-planner').handle({db,save,getDataValue,coach,me,students,advisor,b,post,send,deny})}
            catch(e){if(e.plan)return res.status(400).json({error:e.message});throw e}
        }
        if(!post&&b.overview==='1'){
            if(!advisor||(!coach&&role!=='student'))return deny();
            const users=coach?students.filter(valid):[me];
            return send({items:await require('./coach-insights').overview(db,users,advisor.username,coach)});
        }
        if(!post&&!b.student){
            const invites=role==='student'?(await db('app_data?username=eq.'+enc(me)+'&key=like.im_coach_invite_*&select=value')).map(r=>r.value):[];
            if(b.entry==='1')return send({me,advisor,invites});
            const family=await getDataValue(me,familyKey,null);
            const received=await db('app_data?key=eq.im_coach_family&value->>parent=eq.'+enc(me)+'&select=username,value');
            return send({role,students,advisor,invites,me,publicCard:coach?await getDataValue(me,'im_coach_public'):null,family:family?.parent,
                received:(received||[]).filter(r=>r.value.parent===me).map(r=>({student:r.username,reports:r.value.reports}))});
        }
        if(!advisor||!valid(student)||(coach?!students.includes(student):role!=='student'||b.student!==me))return deny();
        if(post&&b.action==='shareLive'){
            if(coach||typeof b.enabled!=='boolean'||b.advisor!==advisor.username)return deny();
            await save(me,'im_coach_live',{advisor:b.enabled?advisor.username:null,at:Date.now()});
            return send({ok:true});
        }
        if(post&&b.action==='pulse'){
            if(coach||b.advisor!==advisor.username||(await getDataValue(me,'im_coach_live'))?.advisor!==advisor.username)return deny();
            const at=Date.now();
            if(!['focus','break','idle'].includes(b.status)||!Number.isSafeInteger(b.end)||!Number.isSafeInteger(b.start)||b.end>at+181*60000)return deny(400);
            await save(me,'im_coach_pulse',{advisor:advisor.username,at,start:b.start,end:b.end,status:b.status,subject:str(b.subject,100)});
            return send({ok:true});
        }
        const key='im_coach_log_'+advisor.username;
        const read=()=>getDataValue(student,key,{revision:'',events:[]});
        const data=await read();
        if(!post){
            const [manual,legacy,plan,member]=await Promise.all(['manual_reports','focus_records','schedule','im_sr_member'].map(k=>getDataValue(student,k,[])));
            const focus=require('./study-ledger').project({focus_records:legacy,schedule:plan},member).focus_records;
            const reports=(Array.isArray(manual)?manual:[]).filter(r=>r?.id).slice(-80).reverse().map(({id,subject,date,minutes,status,notes,taskId})=>({id,subject,date,minutes,status,notes,taskId}));
            const records=(Array.isArray(focus)?focus:[]).filter(Boolean).slice(-80).reverse().map(({id,subject,seconds,endedAt,taskId})=>({id,subject,seconds,endedAt,taskId}));
            const tasks=(Array.isArray(plan)?plan:[]).flatMap(d=>Array.isArray(d?.tasks)?d.tasks:[]).filter(t=>t?.id&&t.subject).map(({id,subject,durationMinutes})=>({id,subject,durationMinutes}));
            let privateNote;
            if(coach){
                const note=await getDataValue(student,'im_coach_note_'+me)||await getDataValue(student,'admin_note');
                if(note?.updatedBy===me)privateNote=note.text;
            }
            return send({...data,reports,records,tasks,privateNote});
        }
        if(b.revision!==data.revision)return res.status(409).json({error:'اطلاعات تغییر کرده. صفحه را تازه کن.'});
        const events=[...data.events],now=Date.now();
        const event={id:crypto.randomUUID(),by:me,at:now,type:b.action,title:str(b.title,100),text:str(b.text,800)};
        if(['invoice','feedback','session'].includes(b.action)&&!coach)return deny();
        if(['pay','checkin','booking'].includes(b.action)&&coach)return deny();
        const source=events.find(e=>e.id===b.ref);
        switch(b.action){
            case 'review':{
                if(!coach)return deny();
                const manual=await getDataValue(student,'manual_reports',[]);
                const report=Array.isArray(manual)&&manual.find(r=>r.id===b.ref);
                if(!report||!['approve','revise'].includes(b.verdict))return deny(400);
                event.ref=b.ref;event.verdict=b.verdict;
                event.title=(b.verdict==='approve'?'تأیید گزارش ':'نیاز به اصلاح ')+str(report.subject,100);
                break;
            }
            case 'pay':
                if(!source||source.type!=='invoice'||source.simulatedAt)return deny(400);
                source.simulatedAt=now;
                break;
            case 'invoice':
                if(!Number.isSafeInteger(b.amount)||b.amount<1||b.amount>1e10||!Number.isInteger(b.days)||b.days<1||b.days>365)return deny(400);
                Object.assign(event,{amount:b.amount,days:b.days});
                break;
            case 'session':case 'booking':
                if(!Number.isSafeInteger(b.start)||b.start<=now||b.start>now+366*86400000)return deny(400);
                event.start=b.start;
                break;
            case 'confirm':
                if(!source||source.by===me||!['session','booking'].includes(source.type)||source.start<=now)return deny(400);
                source.confirmed=true;
                break;
            case 'exam':
                if(![b.correct,b.wrong,b.total].every(n=>Number.isInteger(n)&&n>=0)||b.total<1||b.total>10000||b.correct+b.wrong>b.total)return deny(400);
                for(const k of ['score','target'])if(b[k]!=null&&b[k]!==''){
                    if(!Number.isInteger(b[k])||b[k]<0||b[k]>100000)return deny(400);
                    event[k]=b[k];
                }
                if(b.taskId){
                    const plan=await getDataValue(student,'schedule',[]);
                    if(!Array.isArray(plan)||!plan.some(d=>Array.isArray(d?.tasks)&&d.tasks.some(t=>t?.id===b.taskId)))return deny(400);
                    event.taskId=b.taskId;
                }
                Object.assign(event,{correct:b.correct,wrong:b.wrong,total:b.total});
                break;
            case 'profile':case 'feedback':case 'checkin':break;
            default:return deny(400);
        }
        if(!['pay','confirm'].includes(b.action)){
            if(!event.title)return deny(400);
            events.unshift(event);
        }
        const value={revision:event.id,events};
        const row={username:student,key,value,updated_at:new Date(now).toISOString()};
        const result=data.revision?await db(path(student,key)+'&value->>revision=eq.'+data.revision,{method:'PATCH',body:JSON.stringify({value,updated_at:row.updated_at})}):
            await db('app_data?on_conflict=username,key',{method:'POST',prefer:'resolution=ignore-duplicates,return=representation',body:JSON.stringify(row)});
        if(!result?.length)return res.status(409).json({error:'پرونده تغییر کرده. دوباره بارگذاری کن.'});
        await notices.reminders(db,me,coach?student:advisor.username,source||event,b.action).catch(()=>console.warn('Coaching reminder failed'));
        return send(value);
    }catch{ return res.status(500).json({error:'ارتباط با پرونده برقرار نشد.'}); }
};
