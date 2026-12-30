const test=require('node:test');
const assert=require('node:assert/strict');
const {studyLeague,monthStart}=require('../lib/study-league');
test('Tehran month, only real entries, ties, hidden and missed study', async()=>{
    const now=Date.parse('2026-12-19T18:04:00+03:30');
    const start=monthStart(now);
    assert.equal(start,Date.parse('2026-11-22T00:00:00+03:30'));
    const db=async()=>[
        {username:'a',key:'study_history',value:[{date:'2026-12-19',hours:1},{date:'2026-11-21',hours:10}]},
        {username:'a',key:'manual_reports',value:[{date:'2026-12-19',minutes:20},{date:'2026-12-19',minutes:40,status:'missed'}]},
        {username:'a',key:'im_sr_member',value:{days:{'2026-12-19':600000}}},
        {username:'b',key:'im_sr_member',value:{log:[{date:'2026-12-19',source:'personal',start:0,end:4200000}]}},
        {username:'hidden',key:'manual_reports',value:[{date:'2026-12-19',minutes:900}]}
    ];
    const list=await studyLeague(db,[{username:'a'},{username:'b'}],now);
    assert.equal(list.length,2);
    const students=list.filter(p=>!p.bot);
    assert.deepEqual(students.map(p=>p.seasonPoints),[70,70]);
    assert.equal(students[0].rank,students[1].rank);
    assert.deepEqual(await studyLeague(db,[],now),[]);
});

test('league entry requires more than 30 minutes before rounding', async()=>{
    const students=[0,1799,1800,1801,1860].map(seconds=>({username:String(seconds)}));
    const db=async()=>students.map(({username})=>({username,key:'im_sr_member',value:{days:{'2026-12-19':Number(username)*1000}}}));
    const list=await studyLeague(db,students,Date.parse('2026-12-19T15:00:00Z'));
    assert.deepEqual(list.map(p=>p.username),['1860','1801']);
    assert.deepEqual(list.map(p=>p.rank),[1,2]);
});
