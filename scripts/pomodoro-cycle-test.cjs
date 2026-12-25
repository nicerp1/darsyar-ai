const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
test('personal pomodoro keeps rotating with elapsed wall time and ignores breaks',()=>{
 const data={},callbacks=new Map();
 let now=Date.now();
 const ctx={
   Date:class extends Date{static now(){return now}},
   Storage:{getSettings:()=>({pomodoroWork:40,pomodoroShortBreak:10}),get:(k,f)=>data[k]??f,set:(k,v)=>data[k]=v,addXP:()=>{}},
   window:{},crypto:require('node:crypto'),document:{getElementById:()=>null,querySelectorAll:()=>[]},
   setInterval:(fn,delay)=>{callbacks.set(delay,fn);return delay},clearInterval:id=>callbacks.delete(id)
 };
 const timer=vm.runInNewContext(fs.readFileSync(require.resolve('../js/pomodoro.js'),'utf8')+'\nPomodoro;',ctx);
 const advance=minutes=>{now+=minutes*60000;callbacks.get(1000)?.();return timer.coachingState().status};
 timer.switchMode('work');
 timer.startTimer();
 assert.equal(advance(40),'break');
 assert.equal(advance(10),'focus');
 assert.equal(advance(65),'focus');
 assert.equal(timer.coachingState().end-now,25*60000);
 timer.pauseTimer();
 assert.equal(advance(10),'idle');
 assert.equal(data.focus_records.reduce((s,r)=>s+r.seconds,0),95*60);
 timer.startTimer();
 assert.equal(advance(25),'break');
 timer.resetTimer();
 assert.equal(advance(10),'idle');
});