const test=require('node:test');
const assert=require('node:assert/strict');
test('study league includes students across pages, keeps private identities out and excludes staff',async()=>{
    const profiles=Array.from({length:80},(_,i)=>({username:'user'+i,name:'RealName'+i,avatar:'private'+i}));
    profiles.push({username:'kiankaki'});
    const rows=[
        {username:'user1',key:'account_type',value:'advisor'},
        {username:'user2',key:'account_type',value:'admin'},
        {username:'user3',key:'social_profile',value:{leagueVisible:false}},
        {username:'user79',key:'social_profile',value:{leagueVisible:true}}
    ];
    async function db(path){
        const q=new URLSearchParams(path.split('?')[1]);
        if(path.startsWith('profiles?'))return profiles.slice(+q.get('offset'),+q.get('offset')+75);
        if(q.get('key').includes('account_type')){
            const names=q.get('username').slice(4,-1).split(',');
            return rows.filter(r=>names.includes(r.username));
        }
        if(q.get('key').includes('study_history')&&q.get('username').includes('user3,')){
            return [{username:'user3',key:'manual_reports',value:[{date:new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tehran'}).format(new Date()),minutes:51}]}];
        }
        return [];
    }
    const id=require.resolve('../api/_supabase'),previous=require.cache[id];
    require.cache[id]={exports:{db,getSession:async()=>profiles[0],getAccountType:async()=>'student'}};
    try{
        const handler=require('../api/social');
        const res={status(n){this.code=n;return this},json(body){this.body=body}};
        await handler({method:'GET',query:{league:'study'}},res);
        assert.equal(res.code,200);
        const board=res.body.leaderboard;
        assert.equal(board.length,78);
        assert.equal(board[0].seasonPoints,51);
        assert(board[0].anonymous);
        assert.equal(board.filter(p=>p.isMe).length,1);
        assert.deepEqual(board.filter(p=>!p.anonymous).map(p=>p.username),['user0','user79']);
        assert(!JSON.stringify(board).includes('RealName3'));
        assert.equal(board.at(-1).rank,2);
    }finally{require.cache[id]=previous;delete require.cache[require.resolve('../api/social')];}
});
