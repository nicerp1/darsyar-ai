// A pending state belongs to the operation, even when its DOM is redrawn.
window.RavandPending = (() => {
    const owners = new WeakMap();
    function begin(node) {
        if (!node) return () => {};
        const token = {};
        owners.set(node, token);
        node.setAttribute('aria-busy','true');
        const timer = setTimeout(() => {
            if (owners.get(node) === token) node.classList.add('rv-waiting');
        }, 155);
        return () => {
            clearTimeout(timer);
            if (owners.get(node) !== token) return;
            owners.delete(node);
            node.classList.remove('rv-waiting');
            node.removeAttribute('aria-busy');
        };
    }
    async function run(button, action, locks = []) {
        if (!button) return action();
        if (button.disabled || owners.has(button)) return;
        const buttons = [button,...locks].filter(b => b && !b.disabled);
        const finish = begin(button);
        buttons.forEach(b => b.disabled = true);
        try { return await action(); }
        finally {
            finish();
            buttons.forEach(b => b.disabled = false);
        }
    }
    return {begin,run};
})();
