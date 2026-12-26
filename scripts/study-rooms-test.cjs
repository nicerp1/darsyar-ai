const test = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const records = new Map();
const people = new Map(['alice', 'bob', 'carol','kiankaki'].map(username => [username, {username,name:username,avatar:'avatar:2'}]));
const clone = value => structuredClone(value);

// Model PostgREST filters and compare-and-swap writes without connecting to production.
async function db(path, options = {}) {
    const u = new URL('http://db/' + path), p = u.searchParams;
    if (u.pathname === '/profiles') {
        const accepted = (p.get('username') || '').slice(4,-1).split(',');
        return [...people.values()].filter(row => accepted.includes(row.username));
    }
    const keyOf = (username,key) => username + ':' + key;
    if (options.method === 'POST') {
        const row = JSON.parse(options.body), key = keyOf(row.username,row.key);
        if (records.has(key) && options.prefer?.includes('ignore-duplicates')) return [];
        records.set(key,clone(row)); return [row];
    }
    const matches = [...records.values()].filter(row => {
        for (const [key, filter] of p) {
            if (['select','order','limit'].includes(key)) continue;
            if(key==='value'&&filter.startsWith('cs.')){
                if(!row.value.rooms?.includes(JSON.parse(filter.slice(3)).rooms[0]))return false;
                continue;
            }
            if(key.startsWith('value->totals->>')){
                if(!Object.hasOwn(row.value.totals||{},key.split('->>')[1]))return false;
                continue;
            }
            const value = key.startsWith('value->>') ? row.value[key.slice(8)] : row[key];
            if (filter.startsWith('eq.') && String(value)!==filter.slice(3)) return false;
            if (filter.startsWith('gte.') && !(Number(value)>=Number(filter.slice(4)))) return false;
            if (filter.startsWith('like.') && !String(value).startsWith(filter.slice(5,-1))) return false;
            if (filter.startsWith('in.(') && !filter.slice(4,-1).split(',').includes(value)) return false;
            if (filter==='not.is.null' && value==null) return false;
        }
        return true;
    }).slice(Number(p.get('offset')||0)).slice(0,Number(p.get('limit')||1000));
    if(p.get('select')?.includes('visibility:value->rosterFlags')){
        const id=p.get('select').split('rosterFlags->')[1].split(',')[0];
        return matches.map(({username,value})=>({username,hidden:value.hidden,visibility:value.rosterFlags?.[id],roomDays:value.roomDays,days:value.days,totals:value.totals}));
    }
    if (options.method==='PATCH') {
        for (const row of matches) Object.assign(row,JSON.parse(options.body));
    }
    return clone(matches);
}
const supabase = require.resolve('../api/_supabase');
require.cache[supabase] = { exports: { db, getSession: async req => people.get(req.user), crypto:require('node:crypto') } };
const api = require('../lib/study-rooms');

async function call(user, action, data={}) {
    let status;
    const res={setHeader(){},status(n){status=n;return this;},json(body){return {status,body};}};
    return api.handler({method:'POST',user,body:{action,...data}},res);
}
async function good(user, action, data={}) {
    const result=await call(user,action,data);
    assert.equal(result.status,200,JSON.stringify(result));return result.body;
}

