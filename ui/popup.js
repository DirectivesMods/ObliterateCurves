'use strict';

const {
	ext, loadSettings, saveSettings, isActive, siteOn, setSite, siteKey, matchingRule, toggleableHost,
} = ObliterateCurves;

const $ = (id) => document.getElementById(id);
let host = '';

async function render() {
	const s = await loadSettings();
	$('enabled').checked = s.enabled;
	document.body.classList.toggle('paused', !s.enabled);
	if (!host) return;

	const on = siteOn(s, host);
	const site = matchingRule(s, host) ?? siteKey(host);
	$('site-name').textContent = site;
	$('site-name').title = site;
	$('site-toggle').checked = on;
	$('site-toggle').setAttribute('aria-label', `Obliterate curves on ${site}`);
	$('site-icon').src = isActive(s, host) ? '../icons/ignoreSiteIconsOK.png' : '../icons/ignoreSiteIconsIgnore.png';
	$('site-status').textContent = !s.enabled
		? 'Paused on every site'
		: on ? 'Corners obliterated' : 'Curves left alone';
}

$('enabled').addEventListener('change', (event) => {
	saveSettings({ enabled: event.target.checked });
});

$('site-toggle').addEventListener('change', async (event) => {
	const on = event.target.checked;
	const patch = setSite(await loadSettings(), host, on);
	saveSettings(on ? { ...patch, enabled: true } : patch);
});

$('open-options').addEventListener('click', () => {
	ext.runtime.openOptionsPage();
	window.close();
});

ext.storage.onChanged.addListener((changes, area) => {
	if (area === 'sync') render();
});

(async () => {
	const [tab] = await ext.tabs.query({ active: true, currentWindow: true });
	host = toggleableHost(tab?.url);
	$('site').hidden = !host;
	$('unsupported').hidden = Boolean(host);
	await render();

	const command = (await ext.commands.getAll()).find((c) => c.name === 'toggle-site');
	if (host && command?.shortcut) $('shortcut').textContent = `${command.shortcut} toggles this site`;
})();
