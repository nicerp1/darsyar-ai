const { db, getSession, crypto } = require('../api/_supabase');

// Reserved im_* records are already excluded from generic data writes and account exports to other users.
const publicHalls = require('./study-halls');
const MEMBER = 'im_sr_member';
const ROOM = 'im_sr_room_';
const LEASE = 30000;
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const username = /^[a-z0-9_.-]{3,40}$/;
const enc = encodeURIComponent;
const presets = new Set(['library', 'rain', 'cafe', 'forest']);
const reactions = new Set(['ready', 'nice', 'wave']);
const localDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Tehran', year: 'numeric', month: '2-digit', day: '2-digit' });
const s = (v, max) => typeof v === 'string' ? v.trim().slice(0, max) : '';
const bounded = (v, min, max, fallback) => Number.isInteger(v) && v >= min && v <= max ? v : fallback;
const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };
const notFound = () => fail(404, 'اتاق پیدا نشد یا دعوت دیگر معتبر نیست.');
const same = (a, b) => typeof a === 'string' && typeof b === 'string' && /^[0-9a-f]{48}$/.test(a) && /^[0-9a-f]{48}$/.test(b) && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
const pathFor = key => 'app_data?key=eq.' + enc(key);
const owned = (key, user) => pathFor(key) + '&username=eq.' + enc(user);
const getMember = async user => (await db(owned(MEMBER, user) + '&select=value'))?.[0]?.value;
const getRoom = async id => {
    const hall=publicHalls(Date.now()).find(r=>r.id===id);
    if (hall) return {username:null,value:hall};
    return uuid.test(id || '') ? (await db(pathFor(ROOM + id) + '&select=username,value&limit=1'))?.[0] : null;
};

async function write(user, key, next, previous) {
    const value = { ...next, rev: crypto.randomUUID() };
    const data = { value, updated_at: new Date().toISOString() };
    const rows = previous
        ? await db(owned(key, user) + '&value->>rev=eq.' + enc(previous.rev), { method: 'PATCH', body: JSON.stringify(data) })
        : await db('app_data?on_conflict=username,key', { method: 'POST', prefer: 'resolution=ignore-duplicates,return=representation', body: JSON.stringify({ username: user, key, ...data }) });
    return rows?.length ? value : null;
}

async function change(user, key, read, next) {
    for (let i = 0; i < 5; i++) {
        const before = await read();
        const value = await next(before);
        if (value === before) return before;
        const saved = await write(user, key, value, before);
        if (saved) return saved;
    }
    fail(409, 'وضعیت هم‌زمان تغییر کرد؛ دوباره تلاش کن.');
}

// A run keeps its original anchor. Advancing a cycle never needs a browser tick.
function currentCycle(run, now) {
    if (!run?.repeat) return run;
    const length = run.restEnd - run.start;
    const at = run.paused || now;
    if (length <= 0 || at < run.restEnd) return run;
    const shift = Math.floor((at - run.start) / length) * length;
    return {...run,start:run.start+shift,focusEnd:run.focusEnd+shift,restEnd:run.restEnd+shift};
}
function phase(run, now) {
    if (run?.paused) return 'paused';
    if (!run || now >= (run.stoppedAt ?? Infinity)) return 'idle';
    const cycle = currentCycle(run,now);
    if(now >= cycle.restEnd) return 'idle';
    return now < cycle.focusEnd ? 'focus' : 'break';
}
function makeRun(focus, rest, now) {
    return { start: now, focusEnd: now + focus * 60000, restEnd: now + (focus + rest) * 60000 };
}

// The last packet is presence evidence. A peer reading the clock must not renew it.
const BACKGROUND_LIMIT = 150 * 60000;
function publicCycle(room,time) {
    const length=(room.focus+room.rest)*60000;
    const start=room.run.start+Math.floor((time-room.run.start)/length)*length;
    return makeRun(room.focus,room.rest,start);
}
function presentUntil(member, room) {
    if (!member?.seen) return 0;
    if (member.mode!=='solo' && room?.automated) {
        return member.background ? member.seen+BACKGROUND_LIMIT : Math.max(member.seen+LEASE,publicCycle(room,member.seen).restEnd);
    }
    const lease = member.seen + (member.background ? 300000 : LEASE);
    const runs = member.mode === 'solo' ? [member.solo] : [room?.previous, room?.run];
    const cycle = runs.find(run => run && !run.paused && run.start <= lease && (run.repeat ? (run.stoppedAt??Infinity) : run.restEnd) > member.seen);
    if (cycle?.repeat) {
        const last=currentCycle(cycle,member.seen);
        return Math.max(lease,Math.min(cycle.stoppedAt??Infinity,member.background?member.seen+BACKGROUND_LIMIT:last.restEnd));
    }
    return Math.max(lease, cycle?.restEnd || 0);
}

