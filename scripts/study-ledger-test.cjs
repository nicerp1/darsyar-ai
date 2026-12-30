const test=require('node:test');
const assert=require('node:assert/strict');
const {advance,project,append}=require('../lib/study-ledger');
const id=require('node:crypto').randomUUID();
const start={id,type:'start',previous:null,mode:'work',work:2400,rest:600,seconds:2400,taskId:'a',subject:'زیست'};
const time=Date.parse('2026-11-24T23:50:00+03:30');
test('midnight and retries preserve exact personal time and legacy data',()=>{
    let m=advance({},start,time);
    assert.equal(advance(m,start,time+1),m);
    assert.throws(()=>advance(m,{...start,id:require('node:crypto').randomUUID()},time+50));
    for(const minutes of [1,2,10,40,40,50,51])m=advance(m,{type:'tick',id},time+minutes*60000);
    const data=project({study_history:[{date:'2026-11-24',hours:1}]},m);
    assert.deepEqual(data.study_history.map(r=>Math.round(r.hours*60)),[70,31]);
    assert.deepEqual(data.focus_records.map(r=>r.seconds),[600,1800,60]);
    assert.equal(data.study_history[1].sessions,1);
});
test('offline pause, resume and stale requests',()=>{
    const m=advance(advance({},start,time),{type:'pause',id,at:time+120000},time+300000);
    assert.equal(project({},m).focus_records[0].seconds,120);
    const resumed=advance(m,{...start,previous:id,id:require('node:crypto').randomUUID()},time+310000);
    assert.throws(()=>advance(resumed,{type:'tick',id},time+330000));
    assert.equal(advance(resumed,{type:'tick',id:resumed.personal.id},time+18000000).personal.running,false);
});
test('room detail never duplicates daily aggregate',()=>{
    const log=[];
    append(log,time,time+30000,'science','a',time);
    append(log,time+30000,time+60000,'science','a',time);
    const data=project({schedule:[{tasks:[{id:'a',subject:'زیست'}]}]},{days:{'2026-11-24':60000},log});
    assert.equal(data.focus_records[0].subject,'زیست');
    assert.equal(data.focus_records[0].seconds,60);
    assert.equal(data.study_history.length,0);
    assert.equal(data.room_study_history[0].hours,1/60);
});

test('browser clock resumes from server, retries offline pause without counting the outage',async()=>{
    const vm=require('node:vm');
    const src=require('node:fs').readFileSync(require.resolve('../js/pomodoro.js'),'utf8')+'\nPomodoro;';
    const disk=new Map(),errors=[];
    let now=time,member={},online=true;
    function open(){
        const data=project({},member);
        const ctx={
            Date:class extends Date{static now(){return now}},
            document:{getElementById:()=>null,querySelector:()=>null,querySelectorAll:()=>[]},
            window:{},crypto:require('node:crypto'),
            Storage:{getCurrentUser:()=>({username:'tester'}),getSettings:()=>({}),get:k=>data[k],applyServerData:v=>Object.assign(data,v)},
            Utils:{showToast:m=>errors.push(m),formatDuration:String,playSound:()=>{}},
            localStorage:{getItem:k=>disk.get(k),setItem:(k,v)=>disk.set(k,v),removeItem:k=>disk.delete(k)},
            setInterval:()=>1,clearInterval:()=>{},
            fetch:async(_,options)=>{
                if(!online)throw Error('offline');
                const {event}=JSON.parse(options.body);
                if(event)member=advance(member,event,now);
                return {ok:true,json:async()=>({data:project({},member),now})};
            }
        };
        const timer=vm.runInNewContext(src,ctx);
        timer.restore();
        return timer;
    }
    const timer=open();
    timer.startTimer();
    await timer.refresh();
    assert.deepEqual(errors,[]);
    now+=900000;
    const second=open();
    await second.refresh();
    assert.equal(second.coachingState().end,time+2400000);
    online=false;
    second.pauseTimer();
    await second.refresh();
    assert.equal(disk.size,1);
    online=true;
    now+=600000;
    await open().refresh();
    assert.equal(member.personal.running,false);
    assert.equal(disk.size,0);
    assert.equal(project({},member).focus_records.reduce((n,r)=>n+r.seconds,0),900);
});
