const test=require('node:test');
const assert=require('node:assert/strict');
test('study league includes students across pages, limits nonpublic profiles to league names and avatars and excludes staff',async()=>{
    const profiles=Array.from({length:80},(_,i)=>({username:'user'+i,name:'RealName'+i,avatar:'private'+i}));
    profiles.push({username:'kiankaki'});
    const rows=[
        {username:'user1',key:'account_type',value:'advisor'},
        {username:'user2',key:'account_type',value:'admin'},
        {username:'user3',key:'social_profile',value:{leagueVisible:false}},
        {username:'user79',key:'social_profile',value:{leagueVisible:true}}
    ];
    let saved;
    async function db(path,options){
        if(options?.method==='POST'){saved=JSON.parse(options.body).value;return [];}
        if(path.includes('username=eq.user0&key=eq.social_profile')&&saved)return [{value:saved}];
        const q=new URLSearchParams(path.split('?')[1]);
        if(path.startsWith('profiles?'))return profiles.slice(+q.get('offset'),+q.get('offset')+75);
        if(q.get('key').includes('account_type')){
            const names=q.get('username').slice(4,-1).split(',');
            return [...rows,...(saved?[{username:'user0',key:'social_profile',value:saved}]:[])].filter(r=>names.includes(r.username));
        }
        if(q.get('key').includes('study_history')){
            const date=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tehran'}).format(new Date());
            return q.get('username').slice(4,-1).split(',').map(username=>({
                username,key:'manual_reports',value:[{date,minutes:username==='user3'?51:username==='user5'?30:40}]
            }));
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
        assert.equal(board.length,77);
        assert.equal(board[0].seasonPoints,51);
        assert.equal(board[0].name,'RealName3');
        assert.equal(board[0].avatar,'private3');
        assert.equal(board[0].username,'');
        assert.equal(board[0].bio,undefined);
        assert.equal(board[0].grade,undefined);
        assert.equal(board.filter(p=>p.isMe).length,1);
        assert.deepEqual(board.filter(p=>p.username).map(p=>p.username),['user0','user79']);
        const participant=board.find(p=>p.name==='RealName4');
        assert.equal(participant.avatar,'private4');
        assert.equal(participant.username,'');
        assert.equal(res.body.settings.leagueVisible,true);
        assert.equal(board.filter(p=>p.anonymous).length,0);
        assert(!board.some(p=>p.username==='user3'||p.username==='kiankaki'||p.name==='RealName1'||p.name==='RealName2'));
        assert.equal(board.at(-1).rank,2);
        for(const enabled of [false,true]){
            await handler({method:'POST',query:{league:'study'},body:{action:'settings',leagueVisible:enabled}},res);
            assert.equal(saved.leagueParticipation,enabled);
            await handler({method:'GET',query:{league:'study'}},res);
            assert.equal(res.body.settings.leagueVisible,enabled);
            assert.equal(res.body.leaderboard.some(p=>p.isMe),enabled);
            assert.equal(res.body.leaderboard.length,enabled?77:76);
        }
    }finally{require.cache[id]=previous;delete require.cache[require.resolve('../api/social')];}
});
