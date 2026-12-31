const test = require('node:test');
const assert = require('node:assert/strict');
const { advance } = require('../lib/study-ledger');
for (const auto of [true,false,undefined]) {
    test('Personal timer transition with auto=' + auto, () => {
        const id = require('node:crypto').randomUUID();
        const start = advance({}, {type:'start', id, previous:null, mode:'work', seconds:60, work:60, rest:60, auto}, 1000);
        const result = advance(start,{type:'tick',id},151000);
        assert.equal(result.personal.running,auto!==false);
        assert.equal(result.personal.mode,auto===false?'shortBreak':'work');
        assert.equal(result.log.reduce((n,e)=>n+e.end-e.start,0),auto===false?60000:90000);
    });
}
test('Change requires current password and rejects mismatched account', async () => {
    const dbModule = require('../api/_supabase');
    const old = {...dbModule};
    try {
        Object.assign(dbModule, {
            getSession: async()=>({username:'student',password_hash:'test'}),
            verifyPassword:()=>false,
            db:async()=>assert.fail('no phone update expected')
        });
        const otp = require('../lib/phone-auth');
        for (const [expectedUser, publicStatus] of [['other',409],['student',403]]) {
            await assert.rejects(otp.consume({body:{phone:'09120000000',code:'111111',expectedUser}},'change'),{publicStatus});
        }
    } finally {Object.assign(dbModule,old);delete require.cache[require.resolve('../lib/phone-auth')];}
});
