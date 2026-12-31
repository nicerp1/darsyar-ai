const { db, getSession, getAccountType } = require('./_supabase');

const normalize = value => String(value || '').trim().toLowerCase();
const unique = values => [...new Set((Array.isArray(values) ? values : []).map(normalize).filter(Boolean))];
const usernameFilter = values => `username=in.(${values.map(value => encodeURIComponent(value)).join(',')})`;
const getData = async (username, key, fallback) => (await db(`app_data?username=eq.${encodeURIComponent(username)}&key=eq.${encodeURIComponent(key)}&select=value`))?.[0]?.value ?? fallback;
const putData = (username, key, value) => db('app_data?on_conflict=username,key', { method: 'POST', prefer: 'resolution=merge-duplicates,return=minimal', body: JSON.stringify({ username, key, value, updated_at: new Date().toISOString() }) });
const present = (profile, social = {}) => ({ username: profile.username, name: String(social.displayName || profile.name || profile.username).slice(0, 40), avatar: profile.avatar || '👩‍🎓', grade: social.showGrade === false ? '' : (profile.grade || ''), bio: String(social.bio || '').slice(0, 120), xp: Math.max(0, Number(profile.xp) || 0), level: Math.max(1, Number(profile.level) || 1) });
const period = () => new Date().toISOString().slice(0, 7);

async function leagueStudents(study) {
    const students = [];
    // Legacy student accounts may have neither an account_type nor a social_profile row.
    for (let offset=0; ; offset+=75) {
        const profiles = await db('profiles?select=username,name,avatar,grade,xp,level&order=username.asc&limit=75&offset='+offset);
        const names = profiles.map(p=>p.username).filter(name=>name!=='kiankaki' && /^[a-z0-9_.-]{3,32}$/.test(name));
        if (names.length) {
            const keys = study ? 'account_type,social_profile' : 'account_type,social_profile,league_points';
            const rows = await db('app_data?key=in.('+keys+')&'+usernameFilter(names)+'&select=username,key,value');
            const records = new Map(names.map(name=>[name,{}]));
            for (const row of rows) records.get(row.username)[row.key]=row.value;
            for (const profile of profiles) {
                const data=records.get(profile.username);
                if (!data || (data.account_type && data.account_type!=='student')) continue;
                const settings=data.social_profile||{}, score=data.league_points||{};
                if(settings.leagueParticipation===false)continue;
                students.push({...present(profile,settings), visibility:settings.leagueVisible,
                    seasonPoints:score.period===period()?Math.max(0,Number(score.points)||0):0});
            }
        }
        if(profiles.length<75)break;
    }
    return students;
}

async function monthlyBoard(actor,friends,study){
    const students=await leagueStudents(study);
    const sorted=study ? await require('../lib/study-league').studyLeague(db,students)
        : students.sort((a,b)=>b.seasonPoints-a.seasonPoints).map((p,i)=>({...p,rank:i+1}));
    return sorted.map(({visibility,...p},index)=>{
        const isMe=p.username===actor.username;
        if(!isMe && visibility!==true && study){
            // Participation is scoped to the league, without a profile link.
            return {name:p.name,avatar:p.avatar,username:'',seasonPoints:p.seasonPoints,
                rank:p.rank,isFriend:friends.includes(p.username),isMe:false};
        }
        if(visibility!==true&&!isMe){
            // A position in this response, never a persistent account identifier.
            return {anonymous:true,name:'دانش‌آموز '+(index+1).toLocaleString('fa-IR'),username:'',
                avatar:'👤',seasonPoints:p.seasonPoints,rank:p.rank,isFriend:false,isMe:false};
        }
        return {...p,isMe,isFriend:friends.includes(p.username)};
    });
}

