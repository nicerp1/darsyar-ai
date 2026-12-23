const crypto=require('node:crypto');
function notice(username,title,at=Date.now(),extra={}){
    const id='notice_'+crypto.randomUUID(),createdAt=new Date(at).toISOString();
    return {username,key:id,value:{type:'coaching',id,title,createdAt,...extra},updated_at:createdAt};
}
async function announce({db,me,students,b,send,deny}){
    const targets=Array.isArray(b.targets)?[...new Set(b.targets)]:[];
    if(!targets.length||targets.length>40||!targets.every(u=>students.includes(u)))return deny();
    const text=typeof b.text==='string'?b.text.trim():'';
    const at=b.at??Date.now();
    if(!text||text.length>300||!Number.isSafeInteger(at)||at<Date.now()-60000||at>Date.now()+365*86400000)return deny(400);
    let room;
    if(b.room){
        if(!/^[a-f0-9-]{36}$/.test(b.room))return deny(400);
        const row=(await db('app_data?username=eq.'+encodeURIComponent(me)+'&key=eq.im_sr_room_'+b.room+'&select=value'))[0]?.value;
        if(!row||row.closed||row.visibility!=='private'||targets.length>=row.capacity)return deny(400);
        room={id:b.room,invite:row.invite};
    }
    const records=targets.map(user=>notice(user,'مشاور '+me+' · '+text,at,{advisor:me,room}));
    records.push(notice(me,text,at,{recipients:targets,room}));
    await db('app_data',{method:'POST',prefer:'return=minimal',body:JSON.stringify(records)});
    return send({ok:true});
}
async function mailbox({db,me,coach,send}){
    const time=new Date().toISOString();
    const rows=await db('app_data?username=eq.'+encodeURIComponent(me)+'&key=like.notice_*&value->>type=eq.coaching'+
        (coach?'':'&updated_at=lte.'+encodeURIComponent(time))+'&select=value&order=updated_at.desc&limit=80');
    return send({messages:rows.map(r=>r.value).filter(m=>m.createdAt<=time||coach&&m.recipients)});
}
async function reminders(db,user,peer,event,action){
    const now=Date.now();
    const titles={session:'پیشنهاد جلسهٔ جدید',booking:'درخواست جلسهٔ جدید',confirm:'جلسه تأیید شد',review:'نتیجهٔ بررسی گزارش',feedback:'بازخورد تازه',invoice:'بستهٔ مشاورهٔ جدید',pay:'ثبت پرداخت آزمایشی',exam:'نتیجهٔ آزمون',checkin:'گزارش حال امروز'};
    if(!titles[action])return;
    const rows=[notice(peer,titles[action]+' · '+user)];
    if(action==='confirm'&&event.start>now+60000){
        for(const who of [user,peer])rows.push(notice(who,'یادآوری جلسه · '+event.title,Math.max(now,event.start-30*60000)));
    }
    if(action==='pay'){
        const due=event.simulatedAt+event.days*86400000;
        for(const who of [user,peer])rows.push(notice(who,'یادآوری تمدید آزمایشی · '+event.title,Math.max(now,due-86400000)));
    }
    await db('app_data',{method:'POST',prefer:'return=minimal',body:JSON.stringify(rows)});
}
module.exports={announce,mailbox,reminders};