if (require.main === module) test('authenticated rooms: private links, shared timer, separate accounting and moderation', async t => {
    let clock=Date.UTC(2026,10,20,15);
    t.mock.method(Date,'now',()=>clock);
    assert.equal((await call(null,'list')).status,401);
    const {room,invite}=await good('alice','create',{name:'شب',visibility:'private',focus:5,rest:1});
    const id=room.id;
    assert.equal((await good('bob','list')).public.length,0);
    assert.equal((await call('bob','join',{id})).status,404);
    assert.equal((await call('bob','join',{id,invite:'f'.repeat(48)})).status,404);
    const uploaded = 'data:image/jpeg;base64,/9j/2Q==';
    people.get('alice').avatar = uploaded;
    const joined=await good('bob','join',{id,invite});
    assert.equal(joined.people.find(p=>p.id==='alice').avatar, uploaded);
    assert.equal(joined.people.find(p=>p.id==='bob').avatar, 'avatar:2');
    people.get('alice').avatar = 'data:image/svg+xml;base64,AAAA';
    assert.equal((await good('bob','pulse',{id})).people.find(p=>p.id==='alice').avatar, null);
    people.get('alice').avatar = 'avatar:2';
    assert.equal(joined.invite,undefined);
    assert.equal(joined.people.length,2);
    assert.equal((await call('bob','start',{id})).status,403);
    const started=await good('alice','start',{id});
    assert.equal((await call(null,'live')).status,401);
    assert.equal((await good('alice','live')).studying,2);
    const running=await good('bob','pulse',{id});
    assert.deepEqual(started.room.run,running.room.run);
    clock+=10000;
    const solo=await good('bob','mode',{id,mode:'solo'});
    assert.equal(solo.people.find(p=>p.self).seconds,10);
    assert.equal(solo.people.find(p=>p.self).today,10);
    assert.equal(solo.people.find(p=>p.self).week,10);
    await good('bob','soloStart',{id,focus:10,rest:2});
    clock+=5000;
    assert.equal((await good('bob','soloPause',{id})).people.find(p=>p.self).phase,'paused');
    assert.equal((await good('alice','live')).studying,1);
    clock+=12000;
    assert.equal((await good('bob','pulse',{id})).people.find(p=>p.self).seconds,15);
    await good('bob','soloResume',{id});
    clock+=5000;
    await Promise.all([good('bob','pulse',{id}), good('bob','pulse',{id})]);
    assert.equal((await good('bob','pulse',{id})).people.find(p=>p.self).seconds,20);
    clock+=4000;
    await good('bob','suspend',{id});
    clock+=80000;
    assert.equal((await good('bob','pulse',{id})).people.find(p=>p.self).seconds,24);
    await good('bob','privacy',{id,hidden:true});
    assert.equal((await good('alice','pulse',{id})).people.find(p=>p.id==='bob').seconds,null);
    await good('bob','report',{id,target:'alice',reason:'test'});
    const updated=await good('alice','invite',{id});
    assert.notEqual(updated.invite,invite);
    assert.equal((await call('carol','join',{id,invite})).status,404);
    const owner=await good('alice','kick',{id,target:'bob'});
    assert.equal(owner.people.some(p=>p.id==='bob'),false);
    assert.equal((await call('bob','pulse',{id})).status,404);
    const publicRoom=await good('carol','create',{name:'عمومی',visibility:'public',capacity:2});
    assert.equal((await good('bob','list')).public[0].id,publicRoom.room.id);
    await good('bob','join',{id:publicRoom.room.id});
    assert.equal((await call('alice','join',{id:publicRoom.room.id})).status,409);
    const done=await good('bob','leave',{id:publicRoom.room.id});
    assert.equal(Math.round(done.history.reduce((n,row)=>n+row.hours*3600,0)),24);
    assert.equal((await good('bob','list')).current,null);
});

if (require.main === module) test('focus credit clips expired presence, study phase and local-day boundary', () => {
    const now = Date.parse('2026-11-20T20:29:50Z'), id=randomUUID();
    const member={room:id,mode:'group',seen:now,days:{},totals:{}};
    const run=api.makeRun(1,1,now-39500);
    const next=api.credit(member,{run},now+90000);
    assert.equal(next.days['2026-11-20'],10000);
    assert.equal(next.days['2026-11-21'],10500);
    assert.equal(next.totals[id],20500);
    assert.equal(api.phase(run,run.focusEnd),'break');
});

module.exports = { call };

if (require.main === module) test('a frozen participant stays visible, accrues focus once and stops at break', async t => {
    records.clear();
    let clock = Date.UTC(2026,11,17,10);
    t.mock.method(Date,'now',()=>clock);
    const {room:{id}} = await good('alice','create',{name:'تمرکز',visibility:'public',focus:10,rest:2});
    await good('bob','join',{id});
    await good('alice','start',{id});
    const initial = await good('bob','pulse',{id,background:true});
    const seconds = result => result.people.find(p=>p.id==='bob')?.seconds;
    clock += 420000;
    assert.equal(seconds(await good('alice','pulse',{id})),420);
    assert.equal(seconds(await good('bob','pulse',{id})),420);
    await good('bob','mode',{id,mode:'solo'});
    await good('bob','soloStart',{id,focus:5,rest:2});
    clock += 345000;
    assert.equal(seconds(await good('alice','pulse',{id})),720);
    const resumed = await good('bob','pulse',{id});
    assert.equal(seconds(resumed),720);
    assert.equal(resumed.people.find(p=>p.self).phase,'break');
    assert.equal(initial.people.length,2);
    await good('bob','leave',{id});
    assert.equal(seconds(await good('alice','pulse',{id})),undefined);
});

