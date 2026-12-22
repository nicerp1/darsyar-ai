const RoomChat = (() => {
    const template = icon => `
        <header class="rc-head">
            <span class="rc-mark">${icon('roomChat')}</span>
            <div><strong>گفت‌وگوی اتاق</strong><small></small></div>
            <button type="button" class="sr-btn sr-icon" data-rc="close" aria-label="بستن گفت‌وگو">${icon('roomClose')}</button>
        </header>
        <div class="rc-feed" role="log" aria-label="پیام‌های اتاق" tabindex="0"></div>
        <button type="button" class="sr-btn rc-new" hidden>پیام تازه ↓</button>
        <div class="rc-status" role="status"></div>
        <div class="rc-context" hidden>
            <span></span><button type="button" class="sr-btn danger" hidden>حذف</button>
            <button type="button" class="sr-btn sr-icon" data-rc="cancel" aria-label="انصراف">${icon('roomClose')}</button>
        </div>
        <form class="rc-form">
            <textarea rows="1" maxlength="600" dir="auto" placeholder="پیامت رو بنویس…" aria-label="متن پیام"></textarea>
            <button class="sr-btn sr-icon primary" aria-label="ارسال پیام" disabled>${icon('roomSend')}</button>
        </form>`;

    function mount({root, request, user, ico, esc, digits, avatar}) {
        const panel = root.querySelector('#sr-chat');
        const find = selector => panel.querySelector(selector);
        const toggle = root.querySelector('[data-sr="chat"]');
        const badge = toggle.querySelector('.sr-count');
        const feed = find('.rc-feed'), jump = find('.rc-new'), form = find('form');
        const input = find('textarea'), send = find('form button'), context = find('.rc-context');
        const remove = find('.danger'), status = find('.rc-status');
        const clock = new Intl.DateTimeFormat('fa-IR', {hour:'2-digit', minute:'2-digit', hour12:false});
        let state, timer;

        const emojis = [['👍','لایک'],['👎','دیسلایک'],['❤️','قلب'],['🙏','سپاس']];
        let hold, start, picked;
        function closePicker() {
            clearTimeout(hold);
            start = null;
            picked?.classList.remove('rc-picking');
            picked = null;
        }
        function openPicker(row) {
            closePicker();
            if (!state?.open || state.saving || !row?.isConnected) return;
            picked = row;
            row.classList.add('rc-picking');
            row.querySelector('.rc-votes').scrollIntoView({block:'nearest'});
        }
        feed.oncontextmenu = e => {
            const row = e.target.closest('.rc-row');
            if (!row) return;
            e.preventDefault();
            openPicker(row);
        };
        feed.onpointerdown = e => {
            const row = e.target.closest('.rc-row');
            if (!row || e.pointerType === 'mouse' || e.target.closest('button')) return;
            start = [e.clientX,e.clientY];
            hold = setTimeout(()=>openPicker(row),450);
        };
        function cancelHold(){clearTimeout(hold); start=null;}
        feed.onpointermove = e => {
            if (start && Math.hypot(e.clientX-start[0],e.clientY-start[1])>10) cancelHold();
        };
        feed.onpointerup = feed.onpointercancel = cancelHold;
        document.addEventListener('pointerdown', e=>{
            cancelHold();
            if (picked && !picked.contains(e.target)) closePicker();
        },true);
        panel.addEventListener('keydown', e=>{
            if (picked && e.key==='Escape') {
                e.stopPropagation();
                picked.querySelector('[data-rc="react"]').focus();
                closePicker();
            }
        });
        function compose() {
            input.style.height = 'auto';
            input.style.height = Math.min(input.scrollHeight, 100) + 'px';
            send.disabled = !input.value.trim() || !!state?.saving;
        }
        function select(message, deleting = false) {
            state.reply = deleting ? null : message;
            state.deleting = deleting ? message : null;
            context.hidden = !message;
            remove.hidden = !deleting;
            find('.rc-context span').textContent = !message ? '' : deleting ? 'این پیام حذف بشه؟' : 'پاسخ به ' + message.name + ' · ' + message.text;
            if (message && !deleting) input.focus({preventScroll:true});
        }
        function bottom() {
            feed.scrollTop = feed.scrollHeight;
            jump.hidden = true;
        }
        const nearEnd = () => feed.scrollHeight - feed.scrollTop - feed.clientHeight < 48;
        function render(messages, force) {
            const previous = state.messages;
            const oldLast = previous?.at(-1)?.id;
            const fresh = messages.length && oldLast !== messages.at(-1).id &&
                !previous?.some(m => m.id === messages.at(-1).id);
            const stick = force || !previous || nearEnd();
            state.messages = messages;
            if (!state.open && previous && fresh) {
                const old = new Set(previous.map(m => m.id));
                state.unread += messages.filter(m => !old.has(m.id) && m.sender !== state.account).length;
                badge.textContent = state.unread ? digits(state.unread) : '';
            }
            const target = state.reply || state.deleting;
            if (target && !messages.some(m => m.id === target.id)) select(null);
            if (!messages.length) {
                if (!feed.querySelector('.rc-empty')) feed.innerHTML = `<div class="rc-empty"><span class="rc-mark">${ico('roomChat')}</span><strong>اولین پیام رو تو بفرست</strong><span>بچه‌ها، امروز چی می‌خونیم؟</span></div>`;
                return;
            }
            const byId = new Map(messages.map(m => [m.id, m]));
            for (const node of [...feed.children]) if (!byId.has(node.dataset.id)) node.remove();
            for (const [i,m] of messages.entries()) {
                const quote = byId.get(m.reply);
                const row = feed.children[i];
                const signature = JSON.stringify([m.reactions,m.mine]);
                if (row?.dataset.id === m.id && row.dataset.quote === (quote?.id || '') && row.dataset.votes === signature) continue;
                const mine = m.sender === state.account;
                const person = state.snapshot.people.find(p => p.id === m.sender);
                const item = document.createElement('article');
                item.dataset.id = m.id;
                item.dataset.votes = signature;
                if (row && row === picked) {
                    picked = item;
                    item.classList.add('rc-picking');
                }
                item.dataset.quote = quote?.id || '';
                item.className = 'rc-row' + (mine ? ' rc-mine' : '');
                item.innerHTML = `${mine ? '' : avatar(person || {name:m.name,phase:'idle'})}
                    <div class="rc-bubble">
                        ${mine ? '' : '<strong dir="auto">' + esc(m.name) + '</strong>'}
                        ${quote ? '<blockquote dir="auto">' + esc(quote.name + ' · ' + quote.text) + '</blockquote>' : ''}
                        <p dir="auto">${esc(m.text)}</p>
                        <div class="rc-votes" role="group" aria-label="واکنش‌ها">
                            ${emojis.map(([emoji,label])=>{
                                const n=m.reactions?.[emoji] || 0;
                                return `<button type="button" data-emoji="${emoji}" aria-pressed="${emoji===m.mine}" aria-label="${label}، ${digits(n)}" class="${n?'rc-voted':''}">${emoji}${n?' '+digits(n):''}</button>`;
                            }).join('')}
                        </div>
                        <footer><time title="${new Date(m.at).toLocaleDateString('fa-IR')}">${clock.format(m.at)}</time>
                        <button type="button" data-rc="react" aria-label="افزودن واکنش">☺</button>
                        <button type="button" data-rc="reply">پاسخ</button>
                        ${mine || state.snapshot.host ? '<button type="button" data-rc="delete">حذف</button>' : ''}</footer>
                    </div>`;
                if (row?.dataset.id === m.id) row.replaceWith(item);
                else feed.insertBefore(item, row || null);
            }
            if (stick) bottom();
            else if (fresh) jump.hidden = false;
        }
        function schedule() {
            clearTimeout(timer);
            if (state && !document.hidden) timer = setTimeout(() => update(), state.open ? 3500 : 18000);
        }
        async function update(action = 'chat', data = {}) {
            const current = state;
            if (!current || current.account !== user() || current.saving || document.hidden && action === 'chat') return;
            const version = ++current.version;
            const writing = action !== 'chat';
            clearTimeout(timer);
            current.saving = writing;
            if (writing) {
                input.readOnly = remove.disabled = true;
                form.classList.add('rc-busy');
                compose();
            }
            try {
                const result = await request(action, {id:current.id, ...data});
                if (current !== state || current.version !== version || user() !== current.account) return;
                if (writing) {
                    if (action === 'chatSend') {
                        input.value = '';
                        current.pending = null;
                    }
                    if (action !== 'chatReact') select(null);
                    current.error = '';
                }
                status.textContent = current.error || '';
                render(result.messages, action === 'chatSend');
            } catch (e) {
                if (current !== state || current.version !== version) return;
                if ([401,403,404].includes(e.status)) {
                    feed.replaceChildren();
                    current.messages = null;
                    select(null);
                    badge.textContent = '';
                    current.unread = 0;
                    jump.hidden = true;
                }
                if (writing) current.error = e.status ? e.message : 'ارتباط قطع شد. دوباره تلاش کن.';
                status.textContent = current.error || 'در حال اتصال دوباره…';
            } finally {
                if (current === state && version === current.version) {
                    current.saving = false;
                    if (writing) {
                        input.readOnly = remove.disabled = false;
                        form.classList.remove('rc-busy');
                        compose();
                        if (action === 'chatSend' && !input.value) bottom();
                    }
                    schedule();
                }
            }
        }
        function sync(snapshot, open) {
            const id = snapshot?.room.id, account = user();
            if (!id && !state) return;
            const changed = id !== state?.id || account !== state?.account;
            if (changed || !open) closePicker();
            if (changed) {
                clearTimeout(timer);
                feed.replaceChildren();
                input.value = badge.textContent = status.textContent = '';
                context.hidden = jump.hidden = true;
                input.readOnly = remove.disabled = false;
                form.classList.remove('rc-busy');
                state = id ? {id, account, version:0, unread:0} : null;
                compose();
                if (!state) return;
            }
            state.snapshot = snapshot;
            find('.rc-head small').textContent = digits(snapshot.people.length) + ' نفر در اتاق · ۸۰ پیام آخر';
            if (!changed && state.open === open) return;
            state.open = open;
            if (open) {
                state.unread = 0;
                badge.textContent = '';
                if (!state.messages) status.textContent = 'در حال دریافت پیام‌ها…';
                compose();
                bottom();
            }
            if (open || changed) void update();
            else schedule();
        }
        input.oninput = () => {
            if (!state) return;
            state.pending = null;
            state.error = status.textContent = '';
            const pinned = nearEnd();
            compose();
            if (pinned) bottom();
        };
        function fitKeyboard() {
            if (!state?.open || document.activeElement !== input || !window.visualViewport) return;
            panel.style.setProperty('--rc-height', Math.floor(window.visualViewport.height - 24) + 'px');
            input.scrollIntoView({block:'nearest'});
        }
        input.onfocus = fitKeyboard;
        input.onblur = () => panel.style.removeProperty('--rc-height');
        window.visualViewport?.addEventListener('resize', fitKeyboard);
        input.onkeydown = event => {
            if (event.key === 'Enter' && !event.shiftKey && !event.isComposing && !matchMedia('(pointer: coarse)').matches) {
                event.preventDefault();
                form.requestSubmit();
            }
        };
        form.onsubmit = event => {
            event.preventDefault();
            if (!state || send.disabled) return;
            const text = input.value.trim(), reply = state.reply?.id;
            if (!state.pending || state.pending.reply !== reply || state.pending.text !== text)
                state.pending = {messageId:crypto.randomUUID(), text, reply};
            void update('chatSend', state.pending);
        };
        panel.onclick = event => {
            const action = event.target.closest('[data-rc]')?.dataset.rc;
            if (action === 'close') { toggle.click(); toggle.focus({preventScroll:true}); return; }
            if (!state || state.saving) return;
            const row = event.target.closest('.rc-row');
            const emoji = event.target.closest('[data-emoji]')?.dataset.emoji;
            if (emoji && row) {
                const message = state.messages.find(m=>m.id===row.dataset.id);
                closePicker();
                if (message) void update('chatReact',{messageId:message.id,emoji:message.mine===emoji?'':emoji});
                return;
            }
            if (action === 'react') {
                if (picked === row) closePicker();
                else { openPicker(row); row.querySelector('[data-emoji]').focus({preventScroll:true}); }
                return;
            }
            if (!action) return;
            closePicker();
            const id = event.target.closest('article')?.dataset.id;
            select(state.messages?.find(m => m.id === id), action === 'delete');
        };
        remove.onclick = () => { if (state?.deleting) void update('chatDelete', {messageId:state.deleting.id}); };
        jump.onclick = bottom;
        feed.onscroll = () => { if (nearEnd()) jump.hidden = true; };
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) clearTimeout(timer);
            else if (state) void update();
        });
        return {sync};
    }
    return {mount, template};
})();