function credit(member, room, now) {
    if (!member.room || !member.seen) return member;
    const from=Math.max(member.seen,member.accountedAt||0);
    if(now<=from)return {...member,seen:Math.max(now,member.seen)};
    const until = Math.min(now, presentUntil(member, room));
    let runs = member.mode === 'solo' ? [member.solo] : [room?.previous, room?.run];
    if(member.mode!=='solo' && room?.automated){
        runs=[];
        for(let t=from;t<until;){
            const run=publicCycle(room,t);
            runs.push(run);
            t=run.restEnd;
        }
    }
    runs=runs.flatMap(run=>{
        if(!run?.repeat || run.paused)return [run];
        const intervals=[];
        const stop=Math.min(until,run.stoppedAt??Infinity);
        for(let t=Math.max(from,run.start);t<stop;){
            const cycle=currentCycle(run,t);
            if(cycle.restEnd<=t)break;
            intervals.push({...cycle,focusEnd:Math.min(stop,cycle.focusEnd)});
            t=cycle.restEnd;
        }
        return intervals;
    });
    const days = { ...member.days };
    const roomDays={...member.roomDays};
    const ids=Object.keys(member.totals||{});
    if(!member.roomDays&&ids.length===1)roomDays[ids[0]]={...days};
    const daily=roomDays[member.room]={...roomDays[member.room]};
    const totals = { ...member.totals };
    const log=[...(member.log||[])];
    let taskMs = member.taskMs || 0;
    for (const run of runs.filter(Boolean)) {
        const start = Math.max(from, run.start);
        const end = Math.min(until, run.focusEnd, run.paused || Infinity);
        if (end <= start) continue;
        require('./study-ledger').append(log,start,end,member.room,member.taskId||null,run.start);
        if (member.taskId) taskMs += end-start;
        const date = localDate.format(new Date(start));
        const last = localDate.format(new Date(end - 1));
        let boundary = end;
        if (date !== last) {
            let low = start, high = end;
            while (high - low > 1) {
                const mid = Math.floor((low + high) / 2);
                if (localDate.format(new Date(mid)) === date) low = mid; else high = mid;
            }
            boundary = high;
            daily[last]=(daily[last]||0)+end-boundary;
            days[last] = (days[last] || 0) + end - boundary;
        }
        daily[date]=(daily[date]||0)+boundary-start;
        days[date] = (days[date] || 0) + boundary - start;
        totals[member.room] = (totals[member.room] || 0) + end - start;
    }
    return { ...member, log, days, roomDays, totals, taskMs, seen: now };
}

// Save earned time even while a browser is frozen. A concurrent pulse, exit or
// pause takes precedence via the same revision check as normal room updates.
async function checkpoint(user,member,room,now){
    if(!member?.room||!member.seen||!room||room.bans?.includes(user))return member;
    const through=Math.min(now,presentUntil(member,room));
    if(through<=Math.max(member.seen,member.accountedAt||0))return member;
    const next={...credit(member,room,through),seen:member.seen,accountedAt:through};
    if(next.totals?.[member.room]===(member.totals?.[member.room]||0))return member;
    return await write(user,MEMBER,next,member) || await getMember(user);
}
async function settleMember(user){
    const member=await getMember(user);
    if(!member?.room||!member.seen)return member;
    try {
        const record=await getRoom(member.room);
        return await checkpoint(user,member,record?.value,Date.now());
    } catch {
        // A temporary room failure must not prevent login. A later pulse retries.
        return member;
    }
}