if (require.main === module) test('practice rooms, privacy and task credit', async t=>{
    const seed=require('../lib/study-halls');
    let now=Date.parse('2026-12-19T18:04:00+03:30');
    t.mock.method(Date,'now',()=>now);
    records.clear();
    assert.equal(seed(now).length,3);
    assert.equal(seed(now+7*86400000).length,4);
    const halls=(await good('alice','list')).halls;
    assert.ok(halls.every(h=>!h.bots && h.members===0));
    const hall=halls[0];
    assert.deepEqual(await good('alice','live'),{studying:0,rivals:0});
    assert.equal((await good('alice','live')).studying,0);
    const id=hall.id;
    const a=await good('alice','join',{id,taskId:'math'});
    assert.equal(a.people.length,1);
    assert.equal(a.bots,undefined);
    assert.deepEqual(await good('alice','live'),{studying:1,rivals:0});
    assert.equal(a.host,false);
    assert.equal(a.taskId,'math');
    assert.equal((await call('alice','close',{id})).status,403);
    now+=90000;
    const pulse=await good('alice','pulse',{id});
    assert.equal(pulse.taskSeconds,90);
    assert.equal((await good('alice','task',{id,taskId:'arts'})).taskSeconds,0);
    const b=await good('bob','join',{id});
    assert.equal(b.taskId,null);
    assert.equal(b.people.length,2);
    assert.equal((await good('alice','chatSend',{id,messageId:randomUUID(),text:'سلام'})).messages.length,1);
    const [msg]=(await good('bob','chat',{id})).messages;
    const react=async (user,emoji)=>(await good(user,'chatReact',{id,messageId:msg.id,emoji})).messages[0];
    assert.equal((await react('bob','👍')).mine,'👍');
    assert.equal((await react('alice','👍')).reactions['👍'],2);
    await react('bob','❤️');
    const [seen]=(await good('alice','chat',{id})).messages;
    assert.deepEqual(seen.reactions,{'👍':1,'❤️':1});
    assert.equal(seen.mine,'👍');
    assert.ok(!('votes' in seen));
    assert.deepEqual((await react('bob','')).reactions,{'👍':1});
    assert.equal((await call('bob','chatReact',{id,messageId:msg.id,emoji:'x'})).status,400);
});

if (require.main === module) test('frozen class tab across public cycles: visible, saved, no duplicate task or break credit',async t=>{
    records.clear();
    const start=Date.parse('2026-12-20T10:00:00+03:30');
    let now=start;
    t.mock.method(Date,'now',()=>now);
    const id=(await good('alice','list')).halls[0].id;
    await good('alice','join',{id,taskId:'class'});
    await good('alice','pulse',{id,background:true});
    now+=97*60000; // Joined 30 min into the cycle: study 10 + 40 + 27 minutes.
    const expected=77*60;
    const peer=await good('bob','join',{id});
    assert.equal(peer.people.find(p=>p.id==='alice')?.seconds,expected);
    assert.equal((await good('bob','live')).studying,2);
    const saved=await api.getMember('alice');
    assert.equal(saved.seen,start);
    assert.equal(saved.days['2026-12-20'],expected*1000);
    assert.equal(saved.taskMs,expected*1000);
    now+=60000;
    const resumed=await good('alice','pulse',{id});
    assert.equal(resumed.taskSeconds,expected+60);
    assert.equal(resumed.people.find(p=>p.self).seconds,expected+60);
    assert.equal((await good('alice','pulse',{id})).taskSeconds,expected+60);
    await good('alice','leave',{id});
    now+=60000;
    assert.ok(!(await good('bob','pulse',{id})).people.some(p=>p.id==='alice'));
});

