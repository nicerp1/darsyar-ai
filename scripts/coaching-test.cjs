const test=require('node:test');
const assert=require('node:assert/strict');
const api=require('../api/_supabase');
const rows=new Map();
const key=(u,k)=>u+'/'+k;
const get=(u,k,d)=>rows.get(key(u,k))??d;
const mocks={
    getSession:req=>({username:req.name}),
    getAccountType:u=>u==='coach'?'advisor':'student',
    getLinkedStudents:u=>get(u,'linked_students',[]),
    findStudentAdvisor:u=>get('coach','linked_students',[]).includes(u)?{username:'coach'}:null,
    getDataValue:get,
    db:(path,opts)=>{
        if(!opts)return path.startsWith('profiles?username=eq.parent&')?[{username:'parent'}]:[];
        if(opts.method==='DELETE'){
            const q=new URL('https://local/'+path).searchParams;
            rows.delete(q.get('username').slice(3)+'/'+q.get('key').slice(3));
            return [];
        }
        const row=JSON.parse(opts.body);
        if(Array.isArray(row)){
            for(const r of row)rows.set(key(r.username,r.key),r.value);
            return row;
        }
        const params=new URL('https://local/'+path).searchParams;
        const id=key(row.username||params.get('username').slice(3),row.key||params.get('key').slice(3));
        if(opts.method==='PATCH'&&params.get('value->>revision')!=='eq.'+rows.get(id).revision)return [];
        rows.set(id,structuredClone(row.value));
        return [row];
    }
};
const original={...api};
Object.assign(api,mocks);
const handler=require('../lib/coaching');
Object.assign(api,original);
async function run(name,body,expected=200){
    let result,status;
    await handler({name,headers:{'content-type':'application/json'},method:'POST',body:{student:'alice',...body}},
        {setHeader(){},status(code){status=code;return this},json(value){result=value}});
    assert.equal(status,expected,JSON.stringify(result));return result;
}
test('consent, student boundaries, simulated billing, exam and booking',async()=>{
    const reply={action:'reply',advisor:'coach',at:10,accept:true};
    await run('alice',reply,403);
    const invoice={action:'invoice',title:'ماه اول',amount:250000,days:30,revision:''};
    await run('coach',invoice,403);
    rows.set('alice/im_coach_invite_coach',{advisor:'coach',at:10});
    await run('alice',reply);
    await run('alice',invoice,403);
    const bill=await run('coach',invoice);
    const payment={action:'pay',revision:bill.revision,ref:bill.events[0].id};
    await run('bob',payment,403);
    await run('coach',payment,403);
    const paid=await run('alice',payment);
    assert.ok(paid.events[0].simulatedAt);
    await run('alice',payment,409);
    await run('alice',{...payment,revision:paid.revision},400);
    const exam={action:'exam',title:'زیست',correct:8,wrong:4,total:10,revision:paid.revision};
    await run('alice',exam,400);
    const score=await run('alice',{...exam,total:12});
    const booked=await run('alice',{action:'booking',title:'جلسه',start:Date.now()+3600000,revision:score.revision});
    const confirm={action:'confirm',ref:booked.events[0].id,revision:booked.revision};
    await run('alice',confirm,400);
    assert.equal((await run('coach',confirm)).events[0].confirmed,true);
});
test('family reports are explicitly selected, restricted to exam and feedback, revocable',async()=>{
    rows.set('coach/linked_students',['alice']);
    rows.set('alice/im_coach_log_coach',{events:[{id:'one',type:'exam',title:'math',by:'coach'},{id:'two',type:'invoice',amount:100},{id:'three',type:'feedback',title:'other'}]});
    const share={action:'shareFamily',parent:'parent',ids:['one','two']};
    await run('bob',share,403);
    await run('alice',share);
    const family=rows.get('alice/im_coach_family');
    assert.equal(family.reports.length,1);
    assert.equal(family.reports[0].title,'math');
    assert.equal(family.reports[0].by,undefined);
    await run('alice',{action:'revokeFamily'});
    assert(!rows.has('alice/im_coach_family'));
});
test('study totals combine three sources, personal timer needs fresh explicit consent',()=>{
    const now=Date.parse('2026-10-12T12:00Z'),date='2026-10-12';
    const {summary}=require('../lib/coach-insights');
    const data={study_history:[{date,hours:1}],manual_reports:[{id:'one',date,minutes:20},{id:'two',date,minutes:60,status:'missed'}],im_sr_member:{days:{[date]:600000}},im_coach_pulse:{advisor:'coach',at:now,end:now+120000,status:'focus'}};
    const stats=()=>summary('alice',data,'coach',now);
    assert.equal(stats().week,90);
    assert.equal(stats().live,null);
    data.im_coach_live={advisor:'coach',at:now-120000};
    assert.equal(stats().live.status,'focus');
    data.im_coach_pulse.at=now-80000;
    assert.equal(stats().live,null);
});
test('review limited to assigned advisor and known report',async()=>{
    rows.set('alice/im_coach_log_coach',{revision:'',events:[]});
    rows.set('alice/manual_reports',[{id:'r',subject:'Math'}]);
    const body={action:'review',revision:'',ref:'r',verdict:'approve'};
    await run('alice',body,403);
    await run('coach',{...body,ref:'missing'},400);
    assert.equal((await run('coach',body)).events[0].ref,'r');
});
test('plan publishing preserves completed tasks, blocks duplicate batches and unauthorized targets',async()=>{
    const {publish,prepare,normalize}=require('../lib/coach-planner');
    const days=normalize([]);
    days[0].tasks.push({id:'A',subject:'Math',status:'completed'});
    let value=days;
    const db=async(path,opt)=>{
        if(!opt)return [{value,updated_at:'2026-01-01'}];
        assert.match(path,/updated_at=eq/);
        value=JSON.parse(opt.body).value;
        return [value];
    };
    const items=prepare([{day:0,subject:'History',durationMinutes:55}]);
    for(let i=0;i<2;i++)await publish(db,'coach','alice',items,'example');
    assert.equal(value[0].tasks.length,2);
    assert.equal(value[0].tasks[0].status,'completed');
    assert.equal(value[0].tasks[1].assignedBy,'coach');
    assert.throws(()=>prepare([{day:10,subject:'bad',durationMinutes:-10}]));
    await run('coach',{planner:'1',action:'publish',items,batch:require('crypto').randomUUID(),targets:['bob']},403);
});
test('scheduled announcements only target linked students and stay hidden until release',async()=>{
    rows.set('coach/linked_students',['alice']);
    const at=Date.now()+3600000;
    const message={action:'announce',targets:['alice'],text:'test',at};
    await run('alice',message,403);
    await run('coach',{...message,targets:['bob']},403);
    await run('coach',message);
    const notice=Array.from(rows.values()).find(v=>v?.advisor==='coach'&&v?.title?.endsWith('test'));
    assert.equal(Date.parse(notice.createdAt),at);
    await require('../lib/coach-notices').mailbox({me:'alice',coach:false,db:async()=>[{value:notice}],send:data=>assert.equal(data.messages.length,0)});
});
test('public advisor profile requires opt-in and advisor account',async()=>{
    const card={action:'publicCard',published:true,name:'نمونه',bio:'متن معرفی'};
    await run('alice',card,403);
    const profile=await run('coach',card);
    assert.equal(profile.username,'coach');
    assert.equal((await run('coach',{...card,published:false})).published,false);
});