const empty = () => ({ room: null, seen: 0, mode: 'group', rooms: [], days: {}, totals: {}, hidden: false, solo: null, reaction: null, blocks: [] });
const history = member => Object.entries(member?.days || {}).sort().map(([date, ms]) => ({ date, hours: ms / 3600000, sessions: 0 }));
const roomInfo = (id, room, now) => ({ id, automated:!!room.automated, name: room.name, visibility: room.visibility, theme: room.theme, focus: room.focus, rest: room.rest, capacity: room.capacity, run: room.automated?{...room.run,repeat:true}:room.run, phase: phase(room.run, now) });
const fresh = now => '&value->>seen=gte.' + (now - 155 * 60000);

// Count authenticated participants once, regardless of tab count. Never send room details.
async function liveStudy(now) {
    const active = new Map();
    for (let offset=0; ; offset+=500) {
        const rows = await db(pathFor(MEMBER) + '&value->>room=not.is.null' + fresh(now)
            + '&select=username,value&order=username.asc&limit=500&offset=' + offset);
        for (const {username,value} of rows) {
            if (uuid.test(value.room)) active.set(username,value);
        }
        if (rows.length < 500) break;
    }
    const rooms = new Map(publicHalls(now).map(r=>[r.id,r]));
    const ids = [...new Set([...active.values()].map(m=>m.room))].filter(id=>!rooms.has(id));
    for (let i=0;i<ids.length;i+=40) {
        const keys=ids.slice(i,i+40).map(id=>ROOM+id);
        const rows=await db('app_data?key=in.('+keys.join(',')+')&value->>closed=eq.false&select=key,value');
        for (const row of rows) rooms.set(row.key.slice(ROOM.length),row.value);
    }
    let studying=0;
    for (const [user,m] of active) {
        const room=rooms.get(m.room);
        if (!room || room.bans?.includes(user) || presentUntil(m,room)<=now) continue;
        const run=m.mode==='solo'?m.solo:room.run;
        if (run?.start<=now && phase(run,now)==='focus') studying++;
    }
    return {studying,rivals:0}; // Older dashboards expect both fields.
}

async function directory(actor, now) {
    const member = await getMember(actor);
    const privateIds = (member?.rooms || []).filter(id => uuid.test(id)).slice(0, 40);
    const [all, mine, active] = await Promise.all([
        db('app_data?key=like.im_sr_room_*&value->>visibility=eq.public&value->>closed=eq.false&select=key,value&order=updated_at.desc&limit=60'),
        privateIds.length ? db('app_data?key=in.(' + privateIds.map(id => ROOM + id).join(',') + ')&value->>closed=eq.false&select=key,value&limit=40') : [],
        db(pathFor(MEMBER) + '&value->>room=not.is.null' + fresh(now) + '&select=value&limit=500')
    ]);
    const byId = new Map([...all, ...mine].map(row => [row.key.slice(ROOM.length), row.value]));
    const halls = publicHalls(now);
    for (const hall of halls) byId.set(hall.id,hall);
    const counts = new Map();
    for (const { value } of active || []) if (presentUntil(value, byId.get(value.room)) >= now) counts.set(value.room, (counts.get(value.room) || 0) + 1);
    const toEntry = ({key, value}) => ({ ...roomInfo(key.slice(ROOM.length), value, now), members: counts.get(key.slice(ROOM.length)) || 0 });
    return { halls:halls.map(h=>({...roomInfo(h.id,h,now),members:counts.get(h.id)||0})), public: (all || []).map(toEntry), private: (mine || []).filter(row => row.value.visibility === 'private' && !row.value.bans?.includes(actor)).map(toEntry), current: member?.room || null, history: history(member), now };
}

function roomAvatar(value) {
    if (typeof value !== 'string' || value.length > 200000) return null;
    if (/^avatar:[1-6]$/.test(value)) return value;
    return /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(value) ? value : null;
}

