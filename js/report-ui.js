(function () {
    'use strict';

    const dialog = document.getElementById('plan-log');
    const form = document.getElementById('plan-log-form');
    if (!dialog || !form) return;

    // Both dashboard and schedule can launch this dialog.
    document.body.append(dialog);
    const onDashboard = () => Boolean(document.querySelector('#view-dashboard.active'));
    const canReport = () => onDashboard() || (document.querySelector('#view-schedule.active') && !Schedule.getState().manager);
    const fields = form.elements;
    const error = form.querySelector('.log-error');
    const save = form.querySelector('.log-save');
    const duration = document.getElementById('log-duration');
    const dateLabel = document.getElementById('log-persian-date');
    const history = dialog.querySelector('.log-history');
    let tasks = [];
    let saving = false;

    function dateKey() {
        return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tehran', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    }

    const options = form.querySelector('.log-options');
    function updateDuration() {
        const raw = fields.hours.value.trim().replace(/[۰-۹]/g,c=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(c))
            .replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/[٫,،]/g,'.');
        const hours = /^(?:\d+\.?\d*|\.\d+)$/.test(raw) ? Number(raw) : 0;
        const minutes = hours <= 24 ? Math.round(hours * 60) : 0;
        duration.textContent = minutes ? Utils.toPersianDigits(minutes) + ' دقیقه' : 'مثلاً ۱٫۵ یعنی یک ساعت و نیم';
        form.querySelectorAll('[data-min]').forEach(button => {
            button.setAttribute('aria-pressed', String(minutes === Number(button.dataset.min)));
        });
        return minutes;
    }

    function updateDateLabel() {
        const day = fields.date.value;
        dateLabel.textContent = day ? StudyFlow.jalali(new Date(day + 'T12:00:00')) : '';
    }

    function updateSource() {
        const fromPlan = fields.mode.value === 'plan';
        form.querySelector('[data-log-source="plan"]').hidden = !fromPlan;
        form.querySelector('[data-log-source="manual"]').hidden = fromPlan;
        fields.task.disabled = !fromPlan;
        fields.task.required = fromPlan;
        fields.manualSubject.disabled = fromPlan;
        fields.manualSubject.required = false;
    }

    function refreshContext() {
        const ownPlan = !Schedule.getState().manager;
        document.querySelectorAll('[data-open-plan-log]').forEach(button => { button.hidden = !ownPlan; });
        if (!ownPlan) close();
    }

    function open(selection) {
        if (dialog.open || saving || !canReport()) return;
        tasks = Schedule.getOwnDays().flatMap(day => day.tasks.map(task => ({ ...task, dayIndex: day.dayIndex, day: day.day })));
        form.reset();
        fields.task.replaceChildren(new Option('یک تسک انتخاب کن', ''));
        const groups = new Map();
        tasks.forEach((task, index) => {
            if (!groups.has(task.dayIndex)) {
                const group = document.createElement('optgroup');
                group.label = task.day;
                groups.set(task.dayIndex, group);
                fields.task.append(group);
            }
            groups.get(task.dayIndex).append(new Option(task.subject, String(index)));
        });
        fields.mode[0].disabled = !tasks.length;
        fields.mode.value = selection && tasks.length ? 'plan' : 'manual';
        if (selection) {
            const index = tasks.findIndex(task => task.dayIndex === selection.dayIndex && task.id === selection.taskId);
            if (index >= 0) fields.task.value = String(index);
        }
        fields.date.max = dateKey();
        fields.date.value = fields.date.max;
        options.open = false;
        const selected = tasks[Number(fields.task.value)];
        options.querySelector('summary').textContent = fields.mode.value === 'plan' && fields.task.value !== ''
            ? selected.subject + ' · تغییر جزئیات' : 'درس، تاریخ و جزئیات بیشتر';
        error.textContent = '';
        history.open = false;
        updateSource();
        updateDateLabel();
        updateDuration();
        Schedule.renderReports();
        dialog.showModal();
        fields.hours.focus();
    }

    function close() {
        if (dialog.open) dialog.close();
    }

    document.addEventListener('click', event => {
        if (event.target.closest('[data-open-plan-log]')) open();
    });
    document.addEventListener('schedule:rendered', refreshContext);
    dialog.querySelector('.log-close').addEventListener('click', close);

    form.addEventListener('invalid', e => { if (options.contains(e.target)) options.open = true; }, true);
    form.addEventListener('input', event => {
        error.textContent = '';
        if (event.target.name === 'mode') updateSource();
        if (['mode','task','manualSubject'].includes(event.target.name)) {
            const title = fields.mode.value === 'plan' ? fields.task.selectedOptions[0]?.text : fields.manualSubject.value.trim();
            options.querySelector('summary').textContent = title ? title + ' · تغییر جزئیات' : 'درس، تاریخ و جزئیات بیشتر';
        }
        if (event.target.name === 'date') updateDateLabel();
        if (event.target.name === 'hours') updateDuration();
    });

    form.querySelector('.log-presets').addEventListener('click', event => {
        const button = event.target.closest('[data-min]');
        if (!button) return;
        const length = Number(button.dataset.min);
        fields.hours.value = String(Number((length / 60).toFixed(4)));
        error.textContent = '';
        updateDuration();
    });

    form.addEventListener('submit', async event => {
        event.preventDefault();
        if (saving || !canReport()) return;
        const task = fields.mode.value === 'plan' && fields.task.value !== '' ? tasks[Number(fields.task.value)] : null;
        const subject = task?.subject || fields.manualSubject.value.trim() || 'مطالعه آزاد';
        const minutes = updateDuration();
        if (!minutes) {
            error.textContent = 'مدت مطالعه باید بین یک دقیقه و ۲۴ ساعت باشد.';
            fields.hours.focus();
            return;
        }
        const owner = Storage.getCurrentUser()?.username;
        const matching=Storage.get('focus_records',[]).filter(r=>(r.date||new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tehran'}).format(new Date(r.endedAt)))===fields.date.value && (task?r.taskId===task.id:r.subject===subject));
        if(matching.length && fields.status.value!=='missed'){
            const duration=Math.round(matching.reduce((n,r)=>n+r.seconds,0)/60);
            if(!confirm('برای این درس در تاریخ انتخابی '+Utils.toPersianDigits(duration)+' دقیقه با تایمر ثبت شده. آیا این مطالعه جداگانه است و به مجموع اضافه شود؟'))return;
        }
        saving = true;
        const finish = RavandPending.begin(save);
        save.disabled = true;
        save.textContent = 'در حال ذخیره…';
        try {
            await StudyFlow.post({
                source: 'plan-report',
                date: fields.date.value,
                minutes,
                status: fields.status.value,
                notes: fields.notes.value,
                ...(task ? { taskId: task.id, dayIndex: task.dayIndex } : { subject })
            });
            if (owner !== Storage.getCurrentUser()?.username) return;
            close();
            if (document.getElementById('view-schedule').classList.contains('active') && !Schedule.getState().manager) {
                await Schedule.init();
            }
            if (onDashboard()) Dashboard.init();
            if (document.getElementById('view-stats').classList.contains('active')) Stats.init();
            Utils.showToast('گزارش مطالعه ثبت شد.', 'success');
        } catch (failure) {
            if (dialog.open && owner === Storage.getCurrentUser()?.username) error.textContent = failure.message || 'ذخیره انجام نشد.';
        } finally {
            finish();
            saving = false;
            save.disabled = false;
            save.textContent = 'ذخیرهٔ گزارش';
        }
    });

    window.PlanLog = { open, close };
})();