if (require.main === module) test('restoring stats after tab suspension credits once and never renews presence', async t=>{
    records.clear();
    const start=Date.parse('2026-12-20T23:40:00+03:30');
    let now=start;
    t.mock.method(Date,'now',()=>now);
    const id=(await good('alice','list')).halls[0].id;
    await good('alice','join',{id,background:true});
    now+=70*60000;
    const saved=await api.settleMember('alice');
    assert.equal(saved.days['2026-12-20'],20*60000);
    assert.equal(saved.days['2026-12-21'],40*60000);
    assert.equal(saved.seen,start);
    now+=24*3600000;
    const ended=await api.settleMember('alice');
    assert.equal(ended.totals[id],120*60000);
    assert.equal((await api.settleMember('alice')).totals[id],ended.totals[id]);
    assert.equal((await good('bob','live')).studying,0);
});

if(require.main===module) test('a background host is visible during class, with private task and pause boundaries',async t=>{
    records.clear();
    let now=Date.parse('2026-12-20T08:00:00+03:30');
    t.mock.method(Date,'now',()=>now);
    const {room:{id}}=await good('alice','create',{name:'کلاس',visibility:'public',focus:120,rest:10,taskId:'lesson'});
    await good('alice','start',{id});
    await good('alice','pulse',{id,background:true});
    now+=90*60000;
    const peer=await good('bob','join',{id});
    assert.equal(peer.people.find(p=>p.id==='alice').seconds,5400);
    assert.equal(peer.taskId,null);
    assert.equal((await api.getMember('alice')).taskMs,5400000);
    now+=35*60000;
    const restored=await good('alice','pulse',{id});
    assert.equal(restored.taskSeconds,7200);
    assert.equal(restored.room.phase,'break');
    await good('alice','mode',{id,mode:'solo'});
    await good('alice','soloStart',{id,focus:60,rest:5,background:true});
    now+=30*60000;
    await good('alice','soloPause',{id,background:true});
    now+=15*60000;
    assert.equal((await good('alice','pulse',{id})).taskSeconds,9000);
});

if(require.main===module)test('roster survives leaving, respects privacy, removal, hidden accounts and room boundaries',async()=>{
    records.clear();
    const {room:{id}}=await good('alice','create',{name:'اول',visibility:'public'});
    await good('bob','join',{id});
    await good('bob','privacy',{id,hidden:true});
    await good('bob','leave',{id});
    const roster=()=>good('alice','pulse',{id,roster:true});
    const old=(await roster()).alumni;
    assert.equal(old.length,1);
    assert.equal(old[0].online,false);
    assert.equal(old[0].seconds,null);
    assert.equal((await call('alice','hideMember',{id,target:'bob'})).status,403);
    const other=await good('carol','create',{name:'دوم',visibility:'private'});
    assert.deepEqual(other.alumni,[]);
    const admin=await good('kiankaki','join',{id});
    assert.equal(admin.canManageRoster,true);
    const moderate=action=>good('kiankaki',action,{id,target:'bob'});
    assert.ok((await moderate('hideMember')).alumni[0].concealed);
    assert.equal((await roster()).alumni.length,0);
    await good('bob','join',{id});
    assert.ok(!(await roster()).people.some(p=>p.id==='bob'));
    await moderate('restoreMember');
    assert.ok((await roster()).people.find(p=>p.id==='bob').online);
    await moderate('removeMember');
    assert.ok(!(await roster()).people.some(p=>p.id==='bob'));
    await good('bob','leave',{id});
    assert.equal((await roster()).alumni.length,0);
    await good('bob','join',{id});
    assert.ok((await roster()).people.some(p=>p.id==='bob'));
});
if(require.main===module)test('40/10 recurring group and solo timers count only work, including pause and explicit stop',async t=>{
    records.clear();
    let now=Date.parse('2026-12-20T08:00:00+03:30');
    t.mock.method(Date,'now',()=>now);
    const {room:{id}}=await good('alice','create',{name:'درس',visibility:'public'});
    await good('alice','start',{id,background:true});
    await good('bob','join',{id});
    await good('bob','mode',{id,mode:'solo'});
    await good('bob','soloStart',{id,background:true});
    const pulse=who=>good(who,'pulse',{id,background:true});
    const me=s=>s.people.find(p=>p.self);
    now+=40*60000;
    assert.equal((await pulse('alice')).room.phase,'break');
    assert.equal(me(await pulse('bob')).phase,'break');
    now+=10*60000;
    assert.equal((await pulse('alice')).room.phase,'focus');
    assert.equal(me(await pulse('bob')).phase,'focus');
    now+=65*60000;
    assert.equal(me(await pulse('alice')).seconds,95*60);
    assert.equal(me(await good('bob','soloPause',{id})).seconds,95*60);
    await good('alice','end',{id});
    now+=5*60000;
    assert.equal(me(await pulse('alice')).seconds,95*60);
    assert.equal(me(await good('bob','soloResume',{id})).seconds,95*60);
    now+=5*60000;
    assert.equal(me(await pulse('bob')).seconds,100*60);
    assert.equal((await pulse('alice')).room.phase,'idle');
});