const adminName='kiankaki';
const listed=(m,id)=>m?.room===id || m?.rooms?.includes(id) || Object.hasOwn(m?.totals||{},id);
function weekStart(day){
    const d=new Date(day+'T00:00:00Z');
    d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+1)%7);
    return d.toISOString().slice(0,10);
}
// Only the owner sees unassigned time. Never add to days or lifetime totals.
function pendingDays(value,id,now){
    const today=localDate.format(now),start=weekStart(today);
    const entries=Object.entries(value.roomDays||{});
    const sum=days=>Object.entries(days||{}).reduce((n,[d,v])=>d>=start&&d<=today?n+v:n,0);
    const available=(value.totals?.[id]||0)-sum(value.roomDays?.[id]);
    if(available<=0)return [];
    const times=memberTimes(value,id,now,false);
    if(!times.weekPending&&!times.todayPending)return [];
    return Object.entries(value.days||{}).filter(([date])=>date>=start&&date<=today).map(([date,ms])=>{
        const remaining=ms-entries.reduce((n,[,days])=>n+(days[date]||0),0);
        return {date,remaining,max:Math.min(remaining,available)};
    }).filter(row=>row.max>0).sort((a,b)=>b.date.localeCompare(a.date));
}
function memberTimes(value,id,now,hidden){
    const total=value.totals?.[id]||0;
    const result=roomTimes(total,value.roomDays?.[id],now,hidden);
    if(hidden||!total)return result;
    // Old daily logs span all rooms. Recover only the part that cannot belong elsewhere.
    const today=localDate.format(now), start=weekStart(today);
    const sum=(entries,since)=>Object.entries(entries||{}).reduce((n,[date,ms])=>
        date>=since&&date<=today?n+Number(ms):n,0);
    const totals=Object.values(value.totals).reduce((a,b)=>a+Number(b),0);
    const recorded=Object.values(value.roomDays||{});
    const knownWeek=recorded.reduce((n,days)=>n+sum(days,start),0);
    const hereWeek=sum(value.roomDays?.[id],start);
    const remaining=Math.max(0,total-hereWeek);
    const elsewhere=Math.max(0,totals-knownWeek-remaining);
    for(const [key,since] of [['today',today],['week',start]]){
        const known=recorded.reduce((n,days)=>n+sum(days,since),0);
        const missing=Math.max(0,sum(value.days,since)-known);
        const lower=Math.min(remaining,Math.max(0,missing-elsewhere));
        result[key]=Math.floor((sum(value.roomDays?.[id],since)+lower)/1000);
        if(Math.min(remaining,missing)>lower){
            result[key+'Pending']=true;
        }
    }
    return result;
}
function roomTimes(ms,entries,now,hidden){
    if(hidden)return {seconds:null,today:null,week:null};
    const day=localDate.format(now),start=weekStart(day);
    let week=0;
    for(const [date,value] of Object.entries(entries||{}))if(date>=start&&date<=day)week+=value;
    return {seconds:Math.floor((ms||0)/1000),today:Math.floor((entries?.[day]||0)/1000),week:Math.floor(week/1000)};
}
async function pastMembers(id, active, room, viewer, actor, now) {
    const known=new Set(active.map(row=>row.username));
    const previous=new Map();
    // Two room-specific projections also recover older sessions trimmed from rooms.
    const fields='username,hidden:value->hidden,visibility:value->rosterFlags->'+id+',totals:value->totals,days:value->days,roomDays:value->roomDays';
    const filters=['value=cs.'+enc(JSON.stringify({rooms:[id]})),'value->totals->>'+id+'=not.is.null'];
    for(const filter of filters){
        for(let offset=0;;offset+=250){
            const rows=await db(pathFor(MEMBER)+'&'+filter+'&select='+fields+'&order=username.asc&limit=250&offset='+offset);
            for(const row of rows){
                const user=row.username;
                if(known.has(user)||!username.test(user)||room.bans?.includes(user)||viewer.blocks?.includes(user))continue;
                if(row.visibility==='removed'||(row.visibility==='hidden'&&actor!==adminName))continue;
                previous.set(user,{id:user,online:false,phase:'offline',...memberTimes(row,id,now,row.hidden),concealed:row.visibility==='hidden'});
            }
            if(rows.length<250)break;
        }
    }
    const names=[...previous.keys()],result=[];
    for(let i=0;i<names.length;i+=80){
        const profiles=await db('profiles?username=in.('+names.slice(i,i+80).map(enc).join(',')+')&select=username,name,avatar');
        for(const p of profiles)result.push({...previous.get(p.username),name:p.name||p.username,avatar:roomAvatar(p.avatar)});
    }
    return result.sort((a,b)=>a.name.localeCompare(b.name,'fa'));
}
async function snapshot(id, record, actor, member, now, includeRoster) {
    const r = record.value;
    const records = await db(pathFor(MEMBER) + '&value->>room=eq.' + id + fresh(now) + '&select=username,value&limit=500');
    const filtered = (records || []).filter(item => (actor===adminName || item.username===actor || !item.value.rosterFlags?.[id]) && presentUntil(item.value, r) >= now && !r.bans?.includes(item.username) && !member.blocks?.includes(item.username));
    // Persist idle senders at most once per minute even with many viewers.
    const stale=filtered.filter(({username,value})=>username!==actor &&
        now-Math.max(value.seen,value.accountedAt||0)>=60000);
    await Promise.all(stale.map(({username,value})=>checkpoint(username,value,r,now)
        .catch(()=>console.warn('Room checkpoint deferred'))));
    const usernames = filtered.map(item => item.username).filter(n => username.test(n));
    const profiles = usernames.length ? await db('profiles?username=in.(' + usernames.map(enc).join(',') + ')&select=username,name,avatar') : [];
    const names = new Map((profiles || []).map(p => [p.username, p]));
    return {
        canManageRoster:actor===adminName,
        alumni:includeRoster?await pastMembers(id,filtered,r,member,actor,now):undefined,
        now, taskId:member.taskId||null,taskSeconds:Math.floor((member.taskMs||0)/1000), room: roomInfo(id, r, now), host: actor === record.username, mode: member.mode, solo: member.solo,
        invite: actor === record.username ? r.invite : undefined, hidden: member.hidden,
        history: history(member),pendingDays:pendingDays(member,id,now),
        people: filtered.map(({ username, value }) => ({
            online:!!value.background || now-value.seen<=LEASE, concealed:actor===adminName && value.rosterFlags?.[id]==='hidden', id: username, name: names.get(username)?.name || username, avatar: roomAvatar(names.get(username)?.avatar), self: username === actor, host: username === record.username,
            ...memberTimes(credit(value,r,now),id,now,value.hidden && username !== actor),
            phase: phase(value.mode === 'solo' ? value.solo : r.run, now),
            reaction: value.reaction?.at > now - 10000 ? value.reaction.kind : null
        }))
    };
}

