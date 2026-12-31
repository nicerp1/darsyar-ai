const { db, getSession, decorateUser, listManagedStudents, findStudentAdvisor } = require('./_supabase');
module.exports = async (req, res) => {
    try {
        const user = await getSession(req);
        if (!user) return res.status(200).json({ user: null, data: {} });
        const rows = await db(`app_data?username=eq.${encodeURIComponent(user.username)}&key=not.like.im_*&select=key,value`);
        const privateKeys = new Set(['chat_reports','admin_note']);
        const data = Object.fromEntries((rows || []).filter(row => !privateKeys.has(row.key) && !/^(notice_|news_|read_)/.test(row.key)).map(row => [row.key, row.value]));
        const rooms = require('../lib/study-rooms');
        Object.assign(data,require('../lib/study-ledger').project(data,await rooms.settleMember(user.username)));
        const decorated = await decorateUser(user);
        decorated.phoneVerified=Boolean((await require('../lib/phone-auth').verified(user.username))?.verifiedAt);
        if (decorated.accountType === 'student') decorated.advisor = await findStudentAdvisor(user.username);
        const users = ['admin', 'advisor'].includes(decorated.accountType) ? await listManagedStudents(user) : undefined;
        res.status(200).json({ user: decorated, data, users });
    } catch (error) { console.error('api/bootstrap.js failed:', error); res.status(500).json({ error: 'در حال حاضر ارتباط با سرور برقرار نشد. لطفاً دوباره تلاش کنید.' }); }
};