if(require.main===module)test('room totals split at Tehran midnight and Saturday',()=>{
 const {roomTimes}=require('../lib/study-rooms');
 const days={'2026-12-18':10000,'2026-12-19':20000,'2026-12-20':30000};
 const now=Date.parse('2026-12-19T20:30:01Z');
 assert.deepEqual(roomTimes(60000,days,now,false),{seconds:60,week:50,today:30});
 assert.deepEqual(roomTimes(60000,days,now,true),{seconds:null,week:null,today:null});
});

if(require.main===module)test('old room logs distinguish cross-room totals from room-specific time, without double counting',()=>{
    const {memberTimes}=require('../lib/study-rooms');
    const now=Date.parse('2026-12-20T08:00:00Z');
    const value={totals:{a:60000},days:{'2026-12-19':20000,'2026-12-20':40000}};
    assert.deepEqual(memberTimes(value,'a',now,false),{seconds:60,today:40,week:60});
    value.totals.b=10000;
    value.days['2026-12-20']+=10000;
    assert.deepEqual(memberTimes(value,'a',now,false),{seconds:60,today:40,week:60,todayPending:true});
    value.roomDays={b:{'2026-12-20':10000}};
    assert.deepEqual(memberTimes(value,'a',now,false),{seconds:60,today:40,week:60});
    assert.deepEqual(memberTimes(value,'b',now,false),{seconds:10,today:10,week:10});
    assert.deepEqual(memberTimes(value,'b',now,true),{seconds:null,today:null,week:null});
});

if(require.main===module)test('Saturday: shared legacy hour and subsequent room time stay distinct',()=>{
 const {memberTimes}=require('../lib/study-rooms');
 const now=Date.parse('2026-12-26T09:00:00Z');
 const m={days:{'2026-12-26':4200000,'2026-12-20':7200000},totals:{science:6000000,b:5400000},roomDays:{science:{'2026-12-26':600000}}};
 assert.deepEqual(memberTimes(m,'science',now,false),{seconds:6000,today:600,week:600,todayPending:true,weekPending:true});
 assert.deepEqual(memberTimes(m,'science',now,true),{seconds:null,today:null,week:null});
});

if(require.main===module)test('owner restores 108 minutes to science once without changing lifetime time',async t=>{
 const now=Date.parse('2026-12-26T09:00:00Z');
 t.mock.method(Date,'now',()=>now);
 const {room:{id}}=await good('alice','create',{name:'تجربی‌ها',visibility:'public'});
 const row=records.get('alice:im_sr_member'),date='2026-12-26',remaining=6480000;
 Object.assign(row.value,{days:{[date]:remaining,'2026-12-20':9000000},totals:{[id]:remaining,b:9000000},roomDays:{}});
 const first=await good('alice','pulse',{id});
 assert.equal(first.pendingDays[0].remaining,remaining);
 const data={id,date,remaining,all:true};
 const saved=await good('alice','assignDay',data);
 const self=saved.people.find(p=>p.self);
 assert.equal(self.today,6480);assert.equal(self.week,6480);assert.equal(self.seconds,6480);
 assert.equal((await call('alice','assignDay',data)).status,409);
});