async function roomChat(record, member, user, body, now) {
    if (presentUntil(member, record.value) < now) notFound();
    const key = 'im_sr_chat_' + body.id;
    // The first chat storage row anchors a shared feed. Storage does not grant moderation.
    let owner = record.username;
    if (record.value.automated) {
        const find = async () => (await db(pathFor(key)+'&select=username&order=username.asc&limit=1'))?.[0]?.username;
        owner = await find();
        if (!owner && body.action === 'chat') return {messages:[]};
        if (!owner) {
            if (body.action !== 'chatSend' || !uuid.test(body.messageId || '') || !s(body.text,600)) fail(400,'پیام معتبر نیست.');
            await write(user,key,{messages:[]},null);
            owner = await find();
        }
    }
    const read = async () => (await db(owned(key, owner) + '&select=value'))?.[0]?.value;
    const { action, messageId, reply } = body;
    const chat = action === 'chat' ? await read() : await change(owner, key, read, async previous => {
        if (typeof messageId !== 'string' || !uuid.test(messageId)) fail(400, 'شناسه پیام معتبر نیست.');
        const messages = previous?.messages || [];
        const existing = messages.find(m => m.id === messageId);
        if (action === 'chatReact') {
            if (!existing || member.blocks?.includes(existing.sender) || record.value.bans?.includes(existing.sender))
                fail(409,'پیام دیگر در دسترس نیست.');
            const emoji = body.emoji;
            if (!['','👍','👎','❤️','🙏'].includes(emoji)) fail(400,'واکنش نامعتبر است.');
            const votes = (existing.votes || []).filter(v => v.user !== user);
            if (emoji) votes.push({user,emoji});
            return {messages:messages.map(m => m === existing ? {...m,votes} : m)};
        }
        if (action === 'chatDelete') {
            if (!existing) return previous;
            if (existing.sender !== user && record.username !== user) fail(403, 'اجازه حذف این پیام را نداری.');
            return { messages: messages.filter(m => m !== existing) };
        }
        if (existing?.sender === user) return previous;
        if (existing) fail(409, 'شناسه تکراری است.');
        const text = s(body.text, 601);
        if (!text || text.length > 600 || text.includes('\0')) fail(400, 'پیام باید بین ۱ تا ۶۰۰ نویسه باشد.');
        if (messages.some(m => m.sender === user && now - m.at < 900)) fail(429, 'کمی صبر کن و دوباره بفرست.');
        const target = messages.find(m => m.id === reply && !member.blocks?.includes(m.sender));
        const profile = (await db('profiles?username=eq.' + enc(user) + '&select=name'))?.[0];
        const message = { id:messageId, sender:user, name:s(profile?.name, 60) || user, text, at:now, reply:target?.id };
        return { messages:[...messages.slice(-79), message] };
    });
    const messages = (chat?.messages || []).filter(m => !member.blocks?.includes(m.sender) && !record.value.bans?.includes(m.sender));
    return { messages:messages.map(({votes = [], ...message}) => {
        const reactions = {};
        let mine = '';
        for (const vote of votes) {
            if (member.blocks?.includes(vote.user) || record.value.bans?.includes(vote.user)) continue;
            reactions[vote.emoji] = (reactions[vote.emoji] || 0) + 1;
            if (vote.user === user) mine = vote.emoji;
        }
        return {...message,reactions,mine};
    }) };
}