module.exports = async (req, res) => {
    try {
        const actor = await getSession(req);
        if (!actor) return res.status(401).json({ error: 'ابتدا وارد حساب شوید.' });
        if (await getAccountType(actor.username) !== 'student') return res.status(403).json({ error: 'فضای دوستان و لیگ مخصوص حساب دانش‌آموز است.' });
        if (req.method === 'GET') {
            const social = await getData(actor.username, 'social_profile', { showGrade: true, bio: '' });
            const friends = unique(await getData(actor.username, 'friends', []));
            const requests = unique(await getData(actor.username, 'friend_requests', []));
            const people = {};
            const names = unique([...friends, ...requests]).filter(name => /^[a-z0-9_.-]{3,32}$/.test(name));
            if (names.length) {
                const filter = usernameFilter(names);
                const [profiles, settings] = await Promise.all([
                    db(`profiles?${filter}&select=username,name,avatar,grade,xp,level`),
                    db(`app_data?key=eq.social_profile&${filter}&select=username,value`)
                ]);
                const socialByName = new Map(settings.map(row => [row.username, row.value]));
                profiles.forEach(profile => { people[profile.username] = present(profile, socialByName.get(profile.username) || {}); });
            }
            const leaderboard = await monthlyBoard(actor,friends,req.query?.league==='study');
            return res.status(200).json({ profile: present(actor, social), settings: { leagueVisible: req.query?.league==='study' ? social.leagueParticipation !== false : social.leagueVisible === true, showOnline: social.showOnline !== false, allowRequests: social.allowRequests !== false, showGrade: social.showGrade !== false, bio: String(social.bio || '') }, friends: friends.map(username => people[username]).filter(Boolean), requests: requests.map(username => people[username]).filter(Boolean), leaderboard, season: { title: 'لیگ ماهانه مطالعه', prize: null, verificationRequired: false } });
        }
        if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
        const action = String(req.body?.action || '');
        if (action === 'activity') {
            const today = new Date().toISOString().slice(0, 10), current = await getData(actor.username, 'league_points', {});
            const state = current.period === period() ? current : { period: period(), points: 0, daily: {} };
            const daily = { ...(state.daily || {}) }, used = Math.max(0, Number(daily[today]) || 0);
            const requested = Math.min(100, Math.max(0, Math.round(Number(req.body.points) || 0))), awarded = Math.min(requested, Math.max(0, 300 - used));
            if (awarded) { daily[today] = used + awarded; await putData(actor.username, 'league_points', { period: state.period, points: Math.max(0, Number(state.points) || 0) + awarded, daily }); }
            return res.status(200).json({ ok: true, awarded });
        }
        if (action === 'settings') {
            const current = await getData(actor.username, 'social_profile', {});
            // Participation is independent of the legacy public profile preference.
            const key=req.query?.league==='study'?'leagueParticipation':'leagueVisible';
            const value = { ...current, ...(typeof req.body.leagueVisible==='boolean'?{[key]:req.body.leagueVisible}:{}), showGrade: (req.body.showGrade ?? current.showGrade) !== false, bio: String(req.body.bio ?? current.bio ?? '').trim().slice(0, 120), displayName: String(req.body.displayName || current.displayName || actor.name || actor.username).trim().slice(0, 40) };
            for(const property of ['showOnline','allowRequests']) if(typeof req.body[property]==='boolean')value[property]=req.body[property];
            await putData(actor.username, 'social_profile', value);
            return res.status(200).json({ ok: true, settings: value });
        }
        const target = normalize(req.body?.username);
        if (!/^[a-z0-9_.-]{3,32}$/.test(target) || target === actor.username) return res.status(400).json({ error: 'نام کاربری دوست معتبر نیست.' });
        const profile = (await db(`profiles?username=eq.${encodeURIComponent(target)}&select=username`))?.[0];
        if (!profile || await getAccountType(target) !== 'student') return res.status(404).json({ error: 'دانش‌آموزی با این نام کاربری پیدا نشد.' });
        const mine = unique(await getData(actor.username, 'friends', []));
        const theirs = unique(await getData(target, 'friends', []));
        if (action === 'request') {
            if ((await getData(target,'social_profile',{})).allowRequests === false) return res.status(403).json({error:'این کاربر درخواست دوستی نمی‌پذیرد.'});
            if (mine.includes(target)) return res.status(409).json({ error: 'این دانش‌آموز در فهرست دوستان شماست.' });
            const pending = unique(await getData(target, 'friend_requests', []));
            if (!pending.includes(actor.username)) await putData(target, 'friend_requests', [...pending, actor.username]);
        } else if (action === 'accept') {
            const pending = unique(await getData(actor.username, 'friend_requests', []));
            if (!pending.includes(target)) return res.status(404).json({ error: 'درخواست فعالی وجود ندارد.' });
            await Promise.all([putData(actor.username, 'friend_requests', pending.filter(item => item !== target)), putData(actor.username, 'friends', unique([...mine, target])), putData(target, 'friends', unique([...theirs, actor.username]))]);
        } else if (action === 'reject') {
            await putData(actor.username, 'friend_requests', unique(await getData(actor.username, 'friend_requests', [])).filter(item => item !== target));
        } else if (action === 'remove') {
            await Promise.all([putData(actor.username, 'friends', mine.filter(item => item !== target)), putData(target, 'friends', theirs.filter(item => item !== actor.username))]);
        } else return res.status(400).json({ error: 'درخواست نامعتبر است.' });
        return res.status(200).json({ ok: true });
    } catch (error) { console.error('api/social.js failed:', error); res.status(500).json({ error: 'در حال حاضر ارتباط با لیگ برقرار نشد. لطفاً دوباره تلاش کنید.' }); }
};
