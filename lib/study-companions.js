// Virtual public rooms. Presence is calculated on the server, never inserted into user records.
const titles = ['تجربی‌ها','دوازدهمی‌ها','یازدهمی‌ها','بچه‌های ریاضی','انسانی‌ها','مرور نهایی','حل تست','مطالعه آزاد'];
const names = 'باران کیان نیکا آرمان یلدا رادین مبینا مهراد سارا علی پرنیان سامان هلیا بردیا دریا رامین'.split(' ');
const startDay = Date.parse('2026-12-19T00:00:00+03:30');
const round = 1800000;
function rooms(now, includeOffline=false) {
    const age = Math.max(0, Math.floor((now-startDay)/86400000));
    const clock = now + 12600000;
    const slot = Math.floor(clock / round);

    const start = slot*round - 12600000;
    const run = {start,focusEnd:start+1500000,restEnd:start+round};
    const result = titles.slice(0,3+Math.floor(age/7)).map((name,i)=>({
        id:'f0ca5100-0000-4000-8000-00000000000'+i, name, automated:true,
        theme:['library','rain','forest','cafe'][i%4], visibility:'public', capacity:32,
        focus:25, rest:5, run, previous:{start:start-round,focusEnd:start-300000,restEnd:start}, bots:[]
    }));
    const count = names.length;
    const day = Math.floor(slot/48);
    for(let i=0;i<count;i++){
        const room = result[(i+day)%result.length];
        // Three non-overlapping blocks, averaging ~420 focused minutes after breaks.
        const minute = (clock-day*86400000)/60000;
        const windows = [360,690,1030].map((base,k)=>[
            base+(i*43+day*17+k*31)%130,
            145+(i*31+day*13+k*17)%47
        ]);
        const online=windows.some(([a,d])=>minute>=a && minute<a+d);
        if (!online && !includeOffline) continue;
        const focused=m=>Math.floor(m/30)*25+Math.min(25,m%30);
        let total=0, last=0;
        for (const [a,d] of windows.sort((x,y)=>x[0]-y[0])) {
            const from=Math.max(a,last), to=Math.min(minute,a+d);
            if(to>from) total+=focused(to)-focused(from);
            last=Math.max(last,to);
        }
        room.bots.push({id:'bot:'+i,name:names[i],avatar:'avatar:'+(1+i%6),bot:true,
            online,roomName:online?room.name:'',phase:!online?'idle':now<run.focusEnd?'focus':'break',seconds:Math.floor(total*60)});
    }
    return result;
}
module.exports = rooms;

rooms.roster = now => rooms(now,true).flatMap(r=>r.bots);
rooms.league = (now,seasonStart) => {
    const current = rooms.roster(now);
    const points = new Map(current.map(p=>[p.id,0]));
    const begin = Math.max(startDay,seasonStart);
    const midnight = t => Math.floor((t+12600000)/86400000)*86400000-12600000;
    for(let d=midnight(begin);d<=now;d+=86400000){
        const prior = d<begin ? new Map(rooms.roster(begin).map(p=>[p.id,p.seconds])) : new Map();
        for(const p of rooms.roster(Math.min(now,d+86400000-1))){
            const seconds=p.seconds-(prior.get(p.id)||0);
            points.set(p.id,(points.get(p.id)||0)+Math.max(0,seconds));
        }
    }
    return current.map(p=>({...p,seasonPoints:Math.floor(points.get(p.id)/60)}));
};
