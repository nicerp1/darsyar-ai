const localDay=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tehran'});
const persianDay=new Intl.DateTimeFormat('en-US-u-ca-persian',{day:'numeric',timeZone:'Asia/Tehran'});
function monthStart(now){
    const midnight=Date.parse(localDay.format(now)+'T00:00:00+03:30');
    return midnight-(Number(persianDay.format(now))-1)*86400000;
}
async function studyLeague(db,students,now=Date.now()){
    const start=monthStart(now), since=localDay.format(start), today=localDay.format(now);
    const totals=new Map();
    for(let i=0;i<students.length;i+=75){
        const names=students.slice(i,i+75).map(s=>encodeURIComponent(s.username)).join(',');
        const rows=await db('app_data?username=in.('+names+')&key=in.(study_history,im_sr_member)&select=username,key,value');
        for(const {username,key,value} of rows){
            const days=totals.get(username)||new Map();
            totals.set(username,days);
            function add(date,seconds){
                if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||date<since||date>today||!Number.isFinite(seconds)||seconds<=0)return;
                days.set(date,Math.min(86400,(days.get(date)||0)+seconds));
            }
            if(key==='im_sr_member'){
                for(const [date,ms] of Object.entries(value?.days||{}))add(date,ms/1000);
                for(const entry of value?.log||[])if(entry.source==='personal')add(entry.date,(entry.end-entry.start)/1000);
            }else if(key==='study_history'&&Array.isArray(value)){
                for(const row of value)if(row && row.status!=='missed')add(row.date,key==='study_history'?row.hours*3600:row.minutes*60);
            }
        }
    }
    const people=students.flatMap(p=>{
        const seconds=Array.from(totals.get(p.username)?.values()||[]).reduce((a,b)=>a+b,0);
        return Math.floor(seconds)>1800 ? [{...p,seasonPoints:Math.floor(seconds/60)}] : [];
    });
    const sorted=people.sort((a,b)=>b.seasonPoints-a.seasonPoints);
    let rank=0;
    sorted.forEach((p,i)=>{if(!i||p.seasonPoints!==sorted[i-1].seasonPoints)rank=i+1;p.rank=rank});
    return sorted;
}
module.exports={studyLeague,monthStart};
