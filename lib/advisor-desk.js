const {randomUUID}=require('node:crypto');
const tehran=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tehran',year:'numeric',month:'2-digit',day:'2-digit'});
const list=v=>Array.isArray(v)?v.filter(x=>x&&typeof x==='object'):[];
const stamp=v=>typeof v==='string'&&v.length<=40?Date.parse(v)||0:0;
const text=v=>typeof v==='string'?v.trim().slice(0,100):'';

function detail(data,advisor,days,now){
    const events=list(data['im_coach_log_'+advisor]?.events);
    const appointments=events.filter(e=>['booking','session'].includes(e.type)&&e.start>now)
        .map(({title,start,confirmed,by})=>({title,start,confirmed,by}));
    const activity=events.slice(0,8).map(({title,at,type})=>({title,at,type}));
    const subjects=[];
    const daySet=new Set(days);
    function record(day,subject,minutes,at){
        if(!daySet.has(day)||!Number.isFinite(minutes)||minutes<=0)return;
        subjects.push({day,subject:text(subject)||'بدون عنوان',minutes:Math.round(minutes)});
        if(at)activity.push({at,type:'study',title:text(subject)||'مطالعه'});
    }
    for(const r of list(data.manual_reports))if(r.status!=='missed')record(r.date,r.subject,Number(r.minutes),stamp(r.createdAt)||stamp(r.date));
    for(const r of list(data.focus_records)){
        const at=stamp(r.endedAt);
        if(at)record(tehran.format(at),r.subject,r.seconds/60,at);
    }
    const plan=list(data.schedule).slice(0,7).map(d=>{
        const tasks=list(d.tasks||d.slots).filter(t=>t.subject);
        const mins=items=>items.reduce((n,t)=>n+Math.min(1440,Math.max(0,Number(t.durationMinutes)||0)),0);
        return {goal:mins(tasks),finished:mins(tasks.filter(t=>t.status==='completed'))};
    });
    const linked=data['im_coach_connected_'+advisor]?.at;
    if(linked)activity.push({at:linked,type:'link',title:'پذیرش دعوت مشاوره'});
    if(data.planAt)activity.push({at:stamp(data.planAt),type:'plan',title:'به‌روزرسانی برنامه'});
    const recent=activity.filter(e=>e.at&&e.at<=now).sort((a,b)=>b.at-a.at).slice(0,8);
    return {appointments,activity:recent,plan,subjects};
}

async function handle({db,me,students,b,post,send,deny,getDataValue,res}){
    if(!post&&b.portraits){
        const ids=String(b.portraits).split(',');
        if(ids.length>16||ids.some(u=>!students.includes(u)||!/^[a-z0-9_.-]{3,32}$/.test(u)))return deny();
        return send({items:await db('profiles?username=in.('+ids.join(',')+')&select=username,avatar')});
    }
    const key='im_coach_tasks', state=await getDataValue(me,key,{revision:'',items:[]});
    if(!post)return send(state);
    if(b.revision!==state.revision)return res.status(409).json({error:'فهرست تغییر کرده، صفحه را تازه کن.'});
    let items=state.items;
    if(b.action==='add'){
        if(!text(b.title)||items.length>=300||!Number.isSafeInteger(b.due)||b.due<1||b.due>Date.now()+5*366*86400000||
            (b.user&&!students.includes(b.user)))return deny(400);
        items=[{id:randomUUID(),title:text(b.title),due:b.due,user:b.user||'',done:false},...items];
    }else{
        if(!items.some(x=>x.id===b.id))return deny(400);
        if(b.action==='toggle')items=items.map(x=>x.id===b.id?{...x,done:!x.done}:x);
        else if(b.action==='remove')items=items.filter(x=>x.id!==b.id);
        else return deny(400);
    }
    const value={revision:randomUUID(),items}, updated_at=new Date().toISOString();
    const result=state.revision?
        await db('app_data?username=eq.'+encodeURIComponent(me)+'&key=eq.'+key+'&value->>revision=eq.'+state.revision,
            {method:'PATCH',body:JSON.stringify({value,updated_at})}):
        await db('app_data?on_conflict=username,key',{method:'POST',prefer:'resolution=ignore-duplicates,return=representation',body:JSON.stringify({username:me,key,value,updated_at})});
    if(!result?.length)return res.status(409).json({error:'صفحه را تازه کن و دوباره تلاش کن.'});
    return send(value);
}
module.exports={detail,handle};
