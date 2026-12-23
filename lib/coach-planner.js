const days=['شنبه','یک‌شنبه','دوشنبه','سه‌شنبه','چهارشنبه','پنج‌شنبه','جمعه'];
const validInt=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const path=user=>'app_data?username=eq.'+encodeURIComponent(user)+'&key=eq.schedule';
const fail=message=>{throw Object.assign(new Error(message),{plan:true})};
function normalize(source){
    if(source!=null&&(!Array.isArray(source)||(source.length&&source.length!==7)))fail('برنامهٔ فعلی قابل خواندن نیست.');
    return days.map((day,dayIndex)=>{
        const d=source?.[dayIndex]||{};
        const tasks=d.tasks??d.slots?.filter(t=>t?.subject)??[];
        if(!Array.isArray(tasks))fail('برنامهٔ فعلی قابل خواندن نیست.');
        return {...d,day,dayIndex,tasks:[...tasks]};
    });
}
function prepare(input){
    if(!Array.isArray(input)||!input.length||input.length>100)fail('بین یک تا صد تسک وارد کن.');
    return input.map(t=>{
        if(!t||!validInt(t.day,0,6)||!validInt(t.durationMinutes,5,600)||typeof t.subject!=='string'||!t.subject.trim()||t.subject.length>100)fail('روز، زمان یا عنوان تسک معتبر نیست.');
        return {day:t.day,subject:t.subject.trim(),durationMinutes:t.durationMinutes,note:String(t.note||'').slice(0,300),
            color:/^#[0-9a-f]{6}$/i.test(t.color)?t.color:'#7751db'};
    });
}
async function publish(db,advisor,user,items,batch){
    const row=(await db(path(user)+'&select=value,updated_at'))[0];
    const plan=normalize(row?.value);
    const ids=new Set(plan.flatMap(d=>d.tasks.map(t=>t.id)));
    const prefix='coach-'+advisor+'-'+batch+'-';
    if([...ids].some(id=>String(id).startsWith(prefix)))return;
    items.forEach(({day,...t},i)=>{
        plan[day].tasks.push({...t,status:'pending',assignedBy:advisor,id:prefix+i});
    });
    const data={value:plan,updated_at:new Date().toISOString()};
    const result=row?await db(path(user)+'&updated_at='+(row.updated_at?'eq.'+encodeURIComponent(row.updated_at):'is.null'),{method:'PATCH',body:JSON.stringify(data)}):
        await db('app_data?on_conflict=username,key',{method:'POST',prefer:'resolution=ignore-duplicates,return=representation',body:JSON.stringify({...data,username:user,key:'schedule'})});
    if(!result?.length)fail('برنامه هم‌زمان تغییر کرد. دوباره تلاش کن.');
}
async function handle({db,save,getDataValue,coach,me,students,advisor,b,post,send,deny}){
    if(!coach){
        if(!post&&advisor&&b.student===me)return send({schedule:normalize(await getDataValue(me,'schedule',[]))});
        return deny();
    }
    if(post&&b.action==='editPublished'){
        if(!students.includes(b.student)||typeof b.id!=='string'||!b.id)return deny();
        const [item]=prepare([b.item]);
        const row=(await db(path(b.student)+'&select=value,updated_at'))[0];
        const plan=normalize(row?.value);
        const t=plan[item.day].tasks.find(t=>t.id===b.id);
        if(!t||!row||t.status==='completed'||t.subject!==b.before?.subject||
            t.note!==b.before.note||t.durationMinutes!==b.before.durationMinutes)
            fail('برنامه تغییر کرده است. آن را دوباره باز کن.');
        Object.assign(t,{subject:item.subject,note:item.note,durationMinutes:item.durationMinutes});
        const data={value:plan,updated_at:new Date().toISOString()};
        const result=await db(path(b.student)+'&updated_at='+(row.updated_at?'eq.'+encodeURIComponent(row.updated_at):'is.null'),{method:'PATCH',body:JSON.stringify(data)});
        if(!result?.length)fail('برنامه هم‌زمان تغییر کرد. دوباره تلاش کن.');
        return send({schedule:plan});
    }
    const key='im_coach_templates';
    const current=await getDataValue(me,key,[]);
    const today=new Date(new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tehran'}).format(Date.now())+'T00:00:00Z');
    const start=today.getTime()-((today.getUTCDay()+1)%7)*86400000;
    const weekKey=(user,offset=0)=>'im_coach_week_'+user+'_'+new Date(start-offset*604800000).toISOString().slice(0,10);
    if(!post){
        if(!students.includes(b.student))return deny();
        return send({previous:await getDataValue(me,weekKey(b.student,1),[]),templates:current,schedule:normalize(await getDataValue(b.student,'schedule',[]))});
    }
    if(b.action==='removeTemplate'){
        const templates=current.filter(t=>t.id!==b.id);
        await save(me,key,templates);
        return send({templates});
    }
    const items=prepare(b.items);
    if(b.action==='template'){
        const name=String(b.name||'').trim().slice(0,60);
        if(!name||current.length>=50)return deny(400);
        const templates=[{name,id:require('crypto').randomUUID(),items},...current];
        await save(me,key,templates);
        return send({templates});
    }
    if(b.action!=='publish'||!Array.isArray(b.targets)||!b.targets.length||b.targets.length>40||
        !b.targets.every(u=>students.includes(u))||!(/^[a-f0-9-]{36}$/i.test(b.batch)))return deny();
    const success=[],failed=[];
    const targets=[...new Set(b.targets)];
    for(let i=0;i<targets.length;i+=5){
        await Promise.all(targets.slice(i,i+5).map(async user=>{
            try{
                await publish(db,me,user,items,b.batch);
                const plan=normalize(await getDataValue(user,'schedule',[]));
                const snapshot=plan.flatMap((d,day)=>d.tasks.filter(t=>t.assignedBy===me).map(({subject,note,durationMinutes,color})=>({day,subject,note,durationMinutes,color})));
                await save(me,weekKey(user),snapshot);
                success.push(user)
            }
            catch{failed.push(user)}
        }));
    }
    return send({success,failed});
}
module.exports={handle,normalize,prepare,publish};