test('advisor tasks: isolation, validation, version checks, toggle and delete',async()=>{
    const task={desk:'1',revision:'',action:'add',title:'private',due:Date.now(),user:'alice'};
    await run('alice',task,403);
    await run('coach',{...task,user:'unlinked'},400);
    const created=await run('coach',task);
    await run('coach',task,409);
    const id=created.items[0].id;
    const updated=await run('coach',{desk:'1',action:'toggle',id,revision:created.revision});
    assert.equal(updated.items[0].done,true);
    const deleted=await run('coach',{desk:'1',action:'remove',id,revision:updated.revision});
    assert.equal(deleted.items.length,0);
});
test('extended analytics keep the last fortnight intact and attribute subjects by date',()=>{
    const now=Date.parse('2026-10-12T12:00Z');
    const data={study_history:[{date:'2026-10-12',hours:1},{date:'2026-10-04',hours:2},{date:'2026-09-20',hours:3}],
        focus_records:[{endedAt:'2026-10-12T11:00Z',subject:'Math',seconds:3600}],schedule:[{tasks:[{subject:'Math',durationMinutes:50,status:'completed'}]}]};
    const r=require('../lib/coach-insights').summary('alice',data,'coach',now,true);
    assert.deepEqual([r.week,r.previous,r.minutes.length,r.times.length],[60,120,60,14]);
    assert.deepEqual(r.plan[0],{goal:50,finished:50});
    assert.equal(r.subjects[0].minutes,60);
    assert.equal(r.minutes.reduce((s,n)=>s+n,0),360);
});
