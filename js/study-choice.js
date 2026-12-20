window.StudyChoice = (() => {
    function open(task) {
        const dialog=document.createElement('dialog');
        dialog.className='ra-choice';
        dialog.setAttribute('aria-labelledby','ra-choice-title');
        dialog.innerHTML='<form method="dialog"><h2 id="ra-choice-title">کجا درس می‌خونی؟</h2><p></p><button value="solo">تمرکز فردی · پومودورو</button><button value="group">اتاق مطالعه گروهی</button><button value="cancel">انصراف</button></form>';
        dialog.querySelector('p').textContent=task?.subject || 'مطالعه آزاد';
        dialog.onclose=()=>{
            dialog.remove();
            if(dialog.returnValue==='group'){
                StudyRooms.setTask(task);
                App.navigate('study-rooms');
            }else if(dialog.returnValue==='solo'){
                if(task) Pomodoro.setTaskFromExternal(task.subject,task.durationMinutes,task.id);
                App.navigate('pomodoro');
            }
        };
        document.body.append(dialog);dialog.showModal();
    }
    const chip=document.createElement('button');
    chip.type='button';chip.className='ra-mini';chip.hidden=true;
    chip.title='باز کردن پومودورو';
    chip.onclick=()=>App.navigate('pomodoro');
    document.body.append(chip);
    const view=document.getElementById('view-pomodoro');
    function sync(){
        chip.hidden=view.dataset.timerState!=='running'||view.classList.contains('active')||!Storage.getCurrentUser();
        if(!chip.hidden)chip.textContent='◷  '+document.getElementById('pomo-display-time').textContent;
    }
    new MutationObserver(sync).observe(view,{attributes:true,attributeFilter:['class','data-timer-state']});
    new MutationObserver(sync).observe(document.getElementById('pomo-display-time'),{childList:true,characterData:true,subtree:true});
    document.addEventListener('pomodoro:rendered',sync);
    return {open};
})();
