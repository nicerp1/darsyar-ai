const day=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tehran'});
function append(log,start,end,source,taskId,cycle,subject){
    while(start<end){
        const date=day.format(start);
        const stop=Math.min(end,Date.parse(date+'T00:00:00+03:30')+86400000);
        const last=log.at(-1);
        if(last && last.date===date && last.end===start && last.source===source &&
           last.taskId===taskId && last.cycle===cycle && last.subject===subject)
            log[log.length-1]={...last,end:stop};
        else log.push({id:require('node:crypto').randomUUID(),date,start,end:stop,source,taskId,subject,cycle});
        start=stop;
    }
}
function reject(){throw Object.assign(Error('وضعیت تایمر تغییر کرده. جلسه فعلی را بررسی کن.'),{status:409})}
function advance(member,event,now){
    const previous=member.personal;
    if(event.type==='start'){
        if(previous?.id===event.id && previous)return member;
        if(previous?.running || (previous?.id||null)!==event.previous)reject();
        const {id,mode,seconds,work,rest,taskId,subject}=event;
        if(!/^[a-f0-9-]{36}$/i.test(id)||!['work','shortBreak','longBreak'].includes(mode)||
           ![seconds,work,rest].every(n=>Number.isInteger(n)&&n>=1&&n<=10800)||seconds>(mode==='work'?work:7200)||rest>3600)reject();
        return {...member,personal:{id,mode,work,rest,auto:event.auto!==false,running:true,at:now,until:now+seconds*1000,
            taskId:typeof taskId==='string'?taskId.slice(0,100):null,subject:String(subject||'مطالعه آزاد').slice(0,100)}};
    }
    if(!previous||event.id!==previous.id)reject();
    if(!previous.running)return member;
    const p={...previous},log=[...(member.log||[])];
    const capped=now-p.at>150*60000;
    let through=Math.min(now,p.at+150*60000);
    if(event.type==='pause'&&Number.isFinite(event.at))through=Math.min(through,event.at);
    through=Math.max(p.at,through);
    let stopped=false;
    while(p.at<through){
        const end=Math.min(p.until,through);
        if(p.mode==='work')append(log,p.at,end,'personal',p.taskId,p.id+'/'+p.until,p.subject);
        p.at=end;
        if(end===p.until){
            if(p.mode==='work')log[log.length-1].complete=true;
            p.mode=p.mode==='work'?'shortBreak':'work';
            p.until+=(p.mode==='work'?p.work:p.rest)*1000;
            if(p.auto===false){stopped=true;break;}
        }
    }
    p.running=!stopped&&!capped&&event.type!=='pause';
    p.expired=capped&&!stopped;
    return {...member,log,personal:p};
}
function project(data,member){
    const totals=new Map((data.study_history||[]).map(r=>[r.date,{...r}]));
    const records=[...(data.focus_records||[])];
    const tasks=new Map((data.schedule||[]).flatMap(d=>d.tasks||[]).filter(Boolean).map(t=>[t.id,t.subject]));
    for(const entry of member?.log||[]){
        const {date,id,start,end,taskId,source}=entry;
        if(source==='personal'){
            const row=totals.get(date)||{date,hours:0,sessions:0};
            row.hours=(Math.round(row.hours*3600000)+end-start)/3600000;
            if(entry.complete)row.sessions=(row.sessions||0)+1;
            totals.set(date,row);
        }
        records.push({id,date,source,taskId,subject:entry.subject||tasks.get(taskId)||'مطالعه در اتاق',
            seconds:(end-start)/1000,startedAt:new Date(start).toISOString(),endedAt:new Date(end-1).toISOString()});
    }
    return {study_history:[...totals.values()].sort((a,b)=>a.date.localeCompare(b.date)),
        focus_records:records,personal_timer:member?.personal||null,
        room_study_history:Object.entries(member?.days||{}).map(([date,ms])=>({date,hours:ms/3600000,sessions:0}))};
}
module.exports={append,advance,project};
