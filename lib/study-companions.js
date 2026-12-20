// Virtual public rooms. Presence is calculated on the server, never inserted into user records.
const titles = ['تجربی‌ها','دوازدهمی‌ها','یازدهمی‌ها','بچه‌های ریاضی','انسانی‌ها','مرور نهایی','حل تست','مطالعه آزاد'];
const names = 'باران کیان نیکا آرمان یلدا رادین مبینا مهراد سارا علی پرنیان سامان هلیا بردیا دریا رامین'.split(' ');
const startDay = Date.parse('2026-12-19T00:00:00+03:30');
const round = 1800000;
// A stable seed keeps schedules consistent across devices and server restarts.
function routine(day,i) {
    let seed=(Math.imul(day,2654435761)^Math.imul(i+1,1597334677))>>>0;
    function random(n){
        seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;
        return Math.floor((seed>>>0)/4294967296*n);
    }
    const base=[124,249,318,340,365,393,420,435,452,467,485,500,518,537,550,570];
    const slot=(i*5+day*3)%base.length;
    const spread=slot===0?18:45;
    const minutes=base[slot]+random(2*spread+1)-spread;
    const blocks=Math.max(2,Math.ceil(minutes/145)+random(2));
    const duration=Math.round(minutes*1.2);
    const windows=[];
    let remaining=duration;
    const span=Math.floor(1080/blocks);
    for(let k=0;k<blocks;k++){
        const avg=remaining/(blocks-k);
        const length=k===blocks-1?remaining:Math.max(remaining-(blocks-k-1)*(span-10),Math.min(span-10,Math.round(avg*(0.84+random(33)/100))));
        const start=330+k*span+random(Math.max(1,span-length-8));
        windows.push([start,length]);
        remaining-=length;
    }
    return windows;
}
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
        const minute = (clock-day*86400000)/60000;
        const windows = routine(day,i);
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

// Room boards use all time spent in that room, while the league uses the month.
let cachedDay,roomTotals;
rooms.forBoard = (room,now)=>{
    if(!room.bots?.length) return [];
    const today=Math.floor((now-startDay)/86400000);
    if(cachedDay!==today){
        const totals=new Map();
        for(let d=0;d<today;d++){
            for(const hall of rooms(startDay+(d+1)*86400000-1,true)){
                for(const bot of hall.bots){
                    const key=hall.id+bot.id;
                    totals.set(key,(totals.get(key)||0)+bot.seconds);
                }
            }
        }
        cachedDay=today;
        roomTotals=totals;
    }
    return room.bots.map(bot=>({...bot,seconds:bot.seconds+(roomTotals.get(room.id+bot.id)||0)}));
};
