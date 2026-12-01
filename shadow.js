(() => {
	const desc = Object.getOwnPropertyDescriptor(ShadowRoot.prototype, 'adoptedStyleSheets');
	if (!desc) return;
	const { get, set } = desc;
	const nativeAttachShadow = Element.prototype.attachShadow;
	const Sheet = CSSStyleSheet;
	const replaceSync = CSSStyleSheet.prototype.replaceSync;

	const ATTR = 'data-obliterate-curves';
	const RULES = '@layer obliterate-curves { :host, *, ::before, ::after { border-radius: 0 !important; } }';

	let sheet;
	let applied;

	function sync() {
		if (!sheet) return;
		const text = document.documentElement?.getAttribute(ATTR) === 'off' ? '' : RULES;
		if (text !== applied) {
			replaceSync.call(sheet, text);
			applied = text;
		}
	}

	const getSheet = () => {
		if (!sheet) {
			sheet = new Sheet();
			sync();
		}
		return sheet;
	};

	if (document.documentElement) {
		new MutationObserver(sync).observe(document.documentElement, { attributes: true, attributeFilter: [ATTR] });
	}

	function adopt(root, value) {
		let sheets;
		try {
			sheets = Array.from(value);
		} catch {
			return set.call(root, value);
		}
		if (!sheets.includes(getSheet())) {
			try {
				return set.call(root, [...sheets, sheet]);
			} catch {
			}
		}
		return set.call(root, sheets);
	}

	Object.defineProperty(ShadowRoot.prototype, 'adoptedStyleSheets', {
		...desc,
		set(value) {
			adopt(this, value);
		},
	});

	Element.prototype.attachShadow = function attachShadow(init) {
		const root = nativeAttachShadow.call(this, init);
		try {
			adopt(root, get.call(root));
		} catch {}
		return root;
	};
})();
