'use strict';

if (typeof ObliterateCurves === 'undefined') importScripts('common.js');

const {
	ext, loadSettings, saveSettings, isActive, setSite, siteKey, matchingRule, patternFor, toggleableHost,
} = ObliterateCurves;

let settings;
const getSettings = () => (settings ??= loadSettings());

const GATE_ID = 'obliterate-curves-off';

function gateTarget(s) {
	if (!s.enabled) return { matches: ['<all_urls>'] };
	if (s.mode === 'listed') return { matches: ['<all_urls>'], excludeMatches: s.included.map(patternFor) };
	return s.excluded.length ? { matches: s.excluded.map(patternFor) } : null;
}

async function registerGate(s) {
	const registered = await ext.scripting.getRegisteredContentScripts({ ids: [GATE_ID] });
	if (registered.length) await ext.scripting.unregisterContentScripts({ ids: [GATE_ID] });
	const target = gateTarget(s);
	if (!target) return;
	await ext.scripting.registerContentScripts([{
		id: GATE_ID,
		js: ['gate.js'],
		runAt: 'document_start',
		persistAcrossSessions: true,
		...target,
	}]);
}

let gateQueue = Promise.resolve();
function syncGate() {
	gateQueue = gateQueue
		.then(async () => registerGate(await getSettings()))
		.catch((err) => console.error('Obliterate Curves: could not update site rules', err));
}

const ICON_ON = { 16: 'icons/logo_16.png', 32: 'icons/logo_32.png' };
const ICON_OFF = { 16: 'icons/off_16.png', 32: 'icons/off_32.png' };

async function updateIcon(tab, s) {
	const host = toggleableHost(tab.url);
	let icon = ICON_ON;
	let title = 'Obliterate Curves';
	if (!s.enabled) {
		icon = ICON_OFF;
		title += ': paused on all sites';
	} else if (host) {
		const site = matchingRule(s, host) ?? siteKey(host);
		const on = isActive(s, host);
		if (!on) icon = ICON_OFF;
		title += on ? `: on for ${site}` : `: off for ${site}`;
	}
	try {
		await ext.action.setIcon({ tabId: tab.id, path: icon });
		await ext.action.setTitle({ tabId: tab.id, title });
	} catch {}
}

async function syncIcons() {
	const s = await getSettings();
	for (const tab of await ext.tabs.query({})) updateIcon(tab, s);
}

function syncAll() {
	syncGate();
	syncIcons();
}

ext.runtime.onInstalled.addListener(syncAll);
ext.runtime.onStartup.addListener(syncAll);

ext.storage.onChanged.addListener((changes, area) => {
	if (area !== 'sync') return;
	settings = undefined;
	syncAll();
});

ext.tabs.onUpdated.addListener(async (tabId, change, tab) => {
	if (change.url || change.status === 'loading') updateIcon(tab, await getSettings());
});

ext.runtime.onMessage.addListener((message, sender, sendResponse) => {
	if (message?.type !== 'top-hostname') return;
	try {
		sendResponse(new URL(sender.tab.url).hostname);
	} catch {
		sendResponse(null);
	}
});

ext.commands.onCommand.addListener(async (command, tab) => {
	if (command !== 'toggle-site') return;
	tab ??= (await ext.tabs.query({ active: true, currentWindow: true }))[0];
	const host = toggleableHost(tab?.url);
	if (!host) return;
	const s = await loadSettings();
	if (isActive(s, host)) await saveSettings(setSite(s, host, false));
	else await saveSettings({ enabled: true, ...setSite(s, host, true) });
});
