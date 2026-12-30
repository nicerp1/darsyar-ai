const dateKey=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tehran',year:'numeric',month:'2-digit',day:'2-digit'});
const list=v=>Array.isArray(v)?v.filter(x=>x&&typeof x==='object'):[];
const number=v=>Number.isFinite(+v)&&+v>0?+v:0;
const sum=items=>items.reduce((a,b)=>a+b,0);

function summary(user,data,advisor,now=Date.now(),extended=false){
    const rooms=require('./study-rooms');
    const size=extended?60:14;
    const days=Array.from({length:size},(_,i)=>dateKey.format(now-(size-1-i)*86400000));
    const totals=new Map(days.map(d=>[d,0]));
    const add=(date,mins)=>{if(totals.has(date))totals.set(date,totals.get(date)+number(mins))};
    const member=data.im_sr_member;
    data={...data,...require('./study-ledger').project(data,member)};
    for(const entry of [...list(data.study_history),...rooms.history(member)])add(entry.date,entry.hours*60);
    const reports=list(data.manual_reports);
    for(const r of reports)if(r.status!=='missed')add(r.date,r.minutes);
    const times=Array.from(totals.values()).map(Math.round);
    const week=sum(times.slice(-7)),previous=sum(times.slice(-14,-7));
    const tasks=list(data.schedule).flatMap(d=>list(d.tasks||d.slots)).filter(t=>t.subject);
    const done=tasks.filter(t=>t.status==='completed').length;
    const events=list(data['im_coach_log_'+advisor]?.events);
    const reviewed=new Set(events.filter(e=>e.type==='review').map(e=>e.ref));
    const pending=reports.filter(r=>r.id&&!reviewed.has(r.id)).length;
    const sessions=events.filter(e=>e.confirmed&&e.start&&dateKey.format(e.start)===days.at(-1)).length;
    const alerts=[];
    if(!sum(times.slice(-3)))alerts.push('سه روز بدون ثبت مطالعه');
    if(previous&&week<previous*.75)alerts.push('افت بیش از ۲۵٪ در هفت روز');
    if(tasks.some(t=>t.status==='missed'))alerts.push('تسک عقب‌افتاده');
    const sharing=data.im_coach_live?.advisor===advisor;
    const pulse=data.im_coach_pulse;
    const live=sharing&&pulse?.advisor===advisor&&pulse.at>=data.im_coach_live.at&&now-pulse.at<75000&&pulse.end>now?pulse:null;
    return {user,days:days.slice(-14),times:times.slice(-14),...(extended?{dates:days,minutes:times,...require('./advisor-desk').detail(data,advisor,days,now)}:{}),week,previous,done,scheduled:sum(tasks.map(t=>number(t.durationMinutes))),planned:tasks.length,pending,sessions,alerts,sharing,live,
        simulated:sum(events.filter(e=>e.simulatedAt&&dateKey.format(e.simulatedAt).slice(0,7)===days.at(-1).slice(0,7)).map(e=>number(e.amount)))};
}
async function overview(db,users,advisor,extended=false){
    const keys=['study_history','manual_reports','im_sr_member','schedule','im_coach_live','im_coach_pulse','im_coach_log_'+advisor];
    if(extended)keys.push('focus_records','im_coach_connected_'+advisor);
    const results=[];
    for(let i=0;i<users.length;i+=40){
        const batch=users.slice(i,i+40);
        const [rows,profiles]=await Promise.all([db('app_data?username=in.('+batch.map(encodeURIComponent).join(',')+')&key=in.('+keys.map(encodeURIComponent).join(',')+')&select=username,key,value,updated_at'),
            extended?db('profiles?username=in.('+batch.map(encodeURIComponent).join(',')+')&select=username,name,grade'):[]]);
        for(const user of batch){
            const data=Object.fromEntries(rows.filter(r=>r.username===user).map(r=>[r.key,r.value]));
            data.planAt=rows.find(r=>r.username===user&&r.key==='schedule')?.updated_at;
            const stats=summary(user,data,advisor,Date.now(),extended);
            if(extended){
                const profile=profiles.find(p=>p.username===user);
                stats.name=profile?.name||user;
                stats.grade=profile?.grade||'';
            }
            if(stats.sharing&&data.im_sr_member?.room){
                const room=await require('./study-rooms').coachPhase(data.im_sr_member);
                if(room)stats.live={...room,subject:list(data.schedule).flatMap(d=>list(d.tasks)).find(t=>t.id===data.im_sr_member.taskId)?.subject||'مطالعه آزاد'};
            }
            results.push(stats);
        }
    }
    return results;
}
module.exports={overview,summary};
