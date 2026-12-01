'use strict';

var ObliterateCurves = (() => {
	const ext = globalThis.browser ?? globalThis.chrome;

	const ATTR = 'data-obliterate-curves';

	const DEFAULTS = {
		enabled: true,
		mode: 'everywhere',
		excluded: [],
		included: [],
	};

	const loadSettings = () => ext.storage.sync.get(DEFAULTS);
	const saveSettings = (patch) => (patch ? ext.storage.sync.set(patch) : Promise.resolve());

	const listKey = (s) => (s.mode === 'listed' ? 'included' : 'excluded');

	function siteKey(hostname) {
		let host = String(hostname || '').toLowerCase().replace(/\.$/, '');
		if (host.startsWith('www.') && host.includes('.', 4)) host = host.slice(4);
		return host;
	}

	const covers = (rule, host) => host === rule || host.endsWith('.' + rule);

	function matchingRule(s, hostname) {
		const host = siteKey(hostname);
		return host ? s[listKey(s)].find((rule) => covers(rule, host)) : undefined;
	}

	function siteOn(s, hostname) {
		const listed = matchingRule(s, hostname) !== undefined;
		return s.mode === 'listed' ? listed : !listed;
	}

	const isActive = (s, hostname) => s.enabled && siteOn(s, hostname);

	function setSite(s, hostname, on) {
		const host = siteKey(hostname);
		if (!host || siteOn(s, host) === on) return null;
		const key = listKey(s);
		const add = s.mode === 'listed' ? on : !on;
		const list = add ? [...s[key], host] : s[key].filter((rule) => !covers(rule, host));
		return { [key]: list.sort() };
	}

	// Match pattern for a rule. "*://*.example.com/*" also matches example.com itself.
	function patternFor(rule) {
		const ip = rule.startsWith('[') || /^\d{1,3}(\.\d{1,3}){3}$/.test(rule);
		return ip ? `*://${rule}/*` : `*://*.${rule}/*`;
	}

	// Turns what someone typed ("https://www.example.com/page", "*.example.com") into a rule, or null.
	function parseSite(input) {
		let text = String(input).trim().toLowerCase();
		if (!/^[a-z][a-z0-9+.-]*:\/\//.test(text)) text = 'http://' + text;
		text = text.replace('://*.', '://');
		try {
			const { protocol, hostname } = new URL(text);
			if (protocol !== 'http:' && protocol !== 'https:') return null;
			const host = siteKey(hostname);
			return /^[a-z0-9_.-]+$|^\[[0-9a-f:.]+\]$/.test(host) ? host : null;
		} catch {
			return null;
		}
	}

	const UNSCRIPTABLE = new Set(['chromewebstore.google.com', 'addons.mozilla.org', 'microsoftedge.microsoft.com']);

	function toggleableHost(url) {
		try {
			const { protocol, hostname } = new URL(url);
			const web = protocol === 'http:' || protocol === 'https:';
			if (web && hostname && !UNSCRIPTABLE.has(hostname)) return hostname;
		} catch {}
		return '';
	}

	return {
		ext, ATTR, DEFAULTS, loadSettings, saveSettings, listKey, siteKey, matchingRule,
		siteOn, isActive, setSite, patternFor, parseSite, toggleableHost,
	};
})();
