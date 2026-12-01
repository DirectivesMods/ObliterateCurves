'use strict';

const { ext, loadSettings, saveSettings, listKey, parseSite } = ObliterateCurves;

const $ = (id) => document.getElementById(id);

const LIST_TEXT = {
	excluded: {
		title: 'Sites where curves are left alone',
		help: 'Corners are squared everywhere except these sites and their subdomains.',
		empty: 'No sites yet. Turn one off from the toolbar button, or add it here.',
	},
	included: {
		title: 'Sites where curves are obliterated',
		help: 'Corners are only squared on these sites and their subdomains.',
		empty: 'No sites yet. Turn one on from the toolbar button, or add it here.',
	},
};

let settings;

function siteRow(site, key) {
	const item = document.createElement('li');
	const name = document.createElement('span');
	name.textContent = site;
	const remove = document.createElement('button');
	remove.type = 'button';
	remove.className = 'remove';
	remove.textContent = 'Remove';
	remove.setAttribute('aria-label', `Remove ${site}`);
	remove.addEventListener('click', () => {
		saveSettings({ [key]: settings[key].filter((rule) => rule !== site) });
	});
	item.append(name, remove);
	return item;
}

async function render() {
	settings = await loadSettings();
	const key = listKey(settings);
	const text = LIST_TEXT[key];
	const sites = settings[key];

	$('enabled').checked = settings.enabled;
	for (const radio of document.querySelectorAll('input[name="mode"]')) {
		radio.checked = radio.value === (key === 'included' ? 'listed' : 'everywhere');
	}
	$('list-title').textContent = text.title;
	$('list-help').textContent = text.help;
	$('sites').replaceChildren(...sites.map((site) => siteRow(site, key)));
	$('empty').textContent = text.empty;
	$('empty').hidden = sites.length > 0;
}

async function renderShortcut() {
	const command = (await ext.commands.getAll()).find((c) => c.name === 'toggle-site');
	$('shortcut').textContent = command?.shortcut || 'Not set';
}

$('enabled').addEventListener('change', (event) => {
	saveSettings({ enabled: event.target.checked });
});

for (const radio of document.querySelectorAll('input[name="mode"]')) {
	radio.addEventListener('change', () => saveSettings({ mode: radio.value }));
}

$('add-form').addEventListener('submit', async (event) => {
	event.preventDefault();
	const input = $('add-input');
	const error = $('add-error');
	const site = parseSite(input.value);
	if (!site) {
		error.textContent = input.value.trim()
			? "That doesn't look like a website. Try something like example.com."
			: 'Type a website, like example.com.';
		error.hidden = false;
		return;
	}
	error.hidden = true;
	input.value = '';
	const s = await loadSettings();
	const key = listKey(s);
	if (!s[key].includes(site)) await saveSettings({ [key]: [...s[key], site].sort() });
});

$('add-input').addEventListener('input', () => {
	$('add-error').hidden = true;
});

$('change-shortcut').addEventListener('click', () => {
	if (ext.commands.openShortcutSettings) ext.commands.openShortcutSettings();
	else ext.tabs.create({ url: 'chrome://extensions/shortcuts' });
});

ext.storage.onChanged.addListener((changes, area) => {
	if (area === 'sync') render();
});

window.addEventListener('focus', renderShortcut);

render();
renderShortcut();
