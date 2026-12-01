'use strict';

(() => {
	const { ext, ATTR, loadSettings, isActive } = ObliterateCurves;

	async function tabHostname() {
		if (window === window.top) return location.hostname;
		try {
			return window.top.location.hostname;
		} catch {}
		try {
			const origins = location.ancestorOrigins;
			if (origins?.length) return new URL(origins[origins.length - 1]).hostname;
		} catch {}
		try {
			const host = await ext.runtime.sendMessage({ type: 'top-hostname' });
			if (typeof host === 'string') return host;
		} catch {}
		return location.hostname;
	}

	const hostname = tabHostname();
	let off = null;

	function apply() {
		const root = document.documentElement;
		if (!root || off === null) return;
		if (off) {
			if (root.getAttribute(ATTR) !== 'off') root.setAttribute(ATTR, 'off');
		} else if (root.hasAttribute(ATTR)) {
			root.removeAttribute(ATTR);
		}
	}

	async function update() {
		const [settings, host] = await Promise.all([loadSettings(), hostname]);
		off = !isActive(settings, host);
		apply();
	}

	update()
		.then(() => {
			const root = document.documentElement;
			if (root) new MutationObserver(apply).observe(root, { attributes: true, attributeFilter: [ATTR] });
		})
		.catch(() => {});

	ext.storage.onChanged.addListener((changes, area) => {
		if (area === 'sync') update().catch(() => {});
	});
})();