async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    try {
        if (req.method !== 'POST') return res.status(405).json({ error: 'درخواست معتبر نیست.' });
        if (req.headers?.['sec-fetch-site'] === 'cross-site') fail(403, 'درخواست معتبر نیست.');
        const actor = await getSession(req, 'username');
        if (!actor) return res.status(401).json({ error: 'ابتدا وارد حساب شوید.' });
        const user = actor.username, body = req.body || {}, now = Date.now();
        if (body.expectedUser && user !== body.expectedUser) fail(409, 'حساب کاربری تغییر کرده است.');
        const { action } = body;
        if (action === 'live') return res.status(200).json(await liveStudy(now));
        if (action === 'list') return res.status(200).json(await directory(user, now));
        let id = typeof body.id === 'string' ? body.id : '', record, member;
        if (action === 'create') {
            const name = s(body.name, 60);
            if (name.length < 2) fail(400, 'نام اتاق را وارد کن.');
            const open = await db('app_data?username=eq.' + enc(user) + '&key=like.im_sr_room_*&value->>closed=eq.false&select=key&limit=8');
            if (open?.length >= 8) fail(409, 'حداکثر ۸ اتاق باز می‌توانی داشته باشی.');
            id = crypto.randomUUID();
            const value = await write(user, ROOM + id, { name, visibility: body.visibility === 'public' ? 'public' : 'private', theme: presets.has(body.theme) ? body.theme : 'library', focus: bounded(body.focus, 5, 120, 40), rest: bounded(body.rest, 1, 30, 10), capacity: bounded(body.capacity, 2, 32, 12), invite: crypto.randomBytes(24).toString('hex'), closed: false, bans: [], run: null }, null);
            record = { username: user, value };
        } else record = await getRoom(id);
        if (!record?.value || record.value.closed || record.value.bans?.includes(user)) {
            if (['leave','suspend','pulse'].includes(action) && uuid.test(id)) {
                const member = await change(user, MEMBER, () => getMember(user), previous => previous?.room === id ? { ...credit(previous, record?.value, now), room:null, seen:0, solo:null } : previous);
                if (action === 'pulse') notFound();
                return res.status(200).json({now,history:history(member)});
            }
            notFound();
        }
        const room = record.value, host = user === record.username, joining = ['join', 'create'].includes(action);
        const prior = await getMember(user);
        const moderation=['hideMember','restoreMember','removeMember'].includes(action);
        if(moderation){
            if(user!==adminName)fail(403,'فقط مدیر سایت می‌تواند فهرست را تغییر دهد.');
            if(prior?.room!==id)notFound();
            const target=s(body.target,40);
            if(target===user||!username.test(target))fail(400,'عضو معتبر نیست.');
            await change(target,MEMBER,()=>getMember(target),current=>{
                if(!listed(current,id))notFound();
                const rosterFlags={...current.rosterFlags};
                if(action==='restoreMember')delete rosterFlags[id];
                else rosterFlags[id]=action==='hideMember'?'hidden':'removed';
                return {...current,rosterFlags};
            });
        }
        if (joining) {
            if (!host && room.visibility === 'private' && !prior?.rooms?.includes(id) && !same(room.invite, body.invite)) notFound();
            if (prior?.room !== id || presentUntil(prior, room) < now) {
                const present = await db(pathFor(MEMBER) + '&value->>room=eq.' + id + fresh(now) + '&select=username,value&limit=500');
                if ((present || []).filter(p => presentUntil(p.value, room) >= now && p.username !== user && !room.bans?.includes(p.username)).length >= room.capacity) fail(409, 'ظرفیت اتاق تکمیل است.');
            }
        } else if (prior?.room !== id) notFound();
        if (['chat','chatSend','chatDelete','chatReact'].includes(action)) {
            return res.status(200).json(await roomChat(record, prior, user, body, now));
        }

        if (['start', 'end', 'settings', 'invite', 'kick', 'close'].includes(action)) {
            if (!host) fail(403, 'این گزینه فقط برای میزبان است.');
            const value = await change(user, ROOM + id, async () => (await getRoom(id))?.value, latest => {
                if (!latest || latest.closed) notFound();
                if (action === 'start') {
                    if (phase(latest.run, now) !== 'idle') fail(409, 'جلسه هنوز تمام نشده.');
                    return { ...latest, previous: latest.run, run: {...makeRun(latest.focus, latest.rest, now),repeat:true} };
                }
                if (action === 'end') {
                    if (phase(latest.run, now) === 'idle') return latest;
                    return { ...latest, run: { ...latest.run, stoppedAt: now } };
                }
                if (action === 'close') return { ...latest, closed: true, run: phase(latest.run,now) === 'idle' ? latest.run : { ...latest.run, stoppedAt:now } };
                if (action === 'invite') return { ...latest, invite: crypto.randomBytes(24).toString('hex') };
                if (action === 'kick') {
                    const target = s(body.target, 40);
                    if (target === user || !username.test(target)) fail(400, 'عضو معتبر نیست.');
                    return { ...latest, bans: [...new Set([...(latest.bans || []), target])].slice(-250) };
                }
                const name = s(body.name, 60);
                return { ...latest, name: name.length >= 2 ? name : latest.name, theme: presets.has(body.theme) ? body.theme : latest.theme,
                    focus: bounded(body.focus, 5, 120, latest.focus), rest: bounded(body.rest, 1, 30, latest.rest),
                    capacity: bounded(body.capacity, 2, 32, latest.capacity) };
            });
            record = { ...record, value };
        }
        if (!moderation && !['assignDay','task','create','join','pulse','suspend','leave','mode','soloStart','soloPause','soloResume','soloReset','privacy','react','report','block','start','end','settings','invite','kick','close'].includes(action)) fail(400, 'عملیات شناخته نشد.');
        if (action === 'report') {
            const target = s(body.target, 40), reason = s(body.reason, 150);
            if (target === user || !reason || (target && (!username.test(target) || (await getMember(target))?.room !== id))) fail(400, 'مورد گزارش معتبر نیست.');
            const bucket = Math.floor(now / 60000), key = 'im_sr_report_' + id + '_' + bucket;
            await write(user, key, { room: id, target, reason, at: now }, null);
        }
        member = await change(user, MEMBER, () => getMember(user), async stored => {
            const before = stored || empty();
            if (joining && before.personal?.running) fail(409,'ابتدا تایمر فردی را متوقف کن.');
            if (!joining && before.room !== id) notFound();
            const priorRoom = before.room === id ? record.value : before.room && (await getRoom(before.room))?.value;
            const effective = Math.max(now, before.seen);
            const updated = { ...credit(before, priorRoom, effective), background: now<before.seen ? before.background : body.background === true };
            if (action === 'task' || (joining && Object.hasOwn(body,'taskId'))) {
                const taskId = s(body.taskId,100) || null;
                if(taskId !== updated.taskId) updated.taskMs=0;
                updated.taskId=taskId;
            }
            if (action === 'leave' || action === 'close') return { ...updated, room: null, solo: null, reaction: null,taskId:null,taskMs:0 };
            if (action === 'suspend') return { ...updated, seen: 0, solo: updated.solo && phase(updated.solo, effective) !== 'idle' && !updated.solo.paused ? { ...updated.solo, paused:effective } : updated.solo };
            if (joining && updated.rosterFlags?.[id]==='removed') {
                updated.rosterFlags={...updated.rosterFlags};
                delete updated.rosterFlags[id];
            }
            if (joining && before.room !== id) return { ...updated, room: id, seen: now, mode: 'group', solo: null, reaction: null, rooms: [id, ...before.rooms.filter(x => x !== id)] };
            if(action==='assignDay'){
                const entry=pendingDays(updated,id,effective).find(row=>row.date===body.date);
                if(!entry||entry.remaining!==body.remaining)fail(409,'زمان قبلاً ثبت شده یا تغییر کرده است.');
                const ms=body.all===true?entry.max:body.minutes*60000;
                if(!Number.isSafeInteger(ms)||ms<=0||ms>entry.max)fail(400,'زمان انتخابی از سابقهٔ این اتاق بیشتر است.');
                const days={...updated.roomDays?.[id]};
                days[entry.date]=(days[entry.date]||0)+ms;
                updated.roomDays={...updated.roomDays,[id]:days};
            }
            if (action === 'privacy') updated.hidden = body.hidden === true;
            if (action === 'block' && username.test(body.target || '') && body.target !== user) updated.blocks = [...new Set([...updated.blocks, body.target])].slice(-100);
            if (action === 'react' && reactions.has(body.kind) && phase(record.value.run, now) !== 'focus' && (!updated.reaction || now - updated.reaction.at >= 2500)) updated.reaction = { kind: body.kind, at: now };
            if (action === 'mode') {
                const next = body.mode === 'solo' ? 'solo' : 'group';
                if (next !== updated.mode) { updated.mode = next; updated.solo = null; }
            }
            if (updated.mode === 'solo') {
                const solo = updated.solo;
                if (action === 'soloStart' && (!solo || (!solo.paused && phase(solo, now) === 'idle'))) updated.solo = {...makeRun(bounded(body.focus, 5, 120, 40), bounded(body.rest, 1, 30, 10), now),repeat:true};
                if (action === 'soloPause' && solo && !solo.paused && phase(solo, now) !== 'idle') updated.solo = { ...solo, paused: now };
                if (action === 'soloResume' && solo?.paused) {
                    const shift = now - solo.paused;
                    updated.solo = { repeat:true, start: solo.start + shift, focusEnd: solo.focusEnd + shift, restEnd: solo.restEnd + shift };
                }
                if (action === 'soloReset') updated.solo = null;
            }
            return { ...updated, seen: effective };
        });
        if (['leave','close','suspend'].includes(action)) return res.status(200).json({ now, history: history(member) });
        return res.status(200).json(await snapshot(id, record, user, member, now, joining || moderation || body.roster===true));
    } catch (error) {
        if (!error.status) console.error('study rooms failed', error.message);
        return res.status(error.status || 500).json({ error: error.status ? error.message : 'اتصال به اتاق برقرار نشد. دوباره تلاش کن.' });
    }
}

async function coachPhase(member) {
    const room=(await getRoom(member.room))?.value, now=Date.now();
    if(!room||room.closed||member.hidden||presentUntil(member,room)<now)return null;
    const run=currentCycle(member.mode==='solo'?member.solo:room.run,now);
    const status=phase(run,now);
    if(!['focus','break'].includes(status))return null;
    return {status,start:status==='focus'?run.start:run.focusEnd,end:status==='focus'?run.focusEnd:run.restEnd};
}
async function personal(user,event){
    return change(user,MEMBER,()=>getMember(user),async stored=>{
        const member=stored||empty(), now=Date.now();
        if(event.type==='start' && member.room){
            const room=(await getRoom(member.room))?.value;
            if(presentUntil(member,room)>now)fail(409,'برای شروع تایمر فردی ابتدا از اتاق خارج شو.');
            return require('./study-ledger').advance({...credit(member,room,now),room:null,seen:0,solo:null,taskId:null,taskMs:0},event,now);
        }
        return require('./study-ledger').advance(member,event,now);
    });
}
module.exports = { personal, memberTimes, roomTimes, coachPhase, handler, credit, phase, makeRun, history, getMember, settleMember };
