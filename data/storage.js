/** StudyMate server-backed store. Nothing is persisted in browser storage. */
const Storage = (function () {
    const cache = Object.create(null);
    let currentUser = null;
    let saveChain = Promise.resolve();

    async function request(url, options = {}) {
        const response = await fetch(url, {
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
            ...options
        });
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(payload.error || 'خطا در ارتباط با سرور');
        return payload;
    }

    async function init() {
        const payload = await request('/api/bootstrap');
        currentUser = payload.user || null;
        Object.assign(cache, payload.data || {});
        if (payload.users) cache.users = payload.users;
    }

    function get(key, defaultValue = null) {
        return Object.prototype.hasOwnProperty.call(cache, key) ? cache[key] : defaultValue;
    }

    function persist(key, value, remove = false) {
        if (!currentUser) return;
        const expectedUser=currentUser.username,body=JSON.stringify({key,value,expectedUser});
        saveChain = saveChain.then(() => currentUser?.username===expectedUser ? request('/api/data', {
            method: remove ? 'DELETE' : 'POST', body
        }) : undefined).catch(error => {
            console.error('Database sync failed:', error);
            if (typeof Utils !== 'undefined') Utils.showToast('ذخیره در دیتابیس انجام نشد.', 'error');
        });
    }

    function set(key, value) { cache[key] = value; persist(key, value); return true; }
    function saveConfirmed(key,value) {
        if(!currentUser)return Promise.reject(new Error('ابتدا وارد حساب شوید.'));
        const expectedUser=currentUser.username,body=JSON.stringify({key,value,expectedUser});
        const job=saveChain.then(async()=>{
            if(currentUser?.username!==expectedUser)throw new Error('حساب کاربری تغییر کرده است.');
            await request('/api/data',{method:'POST',body});
            if(currentUser?.username!==expectedUser)throw new Error('حساب کاربری تغییر کرده است.');
            cache[key]=JSON.parse(body).value;
        });
        saveChain=job.catch(()=>{});return job;
    }
    function remove(key) { delete cache[key]; persist(key, null, true); return true; }
    function getCurrentUser() { return currentUser; }
    function applyServerData(data) { Object.assign(cache,data); }
    function flush() { return saveChain; }
    function setCurrentUser(user) { currentUser = user || null; }

    async function login(username, password) {
        const payload = await request('/api/auth', { method: 'POST', body: JSON.stringify({ action: 'login', username, password }) });
        currentUser = payload.user;
        Object.keys(cache).forEach(key => delete cache[key]);
        Object.assign(cache, payload.data || {});
        if (payload.users) cache.users = payload.users;
        return currentUser;
    }

    async function register(user) {
        const payload = await request('/api/auth', { method: 'POST', body: JSON.stringify({ action: 'register', ...user }) });
        currentUser = payload.user;
        Object.keys(cache).forEach(key => delete cache[key]);
        return currentUser;
    }

    async function logout() {
        await request('/api/auth', { method: 'DELETE' });
        currentUser = null;
        Object.keys(cache).forEach(key => delete cache[key]);
    }

    async function deleteAccount(confirmation, password) {
        await request('/api/users', { method: 'DELETE', body: JSON.stringify({ confirmation, password }) });
        currentUser = null;
        Object.keys(cache).forEach(key => delete cache[key]);
    }

    function getUsers() { return get('users', currentUser ? [currentUser] : []); }
    function saveUsers(users) {
        cache.users = users;
        if (currentUser?.accountType === 'admin') saveChain = saveChain.then(() => request('/api/users', { method: 'POST', body: JSON.stringify({ users }) })).catch(console.error);
        return true;
    }

    function updateUser(userData) {
        currentUser = { ...currentUser, ...userData };
        const users = getUsers();
        const index = users.findIndex(user => user.username === currentUser.username);
        if (index >= 0) users[index] = currentUser;
        cache.users = users;
        saveChain = saveChain.then(() => request('/api/users', { method: 'PUT', body: JSON.stringify({ user: currentUser }) })).catch(console.error);
        return true;
    }

    async function changePassword(currentPassword, newPassword) {
        if (!currentUser) throw new Error('ابتدا وارد حساب شوید.');
        await request('/api/users', { method: 'PUT', body: JSON.stringify({ user: { username: currentUser.username, currentPassword, newPassword } }) });
    }

    async function saveProfile(user, preferences) {
        if (!currentUser || user.username !== currentUser.username) throw new Error('ابتدا وارد حساب شوید.');
        const username = currentUser.username;
        await request('/api/users', { method: 'PUT', body: JSON.stringify({ user }) });
        if (currentUser?.username !== username) return;
        currentUser = { ...currentUser, name: user.name, grade: user.grade, avatar: user.avatar };
        if (Array.isArray(cache.users)) cache.users = cache.users.map(item => item.username === username ? { ...item, ...currentUser } : item);
        if (preferences) {
            const settings = { ...getSettings(), ...preferences };
            await request('/api/data', { method: 'POST', body: JSON.stringify({ key: 'settings', value: settings }) });
            if (currentUser?.username === username) cache.settings = settings;
        }
    }

    function addXP(amount) {
        if (!currentUser) return;
        const xp = (currentUser.xp || 0) + amount;
        const level = xp >= 2500 ? 5 : xp >= 1200 ? 4 : xp >= 600 ? 3 : xp >= 200 ? 2 : 1;
        updateUser({ ...currentUser, xp, level });
        const expectedUser = currentUser.username;
        saveChain = saveChain.then(async () => {
            if (currentUser?.username !== expectedUser) return;
            const result = await request('/api/social', { method: 'POST', body: JSON.stringify({ action: 'activity', points: amount }) });
            if (currentUser?.username === expectedUser) document.dispatchEvent(new CustomEvent('league:activity', { detail: result }));
        }).catch(error => { console.error('League points sync failed:', error); });
        return { xp, level, gained: amount };
    }

    function getSettings() {
        return get('settings', { theme: 'dark', aiModel: 'gapgpt-qwen-3.5', soundEnabled: true, dailyGoalHours: 4, pomodoroWork: 40, pomodoroShortBreak: 10, pomodoroLongBreak: 15 });
    }
    function isManager() { return ['admin', 'advisor'].includes(currentUser?.accountType); }
    function saveSettings(settings) { return set('settings', settings); }

    return { init, get, set, saveConfirmed, remove, getCurrentUser, setCurrentUser, login, register, logout, deleteAccount, getUsers, saveUsers, updateUser, saveProfile, changePassword, addXP, getSettings, saveSettings, isManager, applyServerData, flush };
})();

window.Storage = Storage;
