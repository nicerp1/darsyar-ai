const test=require('node:test');
const assert=require('node:assert/strict');
const {studyLeague,monthStart}=require('../lib/study-league');
const rooms=require('../lib/study-companions');
test('Tehran month, real and simulated entries, ties, hidden and missed study', async()=>{
    const now=Date.parse('2026-12-19T18:04:00+03:30');
    const start=monthStart(now);
    assert.equal(start,Date.parse('2026-11-22T00:00:00+03:30'));
    const db=async()=>[
        {username:'a',key:'study_history',value:[{date:'2026-12-19',hours:1},{date:'2026-11-21',hours:10}]},
        {username:'a',key:'manual_reports',value:[{date:'2026-12-19',minutes:20},{date:'2026-12-19',minutes:40,status:'missed'}]},
        {username:'a',key:'im_sr_member',value:{days:{'2026-12-19':600000}}},
        {username:'b',key:'manual_reports',value:[{date:'2026-12-19',minutes:90}]},
        {username:'hidden',key:'manual_reports',value:[{date:'2026-12-19',minutes:900}]}
    ];
    const list=await studyLeague(db,[{username:'a'},{username:'b'}],now);
    assert.equal(list.length,18);
    const students=list.filter(p=>!p.bot);
    assert.deepEqual(students.map(p=>p.seasonPoints),[90,90]);
    assert.equal(students[0].rank,students[1].rank);
    assert.equal(rooms.roster(now+7*86400000).length,16);
    assert.equal(rooms.roster(now+365*86400000).length,16);
    for(const bot of rooms(now).flatMap(r=>r.bots)){
        const row=list.find(p=>p.username===bot.id);
        assert.equal(row.avatar,bot.avatar);
        assert.equal(row.seasonPoints,Math.floor(bot.seconds/60));
    }
});
