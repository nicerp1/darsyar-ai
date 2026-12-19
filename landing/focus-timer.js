(() => {
    const root = document.querySelector('.clock');
    const output = root.querySelector('#remaining');
    const go = root.querySelector('#go');
    const status = root.querySelector('[role=status]');
    let duration = 1500000, left = duration, deadline = 0, handle;
    function stop() {
        clearInterval(handle);
        deadline = 0;
    }
    function render() {
        if (deadline) left = Math.max(0, deadline - Date.now());
        const seconds = Math.ceil(left / 1000);
        output.textContent = [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2, '0')).join(':');
        if (!left) {
            stop();
            status.textContent = duration === 300000 ? 'استراحت تمام شد.' : 'دور تمرکز تمام شد.';
            go.textContent = 'شروع دوباره';
        }
    }
    function reset() {
        stop();
        left = duration;
        status.textContent = '';
        go.textContent = duration === 300000 ? 'شروع استراحت' : 'شروع تمرکز';
        render();
    }
    go.onclick = () => {
        if (deadline) {
            render();
            stop();
            if (left) go.textContent = 'ادامه';
        } else {
            if (!left) reset();
            deadline = Date.now() + left;
            handle = setInterval(render, 250);
            go.textContent = 'مکث';
        }
    };
    root.querySelector('#reset').onclick = reset;
    root.querySelector('#rest').onclick = event => {
        if (left && left < duration && !confirm('با تغییر حالت، زمان فعلی پاک می‌شود. ادامه می‌دهی؟')) return;
        duration = duration === 300000 ? 1500000 : 300000;
        event.currentTarget.textContent = duration === 300000 ? 'تمرکز ۲۵ دقیقه‌ای' : 'استراحت ۵ دقیقه‌ای';
        reset();
    };
    document.addEventListener('visibilitychange', render);
})();
