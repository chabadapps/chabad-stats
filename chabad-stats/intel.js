/* Chabad Stats 4.0 — the newer screens. Loaded after app.js, which hands over its helpers in window.CBVX and waits with the first
   drawing until this file has run. Where a number needs measuring that older visits do not have, the screen says so and never shows a 0.
   Everything that can be counted from the visits themselves is counted here, so the switch, the filters and the dates are the same as on the other screens. */
(function () {
	'use strict';
	var X = window.CBVX; if (!X || !X.VIEWS) return;
	var V = X.VIEWS, esc = X.esc, nf = X.nf, pct = X.pct, $ = X.$, $$ = X.$$, ic = X.ic, api = X.api, sdur = X.sdur, C = X.C, toast = X.toast;
	function st() { return X.st(); }
	function qs(o) { return Object.keys(o).filter(function (k) { return o[k] !== '' && o[k] != null; }).map(function (k) { return k + '=' + encodeURIComponent(o[k]); }).join('&'); }
	/* the question every report asks the server: the same sites, dates, filters and switch as the screen */
	function ask(route, more) { var d = X.rangeDays(), s = st(); return api(route + '?' + qs(Object.assign({ sites: s.site, site: s.site, from: d[0], to: d[1], f: s.f.length ? JSON.stringify(s.f) : '', scope: s.sc }, more || {}))); }
	/* three filters are only known in the browser; a report from the server says so instead of quietly leaving them out */
	function skipped() { var L = st().f.filter(function (f) { return { sg: 1, jn: 1, how: 1 }[f.k]; }); return L.length ? '<p class="cbv-cnote">This report cannot use: ' + esc(L.map(X.fText).join(', ')) + '. The other filters are used.</p>' : ''; }
	function foot(j) { var t = [since(j), j.period && j.period.capped ? 'Only the last 92 days of this range. ' : '', j.note || '', j.about || ''].join(' ').trim(); return t ? '<p class="mut">' + esc(t) + '</p>' : ''; }
	function moments(L, label) { var a = (L || []).filter(function (x) { return x.rec; }).slice(0, 3); return a.map(function (x, i) { return '<button class="cbv-at" data-replay="' + esc(x.visit) + '" data-at="' + x.t + '" title="Play the recording at ' + esc(X.fdm(x.t)) + '">▶' + (i ? '' : ' ' + (label || 'Watch')) + '</button>'; }).join(' ') || '<span class="mut">no recording</span>'; }
	function sp(k) { var i = k.indexOf('|'); return X.pageFmt('https://' + X.host(k.slice(0, i)) + k.slice(i + 1)); }
	function sq(k) { var i = k.indexOf('|'); return 'https://' + X.host(k.slice(0, i)) + k.slice(i + 1); }
	function none(what) { return '<div class="cbv-empty"><b>Not measured yet.</b><br>' + esc(what || 'This starts with version 4.0 and fills as people visit.') + '</div>'; }
	function since(j) { return j && j.measured_since ? 'Measured since ' + X.dayLabel(X.ymd(+j.measured_since)) + '. ' : ''; }
	function page(title, sub, tools, help, body) { return X.head(title, sub, tools, help) + '<div class="cbv-body-in">' + body + '</div>'; }
	function panel(html) { return '<div class="cbv-panel pad">' + html + '</div>'; }
	function playAt(v, t, label) { return v.rp ? '<button class="cbv-at" data-replay="' + esc(v.id) + '" data-at="' + t + '" title="Play the recording from here" aria-label="Play the recording from here">▶' + (label ? ' ' + label : '') + '</button>' : ''; }

	/* ================= one visit: tabs and steps ================= */
	var TABV = {}; // which display was chosen, per visit
	function pnice(p) { return p === '/' ? 'Home page' : p; }
	var NAVN = { load: '', reload: 'loaded again', back: 'with the Back button', spa: '' };
	/* 'to' of the time axis: the last moment anything was active or visible */
	function tabData(v) {
		var P = (v.m && v.m.pages) || [], T = {}, a = Infinity, b = 0;
		P.forEach(function (p) {
			var s = p[11] || {}, t = T[p[3]] = T[p[3]] || { no: p[3], p: [], from: Infinity, last: 0, seen: 0, en: 0, op: 0, A: [], V: [] };
			t.p.push(p); t.from = Math.min(t.from, p[1]); t.en += p[5]; if (p[10] && !t.op) t.op = p[10];
			(s.a || []).forEach(function (x) { t.A.push([p[1] + x[0], p[1] + x[1]]); t.last = Math.max(t.last, p[1] + x[1]); });
			(s.v || []).forEach(function (x) { t.V.push([p[1] + x[0], p[1] + x[1]]); t.seen = Math.max(t.seen, p[1] + x[1]); });
			a = Math.min(a, p[1]); b = Math.max(b, p[1] + Math.min(p[7] || 0, 1800000), t.last, t.seen);
		});
		var L = Object.keys(T).map(function (k) { return T[k]; }).sort(function (x, y) { return x.no - y.no; });
		var end = 0; L.forEach(function (t) { end = Math.max(end, t.last, t.seen); }); if (end) b = end;
		return { P: P, T: L, a: a, b: Math.max(b, a + 1000) };
	}
	X.tabs = function (v) {
		if (!v.m || !v.m.pages || !v.m.pages.length) return '<div class="cbv-part">' + (v.m ? '' : '<p class="mut">Active time and browser tabs were not measured for this visit' + (v.t0 < Date.now() - 86400000 ? ' (they are recorded from version 4.0 on)' : '') + '. These are its pages:</p>') + X.steps(v, 1) + '</div>';
		var D = tabData(v), how = TABV[v.id] || 'all';
		var pl = function (p) { return '<li><span class="tm">' + esc(X.ftm(p[1])) + '</span>' + (D.T.length > 1 && how === 'all' ? '<span class="tabn">Tab ' + p[3] + '</span>' : '') + X.link('https://' + X.host(v.s) + p[2], pnice(p[2])) + playAt(v, p[1]) + '<span class="dur">' + sdur(p[5]) + ' active' + (p[6] > p[5] + 1500 ? ' · ' + sdur(p[6]) + ' on screen' : '') + ' · ' + p[8] + '% down' + (NAVN[p[4]] ? ' · ' + NAVN[p[4]] : '') + '</span></li>'; };
		var h = '<div class="cbv-part"><div class="cbv-parth"><b>' + nf(D.P.length) + ' page view' + (D.P.length === 1 ? '' : 's') + ' · ' + D.T.length + ' tab' + (D.T.length === 1 ? '' : 's') + ' · ' + sdur(v.m.en) + ' active engagement</b>' + (D.T.length > 1 ? X.segBtns('tabv', how, [['all', 'In order'], ['each', 'Tab by tab'], ['side', 'Side by side']]) : '') + '</div>';
		if (how === 'side' && D.T.length > 1) h += X.parallel(D, v);
		else if (how === 'each' && D.T.length > 1) h += D.T.map(function (t) { return '<div class="cbv-tabx"><h4>Tab ' + t.no + '</h4><p class="mut">Opened ' + esc(X.ftm(t.from)) + (t.op ? ' from tab ' + t.op : '') + ' · last active ' + (t.last ? esc(X.ftm(t.last)) : 'never') + ' · last on screen ' + (t.seen ? esc(X.ftm(t.seen)) : 'never') + ' · ' + sdur(t.en) + ' active</p><ol class="cbv-steps">' + t.p.map(pl).join('') + '</ol></div>'; }).join('');
		else h += '<ol class="cbv-steps">' + D.P.map(pl).join('') + '</ol>';
		if (v.m.at) h += '<p class="mut">Longest on screen while active: “' + esc(v.m.at[1] || v.m.at[0]) + '” on ' + esc(pnice(v.m.at[2])) + ', ' + sdur(v.m.at[3]) + '. On screen is not the same as read.</p>';
		return h + (D.T.length > 1 ? '<p class="mut">Time in two tabs at once is counted once.</p>' : '') + '</div>';
	};
	/* each tab on its own line, the same clock for all: dark = active, light = on screen, empty = open behind something else */
	X.parallel = function (D) {
		var w = D.b - D.a, at = function (t) { return Math.max(0, Math.min(100, (t - D.a) / w * 100)); };
		var bar = function (x, c, n) { var l = at(x[0]), r = at(x[1]); return '<i class="' + c + '" style="left:' + l.toFixed(2) + '%;width:' + Math.max(.4, r - l).toFixed(2) + '%" title="' + n + ' ' + esc(X.ftm(x[0])) + ' – ' + esc(X.ftm(x[1])) + '"></i>'; };
		return '<div class="cbv-par" role="group" aria-label="Tabs side by side">' + D.T.map(function (t) {
			return '<div class="r"><span class="l">Tab ' + t.no + '<small>' + sdur(t.en) + ' active</small></span><div class="b">' + '<i class="o" style="left:' + at(t.from).toFixed(2) + '%"></i>' + t.V.map(function (x) { return bar(x, 'v', 'On screen'); }).join('') + t.A.map(function (x) { return bar(x, 'a', 'Active'); }).join('') + t.p.map(function (p) { return '<u style="left:' + at(p[1]).toFixed(2) + '%" title="' + esc(X.ftm(p[1]) + ' ' + pnice(p[2])) + '"></u>'; }).join('') + '</div></div>';
		}).join('') + '<div class="r ax"><span class="l"></span><div class="b"><span>' + esc(X.ftm(D.a)) + '</span><span>' + esc(X.ftm(D.b)) + '</span></div></div><p class="cbv-key"><i class="a"></i>Active <i class="v"></i>On screen <i class="n"></i>Open, not on screen <u></u>Page opened</p></div>';
	};
	var JN = { arrive: 'ref', page: '', tab: 'tab', 'switch': 'tab', read: 'rd', reload: '', conv: 'cv', form: 'ev', click: 'ex', download: 'dl', event: 'ev', copy: 'ev', trouble: 'tr', leave: 'ref' };
	X.journey = function (v) {
		if (!v.jr || !v.jr.length) return '<div class="cbv-part">' + X.steps(v, 1) + '</div>';
		var multi = v.m && v.m.tabs > 1;
		return '<div class="cbv-part"><div data-aij="' + esc(v.id) + '"></div><ol class="cbv-steps">' + v.jr.map(function (j) { return '<li class="' + (JN[j.k] || '') + '"><span class="tm">' + esc(X.ftm(j.t)) + '</span>' + (multi && j.tab ? '<span class="tabn">Tab ' + j.tab + '</span>' : '') + esc(j.x) + (j.k === 'arrive' ? '' : playAt(v, j.t)) + (j.path && /^(page|tab|switch)$/.test(j.k) ? '<span class="ttl">' + X.link('https://' + X.host(v.s) + j.path, j.path) + '</span>' : '') + '</li>'; }).join('') + '</ol>' +
			(v.oc && v.oc.w && v.oc.w.length ? '<p class="mut">How it ended: <b>' + esc(X.OUT[v.oc.k] || '') + '</b>. ' + esc(v.oc.w.join(' · ')) + '</p>' : '') + (v.jm ? '<p class="mut">Parts of this visit were not measured, so steps may be missing.</p>' : '') + (v.rp ? '' : '<p class="mut">There is no recording of this visit; these are the events that were captured.</p>') + '</div>';
	};
	X.wire = function (box, v) {
		var aj = $('[data-aij]', box); if (aj && !aj.innerHTML) X.askJourney(aj, aj.dataset.aij);
		if (box._w) { box._v = v; return; } box._w = 1; box._v = v;
		box.addEventListener('click', function (e) {
			var b = e.target.closest('[data-tabv]'); if (!b) return; e.stopPropagation();
			TABV[box._v.id] = b.dataset.tabv; var p = b.closest('.cbv-part'), n = document.createElement('div'); n.innerHTML = X.tabs(box._v); p.replaceWith(n.firstChild);
		});
	};

	/* ================= Visitor Profile: memory, notes ================= */
	X.profile = function (m, o) {
		var last = o.last, box = $('[data-memory]', m), nb = $('[data-notes]', m), key = o.key || '';
		var conv = []; o.vs.forEach(function (v) { if (X.sureConv(v)) conv.push(v); });
		var lead = { browser: ['Known by the browser', 'The same browser came back (a random id kept in it). Another person using the same browser would look the same.'], labelled: ['You named this visitor', 'The name is your own label, given to this browser.'] };
		function draw(M) {
			var lm;
			if (!M) { box.innerHTML = ''; return; }
			var chip = function (L, f) { return (L || []).slice(0, 6).map(function (x) { return '<span class="cbv-site">' + esc(x.n) + (f ? ' · ' + esc(f(x)) : '') + '</span>'; }).join(' ') || '<span class="mut">–</span>'; };
			var one = +M.sessions <= 1, id = one && M.identity !== 'labelled' ? ['Known by the browser', 'This is the first visit we know of. A random id is kept in the browser, so a later visit from it can be recognized.'] : lead[M.identity] || lead.browser, times = function (x) { return (x.c || x.sessions || 1) + '×'; };
			box.innerHTML = '<section class="cbv-card cbv-mem"><header><h3>Visitor Memory</h3><span class="mut">' + (M.span ? esc(X.dayLabel(X.ymd(M.span.from)) + ' – ' + X.dayLabel(X.ymd(M.span.to))) : '') + '</span></header><div class="inner"><p class="tx">' + esc(M.text || '') + '</p>' +
				((M.changes || []).length ? '<ul>' + M.changes.map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('') + '</ul>' : '') +
				X.tiles([['Sessions', nf(M.sessions)], ['Page views', nf(M.views)], ['Avg. active time', M.en_avg != null ? sdur(M.en_avg) : M.en != null && M.sessions ? sdur(M.en / M.sessions) : 'not measured', M.en_sessions != null ? 'Measured in ' + M.en_sessions + ' of ' + M.sessions + ' sessions' : ''], [one ? 'Visits' : 'Comes back', one ? 'First visit' : esc(M.freq || (M.gap ? 'every ' + Math.max(1, Math.round(M.gap / 86400000)) + ' days' : 'not known yet'))], ['Conversions', nf((M.conv || []).reduce(function (a, x) { return a + (x.c || 1); }, 0))]]) +
				'<dl class="cbv-kv"><dt>Subjects</dt><dd>' + chip(M.cats, times) + '</dd><dt>Sources</dt><dd>' + chip(M.sources, times) + '</dd><dt>Pages most seen</dt><dd>' + ((M.pages || []).slice(0, 5).map(function (p) { return X.link('https://' + X.host(p.s) + p.path, p.path) + ' <span class="mut">' + p.sessions + '×</span>'; }).join('<br>') || '–') + '</dd><dt>Devices</dt><dd>' + chip(M.devices, times) + '</dd><dt>Networks</dt><dd>' + chip(M.nets, times) + '</dd><dt>Places</dt><dd>' + chip(M.places, times) + '</dd>' + ((M.sites || []).length > 1 ? '<dt>Websites</dt><dd>' + M.sites.map(function (x) { return esc(X.shortSite(x.n)); }).join(', ') + '</dd>' : '') +
				'<dt>How we know</dt><dd><b>' + esc(id[0]) + '.</b> <span class="mut">' + esc(id[1]) + ' The same IP address alone is never used as proof.</span></dd>' + ((lm = o.vs.filter(function (v) { return X.maybeHtml(v); }).pop()) ? '<dt>Possible match</dt><dd>' + X.maybeHtml(lm) + '</dd>' : '') + '</dl>' +
				'<details><summary>Timeline of all visits (' + nf((M.timeline || []).length) + ')</summary><ol class="cbv-steps">' + (M.timeline || []).slice(0, 200).map(function (t) { return '<li class="' + ({ conv: 'cv', action: 'ev', abandon: 'tr', newcat: 'rd' }[t.ev] || '') + '"><span class="tm">' + esc(X.fdm(t.t)) + '</span>' + (t.visit ? '<button class="cbv-fl" data-gos="' + esc(t.visit) + '" title="See this session">' + esc(t.x) + '</button>' : esc(t.x)) + where(t) + '</li>'; }).join('') + '</ol></details></div></section>';
		}
		/* the page of a step and its moment in the recording: the page it names, the first page of a visit, or the one step of the journey it can be */
		function where(t) {
			var v = o.vs.filter(function (x) { return x.id === t.visit; })[0], own = t.path ? 'https://' + X.host(t.s) + t.path : ''; if (!v) return own ? ' ' + X.link(own, own.replace(/^https?:\/\/(www\.)?/, '')) : '';
			var pg = t.pv && v.m && v.m.pages ? v.m.pages.filter(function (p) { return p[0] === t.pv; })[0] : null, url = '', at = t.pv ? t.t : 0;
			if (pg) { var on = (v.jr || []).filter(function (j) { return j.pv === t.pv && /^(conv|form|click|download|copy|event)$/.test(j.k); }).pop(); url = 'https://' + X.host(v.s) + pg[2]; at = on && /^(conv|action|abandon)$/.test(t.ev) ? on.t : pg[1]; }
			else if (t.ev === 'visit') { if (v._entry) url = X.purl(v, v._entry); at = v.t0; }
			else if (/^(conv|action)$/.test(t.ev)) { var c = (v.jr || []).filter(function (j) { return /^(conv|form|click|download|copy|event)$/.test(j.k); }); if (c.length === 1) at = c[0].t; }
			url = url || own;
			return (url ? ' ' + X.link(url, url.replace(/^https?:\/\/(www\.)?/, '')) : '') + (at ? ' ' + playAt(v, at) : '');
		}
		box.addEventListener('click', function (e) {
			var b = e.target.closest('[data-gos]'); if (!b) return; var id = b.dataset.gos, t = $('[data-ses="' + id + '"]', m), show = function (x) { $$('.cbv-sesstabs button', m).forEach(function (y) { y.classList.remove('on'); }); $$('[data-sesbox]', m).forEach(function (y) { y.hidden = y !== x; }); x.scrollIntoView({ block: 'center' }); };
			if (t) { t.click(); t.scrollIntoView({ block: 'center' }); return; }
			t = $('[data-sesbox="' + id + '"]', m); if (t) return show(t);
			b.disabled = true; // older than the sessions on this screen: read by itself
			X.byId([id]).then(function (L) {
				b.disabled = false; if (!m.isConnected) return; var v = L[0], first = $('[data-sesbox]', m); if (!v || !first) { toast('The details of this visit are no longer kept'); return; }
				first.insertAdjacentHTML('beforebegin', o.ses(v)); var x = $('[data-sesbox="' + id + '"]', m); if (X.wire) X.wire(x, v); show(x);
			}, function (er) { b.disabled = false; toast(er.message); });
		});
		function notes(n, able) {
			n = n || {}; var tags = (n.tags || []).join(', '), how = !n.notify || n.notify === 'default' ? 'default' : (n.nt || {}).how || (n.notify === 'never' ? 'off' : 'now'), op = function (L, v) { return L.map(function (x) { return '<option value="' + x[0] + '"' + (String(x[0]) === String(v) ? ' selected' : '') + '>' + x[1] + '</option>'; }).join(''); };
			nb.innerHTML = '<section class="cbv-card" style="margin-bottom:12px"><header><h3>Your notes</h3></header><div class="inner cbv-form">' + (able ? '<label for="vn-n">Notes <small class="mut">(only you and others who sign in here see them)</small></label><textarea class="cbv-in" id="vn-n" rows="3" maxlength="4000">' + esc(n.notes || '') + '</textarea><label for="vn-t">Tags</label><input class="cbv-in" id="vn-t" value="' + esc(tags) + '" placeholder="e.g. donor, student"><label for="vn-a">Tell me when this visitor comes</label><select class="cbv-sel" id="vn-a">' + op([['default', 'As set for everyone'], ['now', 'Every time'], ['day', 'Once a day'], ['off', 'Never']], how) + '</select> <span id="vn-m"' + (/^(now|day)$/.test(how) ? '' : ' hidden') + '><select class="cbv-sel" id="vn-c" aria-label="Not again for">' + op([[0, 'no limit'], [1, 'not again for an hour'], [6, 'not again for 6 hours'], [24, 'not again for a day'], [168, 'not again for a week']], (n.nt || {}).cool || 0) + '</select> <label class="chk" style="display:inline-flex"><input type="checkbox" id="vn-e"' + (!n.nt || +n.nt.email ? ' checked' : '') + '> also by email</label></span><p class="mut" style="margin:4px 0 0">How often, and whether by email, can be chosen for a visitor with a name. “Never” is about visits only: a gift or a form is still told.</p><p class="cbv-cnote" id="vn-x" hidden></p><p><button class="cbv-btn pri" id="vn-ok">Save</button></p>' : '<span class="mut">Notes are not available on this server yet.</span>') + '</div></section>';
			var va = $('#vn-a', nb); if (va) va.addEventListener('change', function () { $('#vn-m', nb).hidden = !/^(now|day)$/.test(va.value); });
			var ok = $('#vn-ok', nb); if (ok) ok.addEventListener('click', function () {
				ok.disabled = true; var b = { id: key, notes: $('#vn-n', nb).value, tags: $('#vn-t', nb).value.split(',').map(function (x) { return x.trim(); }).filter(Boolean) };
				if (va.value === 'default') b.notify = 'default'; else b.nt = { how: va.value, email: va.value !== 'off' && $('#vn-e', nb).checked ? 1 : 0, cool: va.value === 'off' ? 0 : +$('#vn-c', nb).value };
				api('visitor-note', { method: 'POST', body: b }).then(function (j) { var w = $('#vn-x', nb); w.hidden = !j.message; w.textContent = j.message || ''; toast('Saved'); }, function (e) { toast(e.message); }).then(function () { ok.disabled = false; }); });
		}
		if (!key) { notes(null, 0); box.innerHTML = ''; return; }
		notes(o.note, 1);
		box.innerHTML = '<section class="cbv-card"><div class="inner mut">Reading what is known from earlier visits…</div></section>';
		api('visitor-memory?id=' + encodeURIComponent(key)).then(function (M) { draw(M); if (M.note && !o.note) notes(M.note, 1); }).catch(function (e) { box.innerHTML = '<section class="cbv-card"><div class="inner mut">' + esc(e.message || 'Nothing is remembered for this visitor yet.') + '</div></section>'; });
	};

	/* ================= heatmaps: attention, elements, compare ================= */
	function attRow(r) { return { id: r.id, n: (r.label || r.id) + (/^s:.*~\d+$/.test(r.id) ? ' (' + r.id.split('~').pop() + ')' : ''), kind: r.kind || '', ex: +r.exposures || 0, se: +r.sessions || 0, av: r.avg_active, vi: r.avg_visible, cl: +r.clicks || 0, ca: r.clicks_all == null ? +r.clicks || 0 : +r.clicks_all, cs: +r.click_sessions || 0, cr: r.click_rate, sr: r.seen_rate, ag: r.again_rate, cv: +r.conv || 0, top: r.top, h: r.height }; }
	/* only clicks made after the part was on screen count for the rate; the others are told beside them */
	function clk(x) { return nf(x.cl) + (x.ca > x.cl ? ' <span class="mut">of ' + nf(x.ca) + ' in all</span>' : ''); }
	var KN = { text: 'Text', heading: 'Heading', section: 'Section', form: 'Form', info: 'Information', video: 'Video', image: 'Picture', button: 'Button', link: 'Link' };
	X.attention = function (d, dev, want) {
		var tools = X.rangeSel() + X.segBtns('hm', 'attention', X.HM) + X.segBtns('hd', dev, X.HDV) + '<label class="cbv-force" title="How strong the colors are">Strength <input type="range" min="0.3" max="2.5" step="0.1" value="' + X.heatForce() + '" data-force aria-label="Strength of the colors"></label>' + X.filtersBtn() + X.exportBtn();
		var help = 'Which parts of a page were on screen while the page was in front and in use, and for how long. An exposure counts when at least half of a part was on screen for a second. This is not eye tracking: nobody can say exactly where a visitor looked.';
		return ask('attention', { screen: dev.charAt(0) }).then(function (all) { var p = want || (all.pages && all.pages[0] || {}).path || ''; return (p ? ask('attention', { path: p, screen: dev.charAt(0), ver: st().q.av || '' }) : Promise.resolve(all)).then(function (j) { return [j, all, p]; }); }).catch(function (e) { return [{ err: e.message || 'not available' }, {}, want]; }).then(function (r) {
			var j = r[0], pages = r[1].pages || [], path = r[2], rows = (j.rows || []).map(attRow), key = st().q.as || 'av', kind = st().q.ak || '', q = {};
			var kinds = {}; rows.forEach(function (x) { if (x.kind) kinds[x.kind] = 1; });
			var L = rows.filter(function (x) { return !kind || x.kind === kind; }).sort(function (a, b) { return (b[key] || 0) - (a[key] || 0); });
			var keep = function (o) { q = Object.assign({ hp: want, hm: 'attention', hd: dev, as: st().q.as || '', ak: kind, av: '' }, o); return q; };
			X.after(function (main) {
				main.addEventListener('click', function (e) { var a = e.target.closest('[data-hp],[data-hm],[data-hd]'); if (!a) return; e.preventDefault(); X.setQ(keep(a.dataset.hp != null ? { hp: a.dataset.hp } : a.dataset.hm ? { hm: a.dataset.hm } : { hd: a.dataset.hd })); });
				var k = $('[data-ak]', main); if (k) k.addEventListener('change', function () { X.setQ(keep({ ak: k.value })); });
				var av = $('[data-av]', main); if (av) av.addEventListener('change', function () { X.setQ(keep({ av: av.value })); });
				var fo = $('[data-force]', main); if (fo) fo.addEventListener('change', function () { X.setPref('heat', +fo.value); X.render(true); });
				X.onExport(main, function () { X.csv('attention-' + st().site + '-' + d.join('-') + '-' + dev, [['Page', 'Part of the page', 'Kind', 'Exposures', 'Sessions', 'Of all sessions on the page (%)', 'Avg active visible (s)', 'Clicks after it was seen', 'All clicks', 'Sessions that clicked (%)', 'Seen again (%)', 'Sessions with a conversion']].concat(L.map(function (x) { return [path, x.n, KN[x.kind] || x.kind, x.ex, x.se, x.sr, x.av == null ? '' : Math.round(x.av / 100) / 10, x.cl, x.ca, x.cr, x.ag, x.cv]; }))); });
				stage(main, L, dev, j);
			});
			var list = pages.length ? '<table class="cbv-tbl nosort"><thead><tr><th>Page</th></tr></thead><tbody>' + pages.map(function (p) { var u = p.urlPath || p.path || p; return '<tr class="' + (u === path ? 'on' : '') + '"><td><a href="#" data-hp="' + esc(u) + '">' + esc(u) + '</a></td></tr>'; }).join('') + '</tbody></table>' : '<div class="cbv-empty">No pages in this range.</div>';
			var url = 'https://' + X.host(st().site) + path;
			var table = L.length ? '<div class="cbv-panel pad" style="margin-top:12px"><div class="cbv-tools"><b>Parts of the page</b><select class="cbv-sel" data-ak aria-label="Kind"><option value="">All kinds</option>' + Object.keys(kinds).map(function (k) { return '<option value="' + esc(k) + '"' + (k === kind ? ' selected' : '') + '>' + esc(KN[k] || k) + '</option>'; }).join('') + '</select></div>' +
				X.fullTable(['Part', 'Kind', 'Exposures', 'Unique sessions', 'Reached', 'Avg. active on screen', 'Clicks after it was seen', 'Click rate', 'Came back to it', 'With a conversion'], L.map(function (x) { return [esc(x.n), esc(KN[x.kind] || x.kind), nf(x.ex), nf(x.se), pc(x.sr), x.av == null ? '–' : sdur(x.av), clk(x), pc(x.cr), pc(x.ag), nf(x.cv)]; })) + '</div>' : '';
			return page('Heatmaps', esc(X.rangeLabel()), tools, help, X.kept(d[0], 90, 'Parts of a page are kept in detail for 90 days. Before # only the total of each day is left.') + '<div class="cbv-heat"><div class="cbv-panel cbv-hlist">' + list + '</div><div><div class="cbv-panel pad cbv-hinfo"><b>' + esc(path || '–') + '</b> <span class="mut">· ' + (j.views != null ? nf(j.views) + (+j.views === 1 ? ' page view' : ' page views') + ' measured from ' + X.DVN[dev] + '. ' : '') + esc(since(j)) + (j.reading ? 'Time on screen, compared with how long the text takes to read: ' + nf(j.reading.brief) + ' short, ' + nf(j.reading.partial) + ' part of it, ' + nf(j.reading.extended) + ' long enough; ' + nf(j.reading.end) + ' reached the end. ' : '') + '</span> ' + ((j.versions || []).length > 1 ? '<select class="cbv-sel" data-av aria-label="Layout of the page">' + j.versions.map(function (x, i) { return '<option value="' + esc(x.ver) + '"' + (x.ver === j.ver ? ' selected' : '') + '>Layout ' + (i + 1) + ' · ' + nf(x.views) + ' views</option>'; }).join('') + '</select> ' : '') + (path ? X.link(url, 'Open page ↗') : '') + '</div>' +
				(L.length ? '<div class="cbv-hstage' + (dev === 'mobile' ? ' m' : '') + '" data-ast><div class="cbv-hpage"><iframe src="' + esc(url) + '" sandbox="allow-same-origin" credentialless loading="eager" referrerpolicy="no-referrer" tabindex="-1" title="Page preview" scrolling="no"></iframe></div><div class="cbv-aov"></div></div>' : panel(none(j.err ? 'Attention is measured from version 4.0 on.' : 'No measured page views of this page from ' + X.DVN[dev] + ' in this range. Pick another page, device or range.'))) + table + skipped() + (j.about || j.note ? '<p class="mut">' + esc((j.note || '') + ' ' + (j.about || '')) + '</p>' : '') + '</div></div>');
		});
	};
	function pc(x) { return x == null ? '–' : x + '%'; }
	/* the page with a frame around each part: blue, stronger = longer on screen while in use */
	function stage(main, L, dev, j) {
		var box = $('[data-ast]', main); if (!box) return;
		var W = dev === 'mobile' ? 390 : dev === 'tablet' ? 820 : 1440, P = L.filter(function (x) { return x.top != null && x.h; }), H = Math.max(800, Math.min(16000, j.page_h || Math.max.apply(null, P.map(function (x) { return +x.top + +x.h; }).concat([1200])) + 200));
		if (j.page_w) W = Math.max(320, Math.min(1700, j.page_w));
		if (dev !== 'desktop') box.style.maxWidth = W + 'px';
		var sc = Math.min(1, (box.clientWidth || W) / W), mx = Math.max.apply(null, P.map(function (x) { return x.av || 0; }).concat([1]));
		box.style.height = Math.round(H * sc) + 'px'; $('.cbv-hpage', box).style.cssText = 'width:' + W + 'px;height:' + H + 'px;transform:scale(' + sc + ')';
		$('.cbv-aov', box).innerHTML = P.slice().sort(function (a, b) { return b.h - a.h; }).map(function (x) { var a = Math.min(.75, (.08 + .42 * (x.av || 0) / mx) * X.heatForce()); return '<div style="top:' + Math.round(x.top * sc) + 'px;height:' + Math.max(14, Math.round(x.h * sc)) + 'px;background:rgba(46,111,208,' + a.toFixed(2) + ')" title="' + esc(x.n + ': ' + nf(x.ex) + ' exposures, ' + (x.av == null ? '' : sdur(x.av) + ' on average, ') + nf(x.cl) + ' clicks after it was seen') + '"><span>' + (x.av == null ? '' : sdur(x.av)) + '</span></div>'; }).join('');
	}
	X.heatMore = function (main, j, pts, mode, dev, d) {
		var box = $('[data-hmore]', main); if (!box || !j.path) return;
		var p = X.compareDays(d);
		box.innerHTML = (p && p[1] >= X.FIRST ? '<p><button class="cbv-btn" data-hcmp>Compare with ' + esc(X.wdLabel(p[0]) + ' – ' + X.wdLabel(p[1])) + ' (table of numbers)</button></p>' : '') + '<div data-hels></div>';
		var b = $('[data-hcmp]', box); if (b) b.addEventListener('click', function () {
			b.disabled = true;
			api('heatmap?site=' + st().site + '&from=' + p[0] + '&to=' + p[1] + '&mode=' + mode + '&path=' + encodeURIComponent(j.path) + '&scope=' + st().sc).then(function (o) {
				var side = function (q) { var a = ((mode === 'scroll' ? (q.scroll || {}).buckets : q.points) || []).filter(function (x) { return X.devOf(x.viewportW || 0) === dev; }); if (mode === 'scroll') { var n = a.reduce(function (t, x) { return t + x.sessions; }, 0); return [n].concat([25, 50, 75, 90].map(function (k) { return n ? Math.round(a.reduce(function (t, x) { return t + (x.depth >= k ? x.sessions : 0); }, 0) / n * 100) : null; })); } var c = a.length; return [c].concat([[0, .25], [.25, .5], [.5, .75], [.75, 1.01]].map(function (z) { return c ? Math.round(a.filter(function (x) { var y = x.pageY / (x.pageH || 1); return y >= z[0] && y < z[1]; }).length / c * 100) : null; })); };
				var A = side(j), B = side(o), T = mode === 'scroll' ? ['Sessions', 'Got to 25%', 'Got to 50%', 'Got to 75%', 'Got to 90%'] : ['Clicks', 'Top quarter of the page', 'Second quarter', 'Third quarter', 'Last quarter'], u = function (x, i) { return x == null ? '–' : i ? x + '%' : nf(x); };
				b.parentNode.outerHTML = '<h3 class="cbv-h">Compared, in numbers</h3>' + X.fullTable(['', 'This range', X.wdLabel(p[0]) + ' – ' + X.wdLabel(p[1])], T.map(function (t, i) { return [esc(t), u(A[i], i), u(B[i], i)]; }));
			}).catch(function (e) { b.disabled = false; toast(e.message); });
		});
		if (mode === 'click') ask('attention', { path: j.path, screen: dev.charAt(0) }).then(function (a) {
			var L = (a.rows || []).map(attRow).filter(function (x) { return x.ca; }).sort(function (x, y) { return y.cl - x.cl || y.ca - x.ca; }).slice(0, 40), h = $('[data-hels]', box);
			if (h && L.length) h.innerHTML = '<h3 class="cbv-h">What was clicked</h3>' + X.fullTable(['Part', 'Kind', 'Clicks after it was seen', 'Sessions that clicked', 'Click rate'], L.map(function (x) { return [esc(x.n), esc(KN[x.kind] || x.kind), clk(x), nf(x.cs), pc(x.cr)]; })) + '<p class="mut">' + esc(since(a)) + '</p>';
		}).catch(function () {});
	};

	/* ================= reports counted from the visits ================= */
	/* which visits of this range have the new measures: said on every screen that needs them */
	function known(vs, what) {
		var n = vs.filter(function (v) { return what === 'm' ? !!v.m : !!v.oc; }).length;
		return { n: n, t: n === vs.length ? '' : n ? '<p class="mut">Known for ' + nf(n) + ' of ' + nf(vs.length) + ' sessions in this range.</p>' : '' };
	}
	function sesList(vs, extra) { // a short list with a play button; every row opens that visitor
		return X.fullTable(['When', 'Visitor', extra ? extra[0] : 'Pages', ''], vs.slice(0, 200).map(function (v) { return ['<span class="nw">' + esc(X.fds(v.t0)) + '</span>' + (X.showChip(v) ? ' ' + X.siteChip(v) : ''), X.visitorCell(v), extra ? extra[1](v) : nf(v.n), playAt(v, 0, 'Replay') || '<span class="mut">no recording</span>']; }), { num: false, resp: true, empty: 'No sessions.' }) + (vs.length > 200 ? '<p class="mut">The newest 200 of ' + nf(vs.length) + '. Export has all.</p>' : '');
	}
	function vcsv(vs, h, fn) { return [['Time', 'Site', 'Location', 'Device', 'Pages'].concat(h)].concat(vs.map(function (v) { return [X.fdt(v.t0), v.s, v._place, X.sys2(v), v.n].concat(fn(v)); })); }
	function sel(k, v) { return { f: JSON.stringify(st().f.filter(function (f) { return f.k !== k; }).concat([{ k: k, op: 'is', v: v }])) }; }
	function newest(vs) { return vs.slice().sort(function (a, b) { return b.t0 - a.t0; }); }

	V.purposes = X.rangeView('Session Purposes', 'What visits were apparently for, worked out by rules from the pages opened and the things clicked. High = something was done that shows it (a form begun, a link clicked); Medium = several pages point the same way; Low = one weak sign. It describes visits, never people. The rules are under Settings → Visit Classification.', function (vs) {
		var K = known(vs), P = {}, pick = st().f.filter(function (f) { return f.k === 'pu' || f.k === 'pu1'; })[0];
		var get = function (a) { return P[a.k] = P[a.k] || { n: a.n, s: 0, high: 0, medium: 0, low: 0, sec: 0, ok: 0, ab: 0, cv: 0, en: [], src: {}, land: {}, days: {} }; }, up = function (o, k) { o[k] = (o[k] || 0) + 1; };
		var d = X.rangeDays(), week = Math.round((Date.parse(d[1]) - Date.parse(d[0])) / 86400000) > 30, slot = function (t) { var y = X.ymd(t); return week ? X.ymdAdd(d[0], Math.max(0, Math.floor((Date.parse(y) - Date.parse(d[0])) / 604800000)) * 7) : y; }, all = {};
		vs.forEach(function (v) {
			var a = (v.pu || [])[0]; if (!a) return; var o = get(a), sl = slot(v.t0); o.s++; o[a.c]++; up(o.src, v._src.ch); if (v._entry) up(o.land, X.pkey(v, v._entry)); up(o.days, sl); up(all, sl);
			if (v.oc && v.oc.k === 'conv') o.cv++; if (v.oc && /^(conv|action|info)$/.test(v.oc.k)) o.ok++; if (v.oc && v.oc.k === 'abandon') o.ab++; if (v._en != null) o.en.push(v._en);
			v.pu.slice(1).forEach(function (x) { get(x).sec++; });
		});
		var L = Object.keys(P).sort(function (a, b) { return P[b].s - P[a].s; }), best = function (o, n) { return Object.keys(o).sort(function (a, b) { return o[b] - o[a]; }).slice(0, n); };
		if (!K.n) return { html: none(), csv: [['Purpose']] };
		var M = L.filter(function (k) { return P[k].s; }), T5 = M.slice(0, 5), rest = M.slice(5), D = Object.keys(all).sort(), sum = function (x) { return rest.reduce(function (a, k) { return a + (P[k].days[x] || 0); }, 0); }, one = M.length === 1, ns = one ? 20 : 4;
		return { html: K.t + X.fullTable(['Purpose', 'Sessions', '%', 'High', 'Medium', 'Low', 'Also a second purpose', 'Conversion rate', 'Ended with something useful', 'Avg. active'], L.map(function (k) { var o = P[k]; return [o.s ? '<a class="cbv-rowg" style="display:inline-block;min-width:92px" href="' + esc(X.href('purposes', { f: JSON.stringify(st().f.filter(function (f) { return f.k !== 'pu' && f.k !== 'pu1'; }).concat([{ k: 'pu1', op: 'is', v: k }])) })) + '">' + esc(o.n) + '</a>' : esc(o.n), nf(o.s), pct(o.s, K.n), nf(o.high), nf(o.medium), nf(o.low), nf(o.sec), pct(o.cv, o.s), nf(o.ok) + ' <span class="mut">(' + pct(o.ok, o.s) + ')</span>', o.en.length ? sdur(X.mean(o.en)) : '–']; })) +
			'<h3 class="cbv-h">Where these visits came from and began</h3>' + X.fullTable(['Purpose', 'Sources', 'Landing pages'], M.map(function (k) { var o = P[k]; return [esc(o.n), best(o.src, ns).map(function (c) { return esc(X.CH[c] || c) + ' <span class="mut">' + nf(o.src[c]) + '</span>'; }).join('<br>'), best(o.land, ns).map(function (u) { return X.link(u, u.replace(/^https?:\/\/(www\.)?/, '')) + ' <span class="mut">' + nf(o.land[u]) + '</span>'; }).join('<br>') || '–']; }), { num: false, resp: true }) +
			'<h3 class="cbv-h">Over time</h3>' + X.fullTable([week ? 'Week from' : 'Day'].concat(T5.map(function (k) { return P[k].n; }), rest.length ? ['Others'] : [], one ? [] : ['Together']), D.slice().reverse().map(function (x) { return [esc(X.dayLabel(x))].concat(T5.map(function (k) { return nf(P[k].days[x] || 0); }), rest.length ? [nf(sum(x))] : [], one ? [] : [nf(all[x])]); })) +
			(pick ? '<h3 class="cbv-h">Sessions</h3>' + sesList(newest(vs), ['Purpose and why', function (v) { return (v.pu || []).map(function (p) { return esc(p.n) + ' <span class="mut">(' + X.CONF[p.c] + (p.w && p.w.length ? ': ' + esc(p.w.join(' · ')) : '') + ')</span>'; }).join('<br>'); }]) : '<p class="mut">Click a purpose to see its sessions.</p>'),
			csv: [['Purpose', 'Sessions', 'High confidence', 'Medium', 'Low', 'As second purpose', 'Confirmed conversions', 'Conversion rate (%)', 'Useful ending', 'Possible abandonment', 'Avg active seconds', 'Sources', 'Landing pages']].concat(L.map(function (k) { var o = P[k]; return [o.n, o.s, o.high, o.medium, o.low, o.sec, o.cv, o.s ? Math.round(o.cv / o.s * 1000) / 10 : '', o.ok, o.ab, o.en.length ? Math.round(X.mean(o.en) / 1000) : 'not measured', best(o.src, 20).map(function (c) { return (X.CH[c] || c) + ' ' + o.src[c]; }).join('; '), best(o.land, 20).map(function (u) { return u + ' ' + o.land[u]; }).join('; ')]; }), [[]], [[week ? 'Week from' : 'Day'].concat(M.map(function (k) { return P[k].n; }), ['Together'])], D.map(function (x) { return [x].concat(M.map(function (k) { return P[k].days[x] || 0; }), [all[x]]); })) };
	});

	var OKN = { conv: 'Confirmed: a gift or form that was completed.', action: 'Something measurable was done: a phone, email or directions link clicked, an address copied, a file downloaded. What came of it is not known.', info: 'The page with the information was on screen and in use. That does not prove the answer was found.', abandon: 'A form or gift was begun and no confirmation was seen.', none: 'The visit ended and nothing says how it went. That is not a failure.' };
	V.okexits = X.rangeView('Successful Exits', 'How visits ended, by what was actually seen. A person can leave after one page with everything they needed, so leaving is not counted as failure.', function (vs) {
		var K = known(vs), P = {}, B = {}, E = {}, pick = st().f.filter(function (f) { return f.k === 'oc'; })[0];
		if (!K.n) return { html: none(), csv: [['Outcome']] };
		vs.forEach(function (v) { if (!v.oc) return; P[v.oc.k] = (P[v.oc.k] || 0) + 1; (v.oc.b || []).forEach(function (b) { B[b] = (B[b] || 0) + 1; }); if (/^(conv|action|info)$/.test(v.oc.k) && v._exit) { var k = X.pkey(v, v._exit), o = E[k] = E[k] || { conv: 0, action: 0, info: 0, n: 0 }; o[v.oc.k]++; o.n++; } });
		var ex = Object.keys(E).sort(function (a, b) { return E[b].n - E[a].n; }).slice(0, 100);
		return { html: K.t + X.fullTable(['How it ended', 'Sessions', '%', 'What that means'], Object.keys(X.OUT).filter(function (k) { return P[k]; }).map(function (k) { return ['<a class="cbv-rowg" href="' + esc(X.href('okexits', sel('oc', k))) + '">' + esc(X.OUT[k]) + '</a>', nf(P[k]), pct(P[k], K.n), '<span class="mut">' + esc(OKN[k]) + '</span>']; })) +
			'<h3 class="cbv-h">What happened</h3>' + X.fullTable(['Seen', 'Sessions', '%'], Object.keys(B).sort(function (a, b) { return B[b] - B[a]; }).map(function (k) { return [esc(k), nf(B[k]), pct(B[k], K.n)]; }), { empty: 'Nothing of note in this range.' }) +
			'<h3 class="cbv-h">Last page of visits that ended well</h3>' + X.fullTable(['Last page', 'Sessions', 'Confirmed', 'Action', 'Information'], ex.map(function (k) { var o = E[k]; return [X.pageFmt(k), nf(o.n), nf(o.conv), nf(o.action), nf(o.info)]; }), { empty: 'None in this range.' }) +
			(pick ? '<h3 class="cbv-h">Sessions</h3>' + sesList(newest(vs), ['What was seen', function (v) { return v.oc ? esc((v.oc.b || []).join(', ') || X.OUT[v.oc.k]) : ''; }]) : '<p class="mut">Click a line of the first table to see its sessions.</p>'),
			csv: vcsv(vs, ['Outcome', 'What was seen', 'Last page'], function (v) { return [v.oc ? X.OUT[v.oc.k] : 'not known', v.oc ? (v.oc.b || []).join('; ') : '', v._exit ? X.purl(v, v._exit) : '']; }) };
	});

	/* the way through the site: pages in order, a page opened again right after itself counts once */
	function way(v, max) { var o = []; v.p.forEach(function (p) { var x = p[1].replace(/#.*$/, ''); if (o[o.length - 1] !== x) o.push(x); }); return o.slice(0, max || 6); }
	V.journeys = X.rangeView('Visitor Journeys', 'The most common ways through the site, from the first page on (up to six pages). Click a way to keep only the visits that took it.', function (vs) {
		var W = {}, S = {}, T = {}, two = 0;
		vs.forEach(function (v) { var w = way(v); if (!w.length) return; if (w.length > 1) two++; var k = w.join(' > '), o = W[k] = W[k] || { w: w, n: 0, c: 0, ok: 0, en: [] }; o.n++; if (X.sureConv(v)) o.c++; if (v.oc && /^(conv|action|info)$/.test(v.oc.k)) o.ok++; if (v._en != null) o.en.push(v._en); for (var i = 0; i < w.length; i++) { var a = w[i], b = w[i + 1] || ''; S[a] = (S[a] || 0) + 1; T[a + '\n' + b] = (T[a + '\n' + b] || 0) + 1; } });
		var L = Object.keys(W).map(function (k) { return W[k]; }).filter(function (o) { return o.w.length > 1; }).sort(function (a, b) { return b.n - a.n; }), N = Object.keys(T).filter(function (k) { return k.split('\n')[1]; }).sort(function (a, b) { return T[b] - T[a]; }).slice(0, 200);
		var arrow = function (w) { return w.map(function (x) { return '<span class="cbv-site">' + esc(pnice(x)) + '</span>'; }).join(' → '); };
		return { html: '<p class="mut">' + nf(two) + ' of ' + nf(vs.length) + ' sessions saw more than one page.</p>' + X.fullTable(['Way', 'Sessions', 'Conversions', 'Avg. active'], L.slice(0, 300).map(function (o) { return ['<a class="cbv-rowg" href="' + esc(X.href('paths', sel('jn', o.w.join(' > ')))) + '">' + arrow(o.w) + '</a>', nf(o.n), nf(o.c), o.en.length ? sdur(X.mean(o.en)) : '–']; }), { empty: 'No sessions with more than one page.' }) +
			'<h3 class="cbv-h">From page to page</h3>' + X.fullTable(['From', 'To', 'Times', 'Of all visits to the first page'], N.map(function (k) { var x = k.split('\n'); return [esc(pnice(x[0])), esc(pnice(x[1])), nf(T[k]), pct(T[k], S[x[0]])]; }), { empty: 'Nothing here yet.' }),
			csv: [['Way', 'Sessions', 'Conversions', 'Useful endings', 'Avg active seconds']].concat(L.map(function (o) { return [o.w.join(' > '), o.n, o.c, o.ok, o.en.length ? Math.round(X.mean(o.en) / 1000) : 'not measured']; })) };
	});

	/* ---------- Website Issues ---------- */
	var SURE = { error: 1, broken: 1, nf: 1, formerr: 1 };
	V.issues = function () {
		return Promise.all([X.loadRange(), ask('issues').catch(function () { return null; })]).then(function (r) {
			var vs = X.applyF(r[0].visits), j = r[1], by = {}, tr = [];
			vs.forEach(function (v) { X.VIS[v.id] = v; var s = (v.m && v.m.sg) || {}, hit = 0; Object.keys(s).forEach(function (k) { if (!X.SIG[k] || !s[k]) return; var o = by[k] = by[k] || { n: 0, s: 0 }; o.n += s[k]; o.s++; if (k !== 'reload') hit++; }); if (hit) tr.push(v); });
			var K = known(vs, 'm'), rows = (j && j.rows) || [], d = X.rangeDays();
			var from = {}; rows.forEach(function (x) { (x.at || []).forEach(function (a) { var o = from[a.visit] = from[a.visit] || []; if (o.indexOf(x.name) < 0) o.push(x.name); }); }); // the visits behind the list below, also those where only the pages tell
			vs.forEach(function (v) { if (from[v.id] && tr.indexOf(v) < 0) tr.push(v); });
			var why = function (v) { var s = (v.m && v.m.sg) || {}, own = Object.keys(s).filter(function (k) { return X.SIG[k] && s[k]; }); if (!own.length) return (from[v.id] || []).map(function (n) { return '<span class="cbv-badge sus">' + esc(n) + '</span>'; }).join(' '); return Object.keys(s).filter(function (k) { return X.SIG[k] && s[k]; }).map(function (k) { return '<span class="cbv-badge ' + (SURE[k] ? 'bad' : 'sus') + '">' + esc(X.SIG[k]) + (s[k] > 1 ? ' × ' + s[k] : '') + '</span>'; }).join(' '); };
			X.after(function (main) { X.onExport(main, function () { X.csv('issues-' + st().site + '-' + d.join('-'), rows.length ? [['Kind', 'Certainty', 'Site', 'Page', 'What', 'Times', 'Sessions', 'Percent of sessions', 'Browsers', 'Devices', 'Last']].concat(rows.map(function (x) { return [x.name, x.sure === 'technical' ? 'verified' : x.sure, x.s, x.path, x.info, x.count, x.sessions, x.share, Object.keys(x.browsers || {}).join('; '), Object.keys(x.devices || {}).join('; '), X.fdt(x.last)]; })) : vcsv(tr, ['Signs'], function (v) { return [Object.keys((v.m && v.m.sg) || {}).filter(function (k) { return X.SIG[k]; }).map(function (k) { return X.SIG[k] + ' × ' + v.m.sg[k]; }).join('; ')]; })); }); });
			var W = { technical: '✕ Verified technical errors', measured: '◷ Measured: slow pages', suspected: '? Suspected difficulties' };
			var tab = function (k) {
				var L = rows.filter(function (x) { return x.sure === k; });
				return L.length || k !== 'measured' ? '<h3 class="cbv-h">' + W[k] + '</h3>' + X.fullTable(['What', 'Page', 'Times', 'Sessions', 'Of all', 'Where', 'Last', 'Recording'], L.map(function (x) { return ['<b>' + esc(x.name) + '</b>' + (x.info ? '<br><span class="mut">' + esc(x.info) + '</span>' : ''), X.pageFmt('https://' + X.host(x.s) + x.path), nf(x.count), nf(x.sessions), +x.share === 0 && x.sessions ? '<span>&lt;</span>0.1%' : pc(x.share), '<span class="mut">' + esc(Object.keys(x.browsers || {}).slice(0, 2).join(', ') + ' · ' + Object.keys(x.devices || {}).join(', ')) + '</span>', esc(X.fdm(x.last)), moments(x.at)]; }), { empty: 'None in this range.' }) : '';
			};
			return page('Website Issues', esc(X.rangeLabel()) + ' · ' + (rows.length ? nf(rows.length) + ' problem' + (rows.length === 1 ? '' : 's') + ' listed · ' : '') + nf(tr.length) + ' session' + (tr.length === 1 ? '' : 's') + ' with signs of trouble', X.rangeSel() + X.filtersBtn() + X.exportBtn(), 'Verified: the browser reported an error, a file did not load, a page does not exist, or a form said something was wrong. Suspected: somebody clicked again and again, or clicked something that did not answer. That can be a problem of the page or just a habit.',
				!K.n && !rows.length ? panel(none('Errors, broken files and repeated clicks are recorded from version 4.0 on.')) : panel(X.kept(d[0], 180, 'Signs of trouble are kept 180 days: there are none from before #.') + K.t + (j ? skipped() + tab('technical') + tab('measured') + tab('suspected') + foot(j) : '<p class="cbv-cnote">The list of pages could not be read; these are the sessions.</p>') + '<h3 class="cbv-h">Sessions with trouble</h3>' + sesList(newest(tr), ['Signs', why])));
		});
	};

	/* ---------- funnels: steps in order, counted by the server over the same visits ---------- */
	var FN = null, CATS = null;
	var STK = [['page', 'Page address contains'], ['cat', 'Page of the group'], ['event', 'This happens'], ['form', 'Form is begun, name contains'], ['conv', 'Confirmed'], ['action', 'Action']];
	var EVN = [['donation-view', 'The donation form is shown'], ['donation-start', 'The donation form is begun'], ['donation-attempt', 'A payment is attempted'], ['tool-use', 'A page tool is used'], ['form-start', 'A form is begun'], ['form-attempt', 'Send is pressed'], ['download', 'A file is downloaded'], ['outbound', 'A link to another site is clicked']];
	var EX = [{ id: '', name: 'Donation', steps: [{ t: 'cat', m: 'donate', n: 'Donation page' }, { t: 'event', m: 'donation-start', n: 'Began the form' }, { t: 'conv', m: 'donation', n: 'Donation completed' }], days: 0 }, { id: '', name: 'Forms', steps: [{ t: 'event', m: 'form-start', n: 'Began a form' }, { t: 'event', m: 'form-attempt', n: 'Pressed Send' }, { t: 'conv', m: '', n: 'Form confirmed' }], days: 0 }];
	function fnLoad() { return Promise.all([FN ? Promise.resolve() : api('funnels').then(function (j) { FN = j.rows || []; }), CATS ? Promise.resolve() : api('intel-config').then(function (j) { CATS = j.config || {}; }, function () { CATS = {}; })]).then(function () { return FN.length ? FN : EX; }); }
	function stOpts(t) { return t === 'event' ? EVN : t === 'cat' ? (CATS.cats || []).map(function (c) { return [c.k, c.n]; }) : t === 'conv' ? [['donation', 'A donation'], ['', 'Any form or donation'], ['*', 'Any form']] : t === 'action' ? (CATS.actions || []).filter(function (a) { return a.t === 'click' || a.t === 'file'; }).map(function (a) { return [a.k, a.n]; }) : null; }
	function stName(s) { if (s.n) return s.n; var o = stOpts(s.t), h = o && o.filter(function (x) { return x[0] === s.m; })[0]; return h ? h[1] : s.t === 'form' ? 'Form “' + s.m + '” begun' : 'Page “' + s.m + '”'; }
	V.funnels = function () {
		return fnLoad().then(function (L) {
			var i = +(st().q.gv || 0), cur = L[i] || L[0], d = X.rangeDays(), out = +(st().q.v || 0);
			return ask('funnel', { steps: JSON.stringify(cur.steps), days: cur.days || 0 }).then(function (j) {
				/* "the donation form is shown" is new: a zero only means something once it was ever recorded */
				var at = cur.steps.map(function (s, n) { return s.t === 'event' && s.m === 'donation-view' && !j.rows[n].count ? n : -1; }).filter(function (n) { return n >= 0; })[0]; if (at === undefined) return j;
				return ask('funnel', { steps: JSON.stringify([{ t: 'event', m: 'donation-view', n: '' }, { t: 'event', m: 'donation-start', n: '' }]), from: X.FIRST, to: X.today(), f: '', scope: 'all' }).then(function (a) { if (!a.rows[0].count) j.nm = at; return j; }, function () { return j; });
			}).then(function (j) {
				var NM = j.nm == null ? 1e9 : j.nm, nmT = function (n) { return n === NM ? 'not measured yet' : 'not known: an earlier step is not measured yet'; };
				var S = j.rows, un = j.unit || 'sessions', left = out && S[out - 1] ? S[out - 1].left || [] : [];
				return X.byId(left.map(function (x) { return x.visit; })).then(function (gone) {
					X.after(function (main) {
						X.onExport(main, function () { X.csv('funnel-' + st().site + '-' + d.join('-'), [['Step', 'What', j.unit || 'Sessions', 'Of the first step (%)', 'Of the step before (%)', 'Stopped before it', 'Median seconds since the step before']].concat(S.map(function (s, n) { return n >= NM ? [n + 1, stName(cur.steps[n]), nmT(n), '', '', '', ''] : [n + 1, stName(cur.steps[n]), s.count, s.rate, s.step_rate, n ? s.drop : '', n && s.time != null ? Math.round(s.time / 1000) : '']; }))); });
						main.addEventListener('click', function (e) { var b = e.target.closest('[data-fn]'); if (!b) return; if (b.dataset.fn === 'edit') fnEdit(cur); else if (b.dataset.fn === 'new') fnEdit(null); else X.setQ({ gv: String(i), v: b.dataset.i }); });
						var s = $('[data-fsel]', main); if (s) s.addEventListener('change', function () { X.setQ({ gv: s.value, v: '' }); });
					});
					var top = S[0] ? S[0].count : 0;
					var bars = S.map(function (s, n) { if (n >= NM) return '<div class="cbv-fun"><div class="h"><b>' + (n + 1) + '. ' + esc(stName(cur.steps[n])) + '</b><span class="mut">' + nmT(n) + '</span></div><div class="t"></div></div>'; var nx = n + 1 < NM ? S[n + 1] : null; return '<div class="cbv-fun"><div class="h"><b>' + (n + 1) + '. ' + esc(stName(cur.steps[n])) + '</b><span>' + nf(s.count) + ' ' + esc(un) + ' · ' + pc(s.rate) + '</span></div><div class="t"><i style="width:' + (top ? (s.count / top * 100).toFixed(1) : 0) + '%"></i></div>' + (nx ? '<div class="d">' + (nx.drop ? '<button class="cbv-fl" data-fn="drop" data-i="' + (n + 1) + '">' + nf(nx.drop) + ' stopped here (' + pct(nx.drop, s.count) + ')</button>' : 'nobody stopped here') + (nx.count && nx.time != null ? ' · half of the others went on within ' + sdur(nx.time) : '') + '</div>' : '') + '</div>'; }).join('');
					var split = function (key, h, nm) { var k = {}; S.forEach(function (s) { Object.keys(s[key] || {}).forEach(function (x) { k[x] = (s[key] || {})[x] || 0; }); }); var K = Object.keys(S[0] && S[0][key] || {}); return K.length ? '<h3 class="cbv-h">' + h + '</h3>' + X.fullTable([h].concat(S.map(function (s, n) { return 'Step ' + (n + 1); }), ['All steps']), K.map(function (x) { var a = S.map(function (s) { return (s[key] || {})[x] || 0; }); return [esc(nm(x))].concat(a.map(nf), [pct(a[a.length - 1], a[0])]); })) : ''; };
					return page('Funnels', esc(X.rangeLabel()) + ' · ' + nf(j.total) + ' ' + esc(un), '<select class="cbv-sel" data-fsel aria-label="Funnel">' + L.map(function (f, n) { return '<option value="' + n + '"' + (f === cur ? ' selected' : '') + '>' + esc(f.name) + (f.id ? '' : ' (example)') + '</option>'; }).join('') + '</select>' + X.rangeSel() + X.filtersBtn() + X.exportBtn() + '<button class="cbv-btn" data-fn="edit">Edit steps</button><button class="cbv-btn pri" data-fn="new">New funnel</button>',
						'How many got to each step, in this order. Other pages in between do not matter. The steps of forms and gifts before “completed” are recorded from version 4.0 on.', panel(skipped() + bars + (top && NM > S.length ? split('devices', 'Device', String) + split('sources', 'Source', function (x) { return X.CH[x] || x; }) : '') + foot(j)) + (gone.length ? '<div class="cbv-panel pad" style="margin-top:12px"><h3 class="cbv-h" style="margin-top:0">Stopped after step ' + out + ': ' + esc(stName(cur.steps[out - 1])) + '</h3>' + sesList(newest(gone)) + (S[out].drop > gone.length ? '<p class="mut">' + nf(gone.length) + ' of them.</p>' : '') + '</div>' : ''));
				});
			});
		});
	};
	function fnEdit(cur) {
		var f = cur ? JSON.parse(JSON.stringify(cur)) : { id: '', name: '', days: 0, steps: [{ t: 'page', m: '', n: '' }, { t: 'conv', m: '', n: '' }] };
		X.dialog('<h3>' + (f.id ? 'Edit funnel' : 'New funnel') + '</h3><label for="fn-n">Name</label><input class="cbv-in" id="fn-n" maxlength="60" value="' + esc(f.name) + '"><label>Steps, in order</label><div class="cbv-fst"></div><button class="cbv-btn" id="fn-add">Add step</button><label for="fn-d">Within</label><select class="cbv-sel" id="fn-d">' + [[0, 'one visit'], [1, '1 day, the same visitor'], [7, '7 days, the same visitor'], [30, '30 days, the same visitor']].map(function (x) { return '<option value="' + x[0] + '"' + (+f.days === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select><div class="acts">' + (f.id ? '<button class="cbv-btn" id="fn-del" style="margin-right:auto">Delete</button>' : '') + '<button class="cbv-btn" data-close>Cancel</button><button class="cbv-btn pri" id="fn-ok">Save</button></div>', function (box, close) {
			var L = box.querySelector('.cbv-fst');
			function draw() { L.innerHTML = f.steps.map(function (s, i) { var o = stOpts(s.t); return '<div><select class="cbv-sel" data-i="' + i + '" data-w="t" aria-label="Kind of step ' + (i + 1) + '">' + STK.map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === s.t ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select>' + (o ? '<select class="cbv-sel" data-i="' + i + '" data-w="m" aria-label="What">' + o.map(function (x) { return '<option value="' + esc(x[0]) + '"' + (x[0] === s.m ? ' selected' : '') + '>' + esc(x[1]) + '</option>'; }).join('') + '</select>' : '<input class="cbv-in" data-i="' + i + '" data-w="m" value="' + esc(s.m) + '" placeholder="e.g. /events" aria-label="Text">') + '<button class="cbv-btn" data-rm="' + i + '" aria-label="Remove step ' + (i + 1) + '">✕</button></div>'; }).join(''); }
			draw();
			L.addEventListener('change', function (e) { var s = f.steps[+e.target.dataset.i]; if (!s) return; s[e.target.dataset.w] = e.target.value; s.n = ''; if (e.target.dataset.w === 't') { var o = stOpts(s.t); s.m = o && o[0] ? o[0][0] : ''; draw(); } });
			L.addEventListener('input', function (e) { if (e.target.dataset.w === 'm') { f.steps[+e.target.dataset.i].m = e.target.value; f.steps[+e.target.dataset.i].n = ''; } });
			L.addEventListener('click', function (e) { var b = e.target.closest('[data-rm]'); if (b) { f.steps.splice(+b.dataset.rm, 1); draw(); } });
			box.querySelector('#fn-add').addEventListener('click', function () { if (f.steps.length < 10) f.steps.push({ t: 'page', m: '', n: '' }); draw(); });
			var fin = function (j) { FN = j.rows || []; close(); var at = FN.map(function (x) { return x.id; }).indexOf(j.id); X.setQ({ gv: String(Math.max(0, at)), v: '' }); X.render(true); };
			box.querySelector('#fn-ok').addEventListener('click', function () { f.name = box.querySelector('#fn-n').value.trim(); f.days = +box.querySelector('#fn-d').value; f.steps = f.steps.filter(function (s) { return stOpts(s.t) || String(s.m).trim(); }).map(function (s) { return { t: s.t, m: s.m, n: stName(s) }; }); if (!f.name || f.steps.length < 2) { toast('Give it a name and at least two steps'); draw(); return; } api('funnels', { method: 'POST', body: { op: 'save', id: f.id, name: f.name, days: f.days, steps: f.steps } }).then(fin, function (e) { toast(e.message); }); });
			var del = box.querySelector('#fn-del'); if (del) del.addEventListener('click', function () { if (confirm('Delete the funnel “' + f.name + '”?')) api('funnels', { method: 'POST', body: { op: 'delete', id: f.id } }).then(fin, function (e) { toast(e.message); }); });
		});
	}

	/* ---------- conversions by stage and value ---------- */
	X.convTop = function () { return '<div data-cval><p class="mut">Reading forms and donations…</p></div><h3 class="cbv-h">Goals Reached</h3>'; };
	X.convAfter = function (main) {
		var b = $('[data-cval]', main); if (!b) return;
		ask('conversions').then(function (j) {
			var T = Object.keys(j.money || {}).map(function (k) { return ['Donated, ' + k, (k === 'USD' ? '$' : '') + nf(Math.round(j.money[k] * 100) / 100)]; }), un = function (c) { return c.verified === 0 || c.verified === false || /not.?verified|unverified/i.test(c.status || ''); }, nv = typeof j.unverified === 'number' ? j.unverified : (Array.isArray(j.unverified) ? j.unverified : j.list || []).filter(function (c) { return Array.isArray(j.unverified) || un(c); }).length, val = function (o) { return Object.keys(o || {}).map(function (k) { return (k === 'USD' ? '$' : k + ' ') + nf(Math.round(o[k] * 100) / 100); }).join(', ') || '–'; }, z = function (n) { return n ? nf(n) : '<span class="mut">–</span>'; };
			var TL = (j.rows || []).filter(function (r) { return r.tool; }), tools = TL.length ? '<h3 class="cbv-h">Page tools, not conversions</h3><div class="cbv-narrow">' + X.fullTable(['Tool', 'Times used'], TL.map(function (r) { return ['<span title="' + esc((r.raw || []).join(', ')) + '">' + esc(r.n) + '</span>', nf(r.used)]; })) + '</div><p class="mut">Calculators work something out on the page and send nothing to anybody. Which ones they are is set under <a href="' + esc(X.href('rules', {})) + '">Visit Classification</a>.</p>' : '';
			b.innerHTML = skipped() + X.tiles([['Confirmed conversions', nf(j.done)], ['Sessions with a confirmed conversion', pc(j.rate)]].concat(T, nv ? [['Gifts not verified', nf(nv), 'The page said the gift was complete; the payment system did not confirm it. Not in the totals.']] : [], j.refunded ? [['Gifts left out', nf(j.refunded), 'Given back, cancelled or never paid. Not in the totals.']] : [])) + '<h3 class="cbv-h">By form and stage</h3>' + X.fullTable(['Form', 'Shown', 'Began', 'Pressed Send', 'Confirmed', 'Not certain', 'Value'], (j.rows || []).filter(function (r) { return !r.tool; }).map(function (r) { return ['<span title="' + esc((r.raw || []).join(', ')) + '">' + esc(r.n) + '</span>', r.k === 'gift' && !r.viewed ? '<span class="mut">not measured yet</span>' : z(r.viewed), z(r.started), z(r.attempted), nf(r.done), z(r.unsure), val(r.value)]; }), { empty: 'No forms or donations in this range.' }) + tools +
				((j.list || []).length ? '<h3 class="cbv-h">Each conversion</h3>' + X.fullTable(['When', 'What', 'Amount', 'Source', 'First page', 'Confirmed by', ''], j.list.map(function (c) { return ['<a href="' + esc(X.href('activity', { day: X.ymd(c.t), f: '' })) + '">' + esc(X.fdm(c.t)) + '</a>', esc(c.n), c.amount == null ? '' : val((function () { var o = {}; o[c.currency] = c.amount; return o; })()), esc(c.src), esc(c.landing), un(c) ? '<b>Not verified</b>' : c.by === 'server' ? 'the server' : 'the page', moments([{ visit: c.visit, t: c.t, rec: c.rec }], 'Replay')]; }), { num: false, resp: true }) + '<p><button class="cbv-btn" data-cx>Export this list</button></p>' : '') + (j.duplicates ? '<p class="mut">' + (j.duplicates === 1 ? 'One repeat was' : nf(j.duplicates) + ' repeats were') + ' left out.</p>' : '') + '<p class="mut">“–” = none, or not measured then. ' + '</p>' + foot(j);
			var x = $('[data-cx]', b); if (x) x.addEventListener('click', function () { X.csv('conversions-' + st().site + '-' + X.rangeDays().join('-'), [['Time', 'Site', 'What', 'Amount', 'Currency', 'Status', 'Source', 'First page', 'Page', 'Device', 'Confirmed by']].concat(j.list.map(function (c) { return [X.fdt(c.t), c.s, c.n, c.amount == null ? '' : c.amount, c.currency || '', c.status, c.src, c.landing, c.path, c.device, un(c) ? 'not verified' : c.by]; }))); });
		}).catch(function (e) { b.innerHTML = '<p class="mut">Forms and donations by stage could not be read: ' + esc(e.message) + '</p>'; });
	};

	/* ================= reports the server counts ================= */
	/* cols: [heading, html(row), csv(row)] */
	function serverView(title, help, route, cols, opt) {
		opt = opt || {};
		return function () {
			return ask(route).catch(function (e) { return { err: e.message || 'Not available', rows: [] }; }).then(function (j) {
				var rows = j.rows || [], d = X.rangeDays();
				X.after(function (main) { X.onExport(main, function () { X.csv(route + '-' + st().site + '-' + d.join('-'), [cols.map(function (c) { return c[0]; })].concat(rows.map(function (r) { return cols.map(function (c) { var x = c[2](r); return x == null ? '' : x; }); }))); }); });
				return page(title, esc(X.rangeLabel()) + (j.total != null ? ' · ' + nf(j.total) + ' sessions' : ''), X.rangeSel() + X.filtersBtn() + X.exportBtn(), help,
					panel(skipped() + (j.err ? '<div class="cbv-empty"><b>This report could not be read.</b><br>' + esc(j.err) + '</div>' : rows.length ? (opt.top ? opt.top(j) : '') + X.fullTable(cols.map(function (c) { return c[0]; }), rows.map(function (r) { return cols.map(function (c) { return c[1](r); }); })) + (opt.end ? opt.end(j) : '') : none(opt.empty || 'Nothing was measured in this range for these filters.')) + (j.rows_total > rows.length ? '<p class="mut">The first ' + nf(rows.length) + ' of ' + nf(j.rows_total) + '.</p>' : '') + foot(j)));
			});
		};
	}
	function N(h, k) { return [h, function (r) { return r[k] == null ? '–' : nf(r[k]); }, function (r) { return r[k]; }]; }
	function P(h, k) { return [h, function (r) { return pc(r[k]); }, function (r) { return r[k]; }]; }
	function D(h, k) { return [h, function (r) { return r[k] == null ? '–' : sdur(r[k]); }, function (r) { return r[k] == null ? 'not measured' : Math.round(r[k] / 1000); }]; }
	/* the filter of a row: opens exactly the visits behind the number */
	function rowF(r, html, more) { if (!r.f) return html; var F = [r.f].concat(more || []); return '<a class="cbv-rowg" href="' + esc(X.href('content', { f: JSON.stringify(st().f.concat(F.filter(function (x) { return !st().f.some(function (f) { return f.k === x.k && f.v === x.v && f.op === x.op; }); }))), pg: 1 })) + '" title="See these visits">' + html + '</a>'; }
	function G(h, k, more) { return [h, function (r) { return r[k] == null ? '–' : r[k] ? rowF(r, nf(r[k]), more) : '0'; }, function (r) { return r[k]; }]; }
	V.content = serverView('Content Groups', 'Pages put together by subject, so holidays, events, giving and learning can be compared. One page can be in more than one group. Click a number to see its visits. The groups are under Settings → Visit Classification.', 'content', [
		['Group', function (r) { return '<details><summary><b>' + esc(r.n) + '</b> <span class="mut">' + nf(r.pages_count) + ' pages</span></summary>' + (r.pages || []).map(function (p) { return '<div>' + sp(p.path) + ' <span class="mut">' + nf(p.c) + ' views</span></div>'; }).join('') + '</details>'; }, function (r) { return r.n; }], G('Page views', 'views'), G('Sessions', 'sessions'), G('Visitors', 'visitors'), N('Visits that began here', 'landed'), D('Avg. active, whole visit', 'avg_active'), G('Conversions', 'conv', [{ k: 'oc', op: 'is', v: 'conv' }]), P('Conversion rate', 'conv_rate')], { end: function () {
		if (!st().f.some(function (f) { return f.k === 'cat'; })) return '';
		X.after(function (m) { var b = $('[data-cgs]', m); if (b) X.loadRange().then(function (all) {
			var vs = newest(X.applyF(all.visits)); if (!b.isConnected) return; vs.forEach(function (v) { X.VIS[v.id] = v; });
			b.innerHTML = '<h3 class="cbv-h">Sessions with these filters</h3><p class="mut">' + nf(vs.length) + ' sessions of ' + nf(X.visitorsOf(vs)) + ' visitors. <button class="cbv-btn" data-cgx>Export these sessions</button></p>' + sesList(vs);
			$('[data-cgx]', b).addEventListener('click', function () { X.csv('content-sessions-' + st().site + '-' + X.rangeDays().join('-'), vcsv(vs, ['Pages seen'], function (v) { return [v.p.map(function (p) { return X.purl(v, p); }).join('; ')]; })); });
		}).catch(function (e) { b.textContent = e.message; }); });
		return '<div data-cgs><p class="mut">Reading the sessions…</p></div>';
	} });
	var GR = { good: '✓ Good', fair: '~ Fair', poor: '✕ Slow' };
	function ms(k, h) { return [h, function (r) { var x = r[k]; return x == null ? '–' : k === 'cls' ? (x / 1000).toFixed(2) : x >= 1000 ? (x / 1000).toFixed(1) + ' s' : x + ' ms'; }, function (r) { return r[k] == null ? 'not measured' : k === 'cls' ? r[k] / 1000 : r[k]; }]; }
	var SPC = [N('Page loads', 'n'), ms('lcp', 'Main content (LCP)'), ms('inp', 'Answer to a tap (INP)'), ms('cls', 'Jumping (CLS)'), ms('ttfb', 'Server (TTFB)'), ms('ld', 'Fully loaded'), ['Grade', function (r) { return r.grade ? '<span class="cbv-badge g-' + r.grade + '">' + GR[r.grade] + '</span>' : '–'; }, function (r) { return r.grade || ''; }]];
	/* left after one page without doing anything, of the loads that were slow / not slow */
	function lvc(h, k) { return [h, function (r) { var l = r.leave || {}; return l[k + '_n'] ? pc(l[k]) + ' <span class="mut">of ' + nf(l[k + '_n']) + '</span>' : '–'; }, function (r) { var l = r.leave || {}; return l[k + '_n'] ? l[k] : ''; }]; }
	V.speed = serverView('Page Speed', 'How fast pages were for real visitors, measured in their browsers. Good: main content within 2.5 s, an answer to a tap within 200 ms, jumping under 0.1. The pages at the top are those where making them faster would help most visitors.', 'speed', [['Page', function (r) { return X.pageFmt('https://' + X.host(r.s) + r.path); }, function (r) { return 'https://' + X.host(r.s) + r.path; }]].concat(SPC, [['Slow loads', function (r) { return moments(r.at); }, function (r) { return (r.at || []).length; }], lvc('Left when slow', 'slow'), lvc('Left when fast', 'fast')]), {
		empty: 'Page speed is measured from version 4.0 on.',
		top: function (j) { var a = j.all || {}; return X.tiles(SPC.map(function (c) { return [c[0], c[1](a)]; })) + (j.leave && j.leave.slow_n && j.leave.fast_n ? '<p>Left after one page without doing anything: <b>' + pc(j.leave.slow) + '</b> of ' + nf(j.leave.slow_n) + ' slow loads, <b>' + pc(j.leave.fast) + '</b> of ' + nf(j.leave.fast_n) + ' others. <span class="mut">The two happen together; that is not proof that the one causes the other.</span></p>' : ''); },
		end: function (j) { var NM = { device: 'Device', browser: 'Browser', country: 'Country', network: 'Connection' }; return Object.keys(j.by || {}).filter(function (k) { return j.by[k].length; }).map(function (k) { return '<h3 class="cbv-h">' + NM[k] + '</h3>' + X.fullTable([NM[k]].concat(SPC.map(function (c) { return c[0]; })), j.by[k].slice(0, 15).map(function (r) { return [esc(r.k)].concat(SPC.map(function (c) { return c[1](r); })); })); }).join(''); } });
	V.terms = serverView('Site Search', 'What people typed into the search box on the website. Searches that look like an email address, a phone number or a card number are never shown.', 'search-terms', [
		['Search', function (r) { return '<b>' + esc(r.term) + '</b>' + (st().site === 'all' || /,/.test(st().site) ? ' <span class="mut">' + esc(X.shortSite(r.s)) + '</span>' : ''); }, function (r) { return r.term; }], N('Searches', 'searches'), N('Sessions', 'sessions'), ['Found today', function (r) { return r.found == null ? '–' : r.found ? nf(r.found) : '<b class="cbv-red">nothing</b>'; }, function (r) { return r.found; }], N('Left right after', 'left'), P('Left right after, %', 'left_rate'), ['Went to', function (r) { return (r.next || []).slice(0, 3).map(function (n) { return esc(n.path); }).join('<br>') || '–'; }, function (r) { return (r.next || []).map(function (n) { return n.path; }).join('; '); }], ['Last', function (r) { return esc(X.fdm(r.last)); }, function (r) { return X.fdt(r.last); }]], { empty: 'No searches on the website in this range.' });
	/* how each page was used: from the measures of single page views, which come only with a full list */
	V.engagement = function () {
		var d = X.rangeDays(), cut = X.ymdAdd(d[1], -91), from = d[0] < cut ? cut : d[0];
		return X.loadFull({ site: st().site, from: from, to: d[1] }).then(function (all) {
			var vs = X.applyF(all.visits), M = {}, n = 0, seen = 0;
			vs.forEach(function (v) { X.VIS[v.id] = v; var c = X.sureConv(v); (v.m && v.m.pages || []).forEach(function (p, i, L) { n++; var k = 'https://' + X.host(v.s) + p[2], o = M[k] = M[k] || { n: 0, en: 0, vi: 0, dp: 0, b: 0, p: 0, x: 0, end: 0, last: 0, cv: 0, s: {} }; o.n++; o.en += p[5]; o.vi += p[6]; o.dp += p[8]; if (p[5] < 10000) o.b++; else if (p[5] >= 45000 && p[8] >= 60) o.x++; else o.p++; if (p[8] >= 95) o.end++; if (i === L.length - 1) o.last++; if (!o.s[v.id]) { o.s[v.id] = 1; if (c) o.cv++; } }); });
			vs.forEach(function (v) { if (v.m) seen++; });
			var K = Object.keys(M).sort(function (a, b) { return M[b].n - M[a].n; });
			X.after(function (main) { X.onExport(main, function () { X.csv('engagement-' + st().site + '-' + from + '-' + d[1], [['Page', 'Measured views', 'Sessions', 'Avg active seconds', 'Avg seconds on screen', 'Avg depth (%)', 'Brief', 'Partial', 'Extended', 'Reached the end', 'Last page of the visit', 'Sessions with a conversion']].concat(K.map(function (k) { var o = M[k]; return [k, o.n, Object.keys(o.s).length, Math.round(o.en / o.n / 1000), Math.round(o.vi / o.n / 1000), Math.round(o.dp / o.n), o.b, o.p, o.x, o.end, o.last, o.cv]; }))); }); });
			return page('Content Engagement', esc(X.rangeLabel()) + ' · ' + nf(n) + ' measured page views', X.rangeSel() + X.filtersBtn() + X.exportBtn(), 'How each page was really used. Active = the page was in front and there was input in the last half minute. Brief: under 10 seconds. Extended: 45 seconds or more and at least 60% of the way down. Being on screen is not proof of reading.',
				panel(n ? '<p class="mut">Known for ' + nf(seen) + ' of ' + nf(vs.length) + ' sessions.</p>' + X.fullTable(['Page', 'Measured views', 'Avg. active', 'Avg. on screen', 'Avg. depth', 'Brief', 'Partial', 'Extended', 'Reached the end', 'Last page', 'With a conversion'], K.map(function (k) { var o = M[k]; return [X.pageFmt(k), nf(o.n), sdur(o.en / o.n), sdur(o.vi / o.n), Math.round(o.dp / o.n) + '%', pct(o.b, o.n), pct(o.p, o.n), pct(o.x, o.n), pct(o.end, o.n), nf(o.last), nf(o.cv)]; })) : none('Active time on each page is measured from version 4.0 on.')));
		});
	};

	/* ---------- AI assistants beside Google and the other search engines ---------- */
	X.saiBefore = function (box) {
		if (!box) return;
		ask('search-ai').then(function (j) {
			if (!box.isConnected || !j.compared || !(j.rows || []).some(function (r) { return r.before; })) return;
			var F = [['Sessions', 'sessions', nf], ['Visitors', 'visitors', nf], ['Converted', 'conv_rate', function (x) { return x + '%'; }]];
			box.innerHTML = '<h3 class="cbv-h">Now and before</h3><p class="mut">Before = ' + esc(X.dayLabel(j.compared.from) + ' – ' + X.dayLabel(j.compared.to)) + (j.note ? '. ' + esc(j.note) : '') + '</p>' + X.fullTable([''].concat([].concat.apply([], F.map(function (f) { return [f[0], 'Before']; }))), j.rows.map(function (r) { return ['<a class="cbv-rowg" href="' + esc(X.href('activity', { f: JSON.stringify(st().f.concat([r.f])) })) + '">' + esc(r.n) + '</a>'].concat([].concat.apply([], F.map(function (f) { return [r.now, r.before].map(function (o) { return o && o[f[1]] != null ? f[2](o[f[1]]) : '–'; }); }))); }));
		}, function () {});
	};
	V['ai-search'] = X.rangeView('AI & Search Compared', 'Visitors sent by AI assistants (ChatGPT, Claude, Gemini, Perplexity, Copilot…) beside those from Google and from other search engines. With few visits the shares jump around; look at a longer range. Paid ads are not in it.', function (vs) {
		var G = [['ai', 'AI assistants', {}], ['g', 'Google', {}], ['o', 'Other search', {}]], L = { ai: [], g: [], o: [] };
		vs.forEach(function (v) { var c = v._src.ch; if (c === 'ai') L.ai.push(v); else if (c === 'search') (/^google/i.test(v._src.name) ? L.g : L.o).push(v); });
		var per = function (a, fn) { return a.length ? a.filter(fn).length / a.length * 100 : null; }, pf = function (x) { return x == null ? '–' : (Math.round(x * 10) / 10) + '%'; };
		var R = [['Sessions', function (a) { return a.length; }, nf], ['Visitors', X.visitorsOf, nf], ['Returning visitors’ sessions', function (a) { return per(a, function (v) { return !v.nw; }); }, pf], ['Pages in a session', function (a) { return a.length ? a.reduce(function (t, v) { return t + v.n; }, 0) / a.length : null; }, function (x) { return x == null ? '–' : (Math.round(x * 10) / 10).toFixed(1); }],
			['Avg. active time (measured sessions)', function (a) { var m = a.filter(function (v) { return v._en != null; }); return m.length ? X.mean(m.map(function (v) { return v._en; })) : null; }, function (x) { return x == null ? 'not measured' : sdur(x); }], ['Measured sessions', function (a) { return a.filter(function (v) { return v._en != null; }).length; }, nf], ['Converted', function (a) { return per(a, X.sureConv); }, pf], ['Ended with something useful', function (a) { var m = a.filter(function (v) { return v.oc; }); return per(m, function (v) { return /^(conv|action|info)$/.test(v.oc.k); }); }, pf]];
		var tot = L.ai.length + L.g.length + L.o.length, land = function (a) { return X.count(a, function (v) { return v._entry ? X.pkey(v, v._entry) : null; }); };
		var names = X.count(L.ai, function (v) { return v._src.name; });
		return { after: function (m) { X.saiBefore($('[data-sai]', m)); }, html: X.fullTable([''].concat(G.map(function (g) { return g[1]; })), R.map(function (r) { return [esc(r[0])].concat(G.map(function (g) { return r[2](r[1](L[g[0]])); })); }), { empty: '' }) + (tot ? '' : '<p class="mut">No visits from search or AI in this range.</p>') + (L.ai.length && L.ai.length < 30 ? '<p class="cbv-cnote">Only ' + L.ai.length + ' sessions came from AI assistants, too few for a firm comparison.</p>' : '') +
			'<div data-sai></div>' + (names.length ? '<h3 class="cbv-h">Which assistant</h3>' + X.fullTable(['Assistant', 'Sessions'], names.map(function (x) { return ['<a class="cbv-rowg" href="' + esc(X.href('activity', sel('srcn', x[0]))) + '">' + esc(x[0]) + '</a>', nf(x[1])]; })) : '') + G.map(function (g) { var a = land(L[g[0]]); return a.length ? '<h3 class="cbv-h">First pages: ' + g[1] + '</h3>' + X.fullTable(['First page', 'Sessions', '%'], a.slice(0, 15).map(function (x) { return [X.pageFmt(x[0]), nf(x[1]), pct(x[1], L[g[0]].length)]; })) : ''; }).join(''),
			csv: [[''].concat(G.map(function (g) { return g[1]; }))].concat(R.map(function (r) { return [r[0]].concat(G.map(function (g) { return r[2](r[1](L[g[0]])); })); }), [['']], [['First page', 'From', 'Sessions']], [].concat.apply([], G.map(function (g) { return land(L[g[0]]).map(function (x) { return [x[0], g[1], x[1]]; }); }))) };
	});

	/* ---------- compare periods, also Jewish dates ---------- */
	V.compare = function () {
		var R = X.rangeDays(), q = st().q, p = q.cf && q.ct ? [q.cf, q.ct] : X.compareDays(R) || [X.ymdAdd(R[0], -(Math.round((new Date(R[1]) - new Date(R[0])) / 864e5) + 1)), X.ymdAdd(R[0], -1)];
		return Promise.all([X.loadRange(), p[1] >= X.FIRST ? X.load({ site: st().site, from: p[0] < X.FIRST ? X.FIRST : p[0], to: p[1] }) : Promise.resolve(null), api('quiet').catch(function () { return null; })]).then(function (r) {
			var A = X.applyF(r[0].visits), B = r[1] ? X.applyF(r[1].visits) : null, half = R[1] === X.today() && X.ymdAdd(R[1], 0) !== p[1], H = (r[2] && r[2].ranges) || [];
			if (B && half) { var tod = function (t) { return X.fdt(t).slice(-8); }, nw = tod(Date.now()); B = B.filter(function (v) { return X.ymd(v.t0) !== p[1] || tod(v.t0) <= nw; }); }
			var num = function (vs) { var m = vs.filter(function (v) { return v._en != null; }); return [vs.reduce(function (a, v) { return a + v.n; }, 0), vs.length, X.visitorsOf(vs), vs.filter(function (v) { return v.nw; }).length, m.length ? X.mean(m.map(function (v) { return v._en; })) : null, vs.filter(X.sureConv).length]; };
			var a = num(A), b = B ? num(B) : null, T = ['Page views', 'Sessions', 'Visitors', 'Sessions of new visitors', 'Avg. active time', 'Conversions'], lab = function (x) { return X.wdLabel(x[0]) + ' – ' + X.wdLabel(x[1]); };
			var both = function (get, h, f) { var o = {}; X.count(A, get).forEach(function (x) { o[x[0]] = [x[1], 0]; }); X.count(B || [], get).forEach(function (x) { (o[x[0]] = o[x[0]] || [0, 0])[1] = x[1]; }); var L = Object.keys(o).sort(function (x, y) { return Math.abs(o[y][0] - o[y][1]) - Math.abs(o[x][0] - o[x][1]); }); return '<h3 class="cbv-h">' + h + '</h3>' + X.fullTable([h, 'Now', 'Then', 'Change'], L.slice(0, 200).map(function (k) { return [f(k), nf(o[k][0]), nf(o[k][1]), X.delta(o[k][0], o[k][1])]; })); };
			X.after(function (main) {
				X.onExport(main, function () { X.csv('compare-' + st().site + '-' + R.join('-'), [['', lab(R), lab(p)]].concat(T.map(function (t, i) { return [t, i === 4 ? (a[4] == null ? 'not measured' : Math.round(a[4] / 1000) + ' s') : a[i], !b ? 'no numbers' : i === 4 ? (b[4] == null ? 'not measured' : Math.round(b[4] / 1000) + ' s') : b[i]]; }))); });
				$$('[data-p]', main).forEach(function (x) { x.addEventListener('change', function () { var f = $('[data-p="0"]', main).value, t = $('[data-p="1"]', main).value; if (f && t) X.setQ({ cp: 'custom', cf: f < t ? f : t, ct: f < t ? t : f }); }); });
				var hs = $('[data-heb]', main); if (hs) hs.addEventListener('change', function () { var x = H[+hs.value]; if (x) X.setQ({ r: 'custom', from: x[2], to: x[3] > X.today() ? X.today() : x[3], cp: 'custom', cf: x[4], ct: x[5] }); });
			});
			return page('Compare Periods', esc(lab(R)) + ' with ' + esc(lab(p)), X.rangeSel() + '<label class="cbv-cps">with <input type="date" class="cbv-in" data-p="0" value="' + p[0] + '" aria-label="Compare from"> <input type="date" class="cbv-in" data-p="1" value="' + p[1] + '" aria-label="Compare to"></label>' + (H.length ? '<select class="cbv-sel" data-heb aria-label="Jewish calendar"><option value="">Same time in the Jewish year…</option>' + H.map(function (x, i) { return '<option value="' + i + '">' + esc(x[1]) + '</option>'; }).join('') + '</select>' : '') + X.filtersBtn() + X.exportBtn(),
				'Any two periods side by side. “Same time in the Jewish year” compares a season with the same Hebrew dates a year earlier (Chanukah with Chanukah), which the civil calendar cannot do.',
				panel((b && half ? '<p class="mut">Today is not over, so the other period is counted up to the same time of its last day.</p>' : '') + (b ? (p[0] < X.FIRST ? '<p class="mut">Our numbers start ' + esc(X.dayLabel(X.FIRST)) + ', so the earlier period is not complete.</p>' : '') : '<p class="mut">There are no numbers for ' + esc(lab(p)) + ': they start on ' + esc(X.dayLabel(X.FIRST)) + '.</p>') + X.fullTable(['', lab(R), lab(p), 'Change'], T.map(function (t, i) { var f = function (x) { return x == null ? '–' : i === 4 ? sdur(x) : nf(x); }; return [esc(t), f(a[i]), b ? f(b[i]) : '–', b ? X.delta(a[i], b[i]) : '']; })) + (b ? both(function (v) { return X.CH[v._src.ch]; }, 'Source (sessions)', esc) + both(function (v) { return v.p.map(function (x) { return X.pkey(v, x); }); }, 'Page (views)', X.pageFmt) : '')));
		});
	};

	/* ================= settings screens ================= */
	V.display = function () {
		var p = function (k, d) { return X.pref(k, d); }, S = function (k, d, L) { return '<select class="cbv-sel" data-pf="' + k + '" data-def="' + d + '">' + L.map(function (x) { return '<option value="' + x[0] + '"' + (String(p(k, d)) === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select>'; };
		X.after(function (m) {
			m.addEventListener('change', function (e) { var k = e.target.dataset.pf; if (!k) return; var v = e.target.type === 'checkbox' ? (e.target.checked ? 1 : null) : e.target.value === e.target.dataset.def ? null : e.target.value; X.setPref(k, v); if (k === 'theme') X.theme(); toast('Saved'); X.render(true); });
			m.addEventListener('click', function (e) { var b = e.target.closest('[data-fx]'); if (!b) return; var L = X.favs(); L.splice(+b.dataset.fx, 1); try { localStorage.setItem('cbv_fav', JSON.stringify(L)); } catch (x) {} X.favRail(); X.render(true); });
		});
		var F = X.favs();
		return Promise.resolve(page('Display & Shortcuts', 'Kept on this device', '', '', X.card('How it looks', '<dl class="cbv-kv wide"><dt>Colors</dt><dd>' + S('theme', 'auto', [['auto', 'As on this device'], ['light', 'Light'], ['dark', 'Dark']]) + (C.inAdmin ? ' <span class="mut">Dark is only for the app itself, not inside WordPress.</span>' : '') + '</dd><dt>Dates</dt><dd>' + S('df', 'dmy', [['dmy', '31 Dec'], ['mdy', 'Dec 31']]) + '</dd><dt>Clock</dt><dd>' + S('tf', '24', [['24', '14:05'], ['12', '2:05 PM']]) + '</dd><dt>Visitor Activity</dt><dd>' + S('cards', 'detail', [['detail', 'Detailed blocks'], ['compact', 'Compact blocks']]) + '</dd><dt></dt><dd><label class="chk"><input type="checkbox" data-pf="autoexp"' + (p('autoexp') ? ' checked' : '') + '> Open the steps of the newest visit by itself</label></dd><dt>Overview</dt><dd><a href="' + esc(X.href('summary')) + '">Open the Overview</a> and press Arrange</dd></dl><p class="mut">Exports always use 5 Mar 2027 14:05:09, so spreadsheets stay the same.</p>') +
			X.card('Favorites', F.length ? F.map(function (x, i) { return '<div class="cbv-favl"><a href="' + esc(x.h) + '">' + esc(x.n) + '</a><button class="cbv-btn" data-fx="' + i + '">Remove</button></div>'; }).join('') : '<p class="mut">None yet. Press the star next to a report’s title.</p>') +
			X.card('Keys', X.fullTable(['Key', 'What it does'], KEYS.map(function (k) { return ['<kbd>' + esc(k[0]) + '</kbd>', esc(k[1])]; }), { num: false }))));
	};
	/* Visit Classification: the rules of kinds of visits, purposes, success points, actions, content groups */
	var RT = { page: 'page address contains', cat: 'page is in the group', land: 'first page contains', click: 'link clicked contains', event: 'this happened', form: 'form begun, name contains', conv: 'form or gift confirmed', copy: 'copied', el: 'part on screen', search: 'searched for', read: 'long active time on a page of the group', pages: 'several pages of the group (group|number)' };
	var REJ = [];
	var FORMS = [], FTN = { registration: 'Registration', form: 'Other form' };
	V.rules = function () {
		var CH0 = [];
		return api('intel-config').then(function (j) { CH0 = j.changed || []; FORMS = j.forms || []; return j.config; }, function () { return null; }).then(function (c) {
			var help = 'The rules behind Human / Automated, purposes and outcomes. A changed rule is used for older visits too, the next time they are shown.';
			if (!c) return page('Visit Classification', '', '', help, panel(none('The rules cannot be read on this server yet.')));
			var N = [['human_ms', 'A person’s visit: active for at least', 's'], ['human_acts', '… with at least this many taps, moves, scrolls or keys', ''], ['brief_ms', 'A brief visit: on screen for at least', 's'], ['read_ms', 'Extended engagement with a page: active for at least', 's'], ['info_ms', 'An answer counts as viewed after', 's'], ['days', 'Keep attention details for (days)', ''], ['repeat', 'Repeated trouble = the same page loaded again, or the same form refused, in one visit at least (times)', '']].filter(function (x) { return c[x[0]] != null; });
			var B = [['cloud_auto', 'No input from a cloud computer = likely automated'], ['place_auto', 'Places that are left out' + (X.skipTxt ? ' (' + X.skipTxt + ')' : '') + ' = likely automated, unless they gave, wrote or clicked to call'], ['join_likely', 'Join older visits across your sites by address, device and time']].filter(function (x) { return c[x[0]] != null; });
			var lines = function (a) { return (a || []).join('\n'); }, G = c.cats || [], P = c.purposes || [], S = c.points || [], A = c.actions || [], TT = c.tools, FT = c.form_types; X.cfgIn(c);
			var opts = function (o, v) { return Object.keys(o).map(function (k) { return '<option value="' + k + '"' + (k === v ? ' selected' : '') + '>' + o[k] + '</option>'; }).join(''); };
			X.after(function (m) {
				var send = function () {
					var b = {}; N.forEach(function (x) { b[x[0]] = Math.round(+$('[data-c="' + x[0] + '"]', m).value * (x[2] ? 1000 : 1)); }); B.forEach(function (x) { b[x[0]] = $('[data-c="' + x[0] + '"]', m).checked ? 1 : 0; });
					['search', 'search_hide'].forEach(function (k) { var t = $('[data-c="' + k + '"]', m); if (t) b[k] = t.value.split(/[\n,]/).map(function (x) { return x.trim(); }).filter(Boolean); });
					b.cats = G.map(function (g0, i) { return Object.assign({}, g0, { n: $('[data-gn="' + i + '"]', m).value.trim(), m: $('[data-gm="' + i + '"]', m).value.split('\n').map(function (x) { return x.trim(); }).filter(Boolean) }); }).filter(function (x) { return x.n; });
					b.purposes = P.map(function (p, i) { return Object.assign({}, p, { n: $('[data-pn="' + i + '"]', m).value.trim(), r: $('[data-pr="' + i + '"]', m).value.split('\n').map(function (l) { var x = l.split('=').map(function (y) { return y.trim(); }); return RT[x[0]] ? [x[0], x.slice(1, -1).join('='), +x[x.length - 1] || 1] : null; }).filter(Boolean) }); }).filter(function (x) { return x.n; });
					b.points = S.map(function (p, i) { return Object.assign({}, p, { n: $('[data-sn="' + i + '"]', m).value.trim(), t: $('[data-st="' + i + '"]', m).value, m: $('[data-sm="' + i + '"]', m).value.trim(), s: $('[data-st="' + i + '"]', m).value === 'sel' ? $('[data-ss="' + i + '"]', m).value : '' }); }).filter(function (x) { return x.n && x.m; });
					b.actions = A.map(function (a, i) { return Object.assign({}, a, { on: $('[data-ao="' + i + '"]', m).checked ? 1 : 0 }); });
					['reg_words', 'reg_not'].forEach(function (k) { var t = $('[data-c="' + k + '"]', m); if (t) b[k] = t.value.split(/[\n,|]/).map(function (x) { return x.trim(); }).filter(Boolean).join('|'); });
					if (FT) { b.form_types = Object.assign({}, FT); FORMS.forEach(function (x, i) { var y = $('[data-ft="' + i + '"]', m).value; if (y) b.form_types[x.k] = y; else delete b.form_types[x.k]; }); }
					if (TT) b.tools = TT.map(function (x, i) { return Object.assign({}, x, { n: $('[data-tn="' + i + '"]', m).value.trim(), m: $('[data-tm="' + i + '"]', m).value.trim() }); }).filter(function (x) { return x.n && x.m; });
					return b;
				};
				m.addEventListener('change', function (e) { if (e.target.dataset.st) $('[data-ss="' + e.target.dataset.st + '"]', m).hidden = e.target.value !== 'sel'; });
				m.addEventListener('click', function (e) {
					var b = e.target.closest('[data-r]'); if (!b) return; var k = b.dataset.r;
					if (k === 'save') { b.disabled = true; api('intel-config', { method: 'POST', body: send() }).then(function (j2) { X.dropSaved(); var no = [].concat.apply([], Object.keys(j2.rejected || {}).map(function (k2) { return [].concat(j2.rejected[k2]).map(function (x) { return typeof x === 'string' ? x : (x.n ? x.n + ': ' : '') + (x.m || JSON.stringify(x)); }); })); REJ = no; toast(no.length ? 'Saved, except what could not be used' : 'Saved. Reports use the new rules from now on.'); X.render(true); }, function (x) { toast(x.message); b.disabled = false; }); }
					else if (k === 'reset') { if (confirm('Put all rules back as they came?')) api('intel-config', { method: 'POST', body: CH0.reduce(function (o, k2) { o[k2] = null; return o; }, {}) }).then(function () { X.dropSaved(); X.render(true); }, function (x) { toast(x.message); }); }
					else if (k === 'tool') { var c3 = send(); c3.tools.unshift({ k: 't' + Date.now().toString(36), n: 'New page tool', m: 'my-calculator' }); api('intel-config', { method: 'POST', body: c3 }).then(function () { X.render(true); }, function (x) { toast(x.message); }); }
					else { CATS = null; var c2 = send(); (k === 'cat' ? c2.cats : k === 'pur' ? c2.purposes : c2.points).push(k === 'cat' ? { k: 'c' + Date.now().toString(36), n: 'New group', m: [] } : k === 'pur' ? { k: 'p' + Date.now().toString(36), n: 'New purpose', r: [['page', '/', 2]] } : { k: 's' + Date.now().toString(36), n: 'New success point', t: 'url', m: '/example/' }); api('intel-config', { method: 'POST', body: c2 }).then(function () { X.render(true); }, function (x) { toast(x.message); }); }
				});
			});
			var save = '<p><button class="cbv-btn pri" data-r="save">Save</button> <button class="cbv-btn" data-r="reset">Restore the usual rules</button></p>';
			return page('Visit Classification', 'For everyone who uses Chabad Stats', '', help, '<div class="cbv-form cbv-rules">' + (REJ.length ? '<p class="cbv-cnote">Could not be used and was not saved: <b>' + esc(REJ.splice(0).join('; ')) + '</b></p>' : '') + X.card('Kinds of visits', N.map(function (x) { return '<p><label>' + esc(x[1]) + ' <input class="cbv-in num" type="number" min="0" step="any" data-c="' + x[0] + '" value="' + (x[2] ? c[x[0]] / 1000 : c[x[0]]) + '"> ' + (x[2] ? 'seconds' : '') + '</label></p>'; }).join('') + B.map(function (x) { return '<p><label class="chk"><input type="checkbox" data-c="' + x[0] + '"' + (+c[x[0]] ? ' checked' : '') + '> ' + esc(x[1]) + '</label></p>'; }).join('')) +
				X.card('Purposes', '<p class="mut">One rule on each line: kind = text = weight. A weight of 5 or more alone gives High confidence. Kinds: ' + Object.keys(RT).map(function (k) { return '<b>' + k + '</b> (' + RT[k] + ')'; }).join(', ') + '.</p>' + P.map(function (p, i) { return '<details><summary>' + esc(p.n) + ' <span class="mut">' + (p.r || []).length + ' rules</span></summary><input class="cbv-in" data-pn="' + i + '" value="' + esc(p.n) + '" aria-label="Name"><textarea class="cbv-in" rows="5" data-pr="' + i + '" aria-label="Rules" spellcheck="false">' + esc((p.r || []).map(function (r) { return r.join(' = '); }).join('\n')) + '</textarea></details>'; }).join('') + '<p><button class="cbv-btn" data-r="pur">Add a purpose</button></p>') +
				X.card('Success points', '<p class="mut">Pages or parts of pages that answer a question by being on screen. A part is named by its id, by <b>data-cbs-success="name"</b> on it (write that name), or by a CSS selector such as <b>.contact .phone</b>, which counts from the day it is saved. Seen is not proof that the answer was found, and the reports say so.</p>' + S.map(function (p, i) { return '<div class="cbv-row3"><input class="cbv-in" data-sn="' + i + '" value="' + esc(p.n) + '" aria-label="Name"><select class="cbv-sel" data-st="' + i + '" aria-label="Kind">' + opts({ url: 'page address contains', el: 'part of a page (its id or name)', sel: 'part of a page (CSS selector)' }, p.t) + '</select><select class="cbv-sel" data-ss="' + i + '" aria-label="Website"' + (p.t === 'sel' ? '' : ' hidden') + '><option value="">all websites</option>' + C.sites.map(function (x) { return '<option value="' + x.k + '"' + (p.s === x.k ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }).join('') + '</select><input class="cbv-in" data-sm="' + i + '" value="' + esc(p.m) + '" aria-label="Text"></div>'; }).join('') + '<p><button class="cbv-btn" data-r="pt">Add a success point</button></p>') +
				X.card('Actions that count', A.map(function (a, i) { return '<label class="chk"><input type="checkbox" data-ao="' + i + '"' + (+a.on ? ' checked' : '') + '> ' + esc(a.n.charAt(0).toUpperCase() + a.n.slice(1)) + '</label>'; }).join('')) +
				(TT ? X.card('Page tools', '<p class="mut">Calculators and the like: they look like a form but send nothing to anybody, so using one is never a conversion. Write a piece of the form’s name; <b>|</b> between several. The first line that fits gives the name. Empty a line to remove it.</p>' + TT.map(function (x, i) { return '<div class="cbv-row3"><input class="cbv-in" data-tn="' + i + '" value="' + esc(x.n) + '" aria-label="Name of the tool"><input class="cbv-in" data-tm="' + i + '" value="' + esc(x.m) + '" aria-label="The form’s name contains" spellcheck="false"></div>'; }).join('') + '<p><button class="cbv-btn" data-r="tool">Add a page tool</button></p>') : '') +
				(FT ? X.card('Forms', '<p class="mut">What each form on record is. A registration is counted as “Registration Completed”, every other one as “Form Sent”. Automatic goes by the words below and by the page.</p>' + (FORMS.length ? FORMS.map(function (x, i) { return '<div class="cbv-row3"><label for="ft-' + i + '" title="' + esc(x.k) + '"><b>' + esc(x.n) + '</b> <span class="mut">' + esc(X.host(x.s).replace(/^www\./, '') + (x.path || '')) + '</span></label><select class="cbv-sel" id="ft-' + i + '" data-ft="' + i + '">' + opts({ '': 'Automatic' + (x.own ? '' : ': ' + (FTN[x.type] || x.type)), registration: FTN.registration, form: FTN.form }, x.own ? FT[x.k] : '') + '</select></div>'; }).join('') : '<p class="mut">No form was used yet.</p>') +
					'<label>Words that make a form a registration <span class="mut">(in its name or the address of its page; commas between)</span></label><textarea class="cbv-in" rows="3" data-c="reg_words">' + esc(String(c.reg_words || '').split('|').join(', ')) + '</textarea><label>Never a registration when the name has</label><textarea class="cbv-in" rows="3" data-c="reg_not">' + esc(String(c.reg_not || '').split('|').join(', ')) + '</textarea>') : '') +
				X.card('Content groups', '<p class="mut">One piece of an address on each line. <b>=/page/</b> means exactly that page; <b>wp:Name</b> a WordPress category or section.</p>' + G.map(function (x, i) { return '<details><summary>' + esc(x.n) + ' <span class="mut">' + (x.m || []).length + ' lines</span></summary><input class="cbv-in" data-gn="' + i + '" value="' + esc(x.n) + '" aria-label="Name"><textarea class="cbv-in" rows="5" data-gm="' + i + '" aria-label="Addresses" spellcheck="false">' + esc(lines(x.m)) + '</textarea></details>'; }).join('') + '<p><button class="cbv-btn" data-r="cat">Add a group</button></p>') +
				(c.search ? X.card('Site search', '<label>Words in the address that carry a search</label><input class="cbv-in" data-c="search" value="' + esc(c.search.join(', ')) + '"><label>Never list searches that contain (commas between)</label><input class="cbv-in" data-c="search_hide" value="' + esc((c.search_hide || []).join(', ')) + '">') : '') + save + '</div>');
		});
	};
	var HI = { ok: ['✓', 'Good'], warn: ['!', 'Look at this'], bad: ['✕', 'Problem'] };
	V.health = function () {
		return api('health').then(function (j) {
			var L = j.checks || [], bad = L.filter(function (x) { return x.ok !== 'ok'; }).length, tm = null;
			X.after(function (m) {
				var b = $('#ht-go', m), box = $('#ht-out', m); if (!b) return;
				b.addEventListener('click', function () {
					var s = $('#ht-s', m).value, t0 = Date.now(), n = 0; clearInterval(tm); box.innerHTML = '<p class="mut">Open <a href="https://' + esc(X.host(s)) + '/" target="_blank" rel="noopener noreferrer">' + esc(X.host(s)) + '</a> in a private window, scroll a little and stay ten seconds. This page checks by itself.</p><div></div>';
					var look = function () { if (!box.isConnected || ++n > 60) { clearInterval(tm); return; } api('health/test?site=' + s + '&since=' + (t0 - 3000)).then(function (r) { box.lastChild.innerHTML = (r.steps || []).map(function (x) { return '<div class="cbv-hc ' + (x[1] ? 'ok' : 'wait') + '"><i>' + (x[1] ? '✓' : '…') + '</i><b>' + esc(x[0]) + '</b><span>' + (x[1] ? 'arrived' : 'waiting') + '</span></div>'; }).join('') + (r.note ? '<p class="mut">' + esc(r.note) + '</p>' : ''); if ((r.steps || []).every(function (x) { return x[1]; })) { clearInterval(tm); toast('Everything arrived'); } }).catch(function () {}); };
					look(); tm = setInterval(look, 4000);
				});
			});
			return page('Tracking Health', bad ? bad + ' thing' + (bad === 1 ? '' : 's') + ' to look at' : 'Everything is working', '', 'Is everything being recorded, kept and sent as it should?', X.card('Checks', L.map(function (x) { var h = HI[x.ok] || HI.warn; return '<div class="cbv-hc ' + esc(x.ok) + '"><i title="' + h[1] + '" aria-label="' + h[1] + '">' + h[0] + '</i><b>' + esc(x.n) + '</b><span>' + esc(x.x) + (x['do'] ? '<br><em>' + esc(x['do']) + '</em>' : '') + '</span></div>'; }).join('')) +
				X.card('Test visit', '<p class="mut" style="margin-top:0">See with your own eyes that a visit arrives.</p><select class="cbv-sel" id="ht-s" aria-label="Website">' + C.sites.map(function (s) { return '<option value="' + s.k + '">' + esc(s.name) + '</option>'; }).join('') + '</select> <button class="cbv-btn pri" id="ht-go">Start</button><div id="ht-out"></div>') +
				((j.sites || []).length ? X.card('Websites', X.fullTable(['Website', 'Last heard from', 'Page views, 24 hours', 'Visits, 24 hours', 'Recordings, 24 hours'], j.sites.map(function (s) { return [esc(s.name), s.last ? esc(X.fday(s.last)) : 'never', nf(s.views24), nf(s.visits24), nf(s.rec24)]; }))) : ''));
		}, function (e) { return page('Tracking Health', '', '', '', panel('<div class="cbv-empty"><b>Not available yet.</b><br>The health check is not installed on this server.</div>')); });
	};
	/* ---------- AI: optional, off until somebody turns it on ---------- */
	var REPN = { compare: ['Compare Periods', 'compare'], 'search-ai': ['AI & Search Compared', 'ai-search'], area: ['Local and out of area', 'summary'], purposes: ['Session Purposes', 'purposes'], exits: ['Successful Exits', 'okexits'], content: ['Content Groups', 'content'], conversions: ['Conversions', 'goals'], issues: ['Website Issues', 'issues'], speed: ['Page Speed', 'speed'], sources: ['Conversions by source', 'goals'], engagement: ['Engagement by device and page', 'engagement'] };
	var usd = function (x) { x = +x || 0; return '$' + (x && x < .1 ? x.toFixed(4) : x.toFixed(2)); };
	function aiBody(op, more) { var d = X.rangeDays(), s = st(); return Object.assign({ op: op, site: s.site === 'all' ? '' : s.site, from: d[0], to: d[1], f: s.f.length ? JSON.stringify(s.f) : '' }, more || {}); }
	/* one answer: every point with the report it is from; a number that is in no report is marked, never passed over */
	function aiAnswer(r) {
		if (!r || r.none) return '<p class="mut">No answer is kept for this yet.</p>';
		var pts = (r.points || []).map(function (p) { var n = REPN[p.report]; return '<li>' + esc(p.text) + (p.sure === 0 ? ' <span class="cbv-badge g-fair" title="' + esc((p.check || []).join(', ')) + '">Not confirmed by a report' + ((p.check || []).length ? ': ' + esc(p.check.join(', ')) : '') + '</span>' : '') + (n ? ' <a class="mut" href="' + esc(X.href(n[1])) + '">' + esc(n[0]) + ' ›</a>' : '') + '</li>'; }).join('');
		var loose = (r.check || []).filter(function (c) { return !(r.points || []).some(function (p) { return (p.check || []).indexOf(c) >= 0; }); });
		return '<div class="cbv-aia"><p><b>' + esc(r.text) + '</b></p>' + (pts ? '<ul>' + pts + '</ul>' : '') + (loose.length ? '<p class="cbv-cnote">Not confirmed by a report: ' + esc(loose.join(', ')) + '</p>' : '') + (r.enough === false ? '<p class="cbv-cnote">The reports do not have enough to answer this.</p>' : '') + '<p class="mut">Written by AI from the reports, ' + esc(X.fdm(r.at)) + (r.cached ? ', kept from before' : '') + ' · estimated cost ' + usd(r.cost) + '</p></div>';
	}
	/* the question box: only there while the AI is on */
	X.askBox = function (box) {
		if (!C.ai && C.ai !== undefined) return;
		api('ai').then(function (j) {
			if (!j.on || !box.isConnected) return;
			box.innerHTML = X.card('Ask about these numbers', '<div class="cbv-tools" style="margin:0"><input class="cbv-in" data-aq maxlength="500" placeholder="e.g. Why were there fewer visits this week?" aria-label="Question" style="flex:1 1 260px"><button class="cbv-btn pri" data-ab="ask">Ask</button><button class="cbv-btn" data-ab="summary">Summarize</button><button class="cbv-btn" data-ab="preview">See what is sent</button></div><p class="mut" style="margin:6px 0 0">Totals of the reports for ' + esc(X.rangeLabel()) + ' go to your Claude account. Your question is sent as you write it' + (st().sc !== 'human' ? '. The AI always works from the Human visits' : '') + '.</p><div data-ao></div>');
			var out = $('[data-ao]', box), q = $('[data-aq]', box);
			var run = function (op, fresh) {
				if (op === 'ask' && !q.value.trim()) return q.focus(); $$('[data-ab]', box).forEach(function (b) { b.disabled = true; }); out.innerHTML = '<p class="mut">' + (op === 'preview' ? 'Collecting…' : 'Reading the reports and asking. This can take a minute…') + '</p>';
				api('ai', { method: 'POST', body: aiBody(op, { q: q.value.trim(), fresh: fresh ? 1 : 0 }) }).then(function (r) { out.innerHTML = op === 'preview' ? '<p class="mut">Nothing was sent. This is what would go' + (q.value.trim() ? ', with your question' : '') + ':</p><pre class="cbv-pre">' + esc(JSON.stringify(r.sent, null, 1)) + '</pre>' : aiAnswer(r) + '<p><button class="cbv-btn" data-ab="' + op + '" data-fresh="1">Ask again</button></p>'; }, function (e) { out.innerHTML = '<p class="cbv-cnote">' + esc(e.message) + '</p>'; }).then(function () { $$('[data-ab]', box).forEach(function (b) { b.disabled = false; }); });
			};
			box.addEventListener('click', function (e) { var b = e.target.closest('[data-ab]'); if (b) run(b.dataset.ab, b.dataset.fresh); });
			q.addEventListener('keydown', function (e) { if (e.key === 'Enter') run('ask'); });
			api('ai', { method: 'POST', body: aiBody('summary', { peek: 1 }) }).then(function (r) { if (r && !r.none && !out.innerHTML) out.innerHTML = aiAnswer(r); }, function () {});
		}, function () {});
	};
	/* one visit told in sentences: kept answers come by themselves, a new one only when asked for */
	X.askJourney = function (box, id) {
		api('ai').then(function (j) {
			if (!j.on || !box.isConnected) return;
			var show = function (r) { if (r && !r.none) box.innerHTML = '<div class="cbv-aia"><p>' + esc(r.text) + '</p>' + ((r.check || []).length ? '<p class="cbv-cnote">Not found in the measured steps: ' + esc(r.check.join(', ')) + '</p>' : '') + '<p class="mut">Written by AI from the steps below.</p></div>'; else { box.innerHTML = '<p><button class="cbv-btn">Tell it in sentences</button> <span class="mut">Sends the steps of this visit to your Claude account' + (j.journey_cost ? ', about ' + usd(j.journey_cost) : '') + '.</span></p>'; box.querySelector('button').addEventListener('click', function () { this.disabled = true; this.textContent = 'Asking…'; api('ai', { method: 'POST', body: { op: 'journey', visit: id } }).then(show, function (e) { box.innerHTML = '<p class="cbv-cnote">' + esc(e.message) + '</p>'; }); }); } };
			api('ai', { method: 'POST', body: { op: 'journey', visit: id, peek: 1 } }).then(show, function () {});
		}, function () {});
	};
	V.ai = function () {
		return api('ai').then(function (j) {
			var u = j.month || {};
			X.after(function (m) {
				var send = function (b, o) { b.disabled = true; api('ai', { method: 'POST', body: Object.assign({ op: 'config' }, o) }).then(function () { toast('Saved'); X.render(true); }, function (x) { toast(x.message); b.disabled = false; }); };
				m.addEventListener('click', function (e) {
					var b = e.target.closest('[data-ai]'); if (!b) return;
					if (b.dataset.ai === 'forget') { if (confirm('Remove the key and turn the AI off?')) send(b, { key: '' }); return; }
					if (b.dataset.ai === 'preview') { var o = $('#ai-pv', m); o.innerHTML = '<p class="mut">Collecting…</p>'; api('ai', { method: 'POST', body: aiBody('preview') }).then(function (r) { o.innerHTML = '<p class="mut">Nothing was sent. For ' + esc(X.rangeLabel()) + ' this would go:</p><pre class="cbv-pre">' + esc(JSON.stringify(r.sent, null, 1)) + '</pre>'; }, function (x) { o.textContent = x.message; }); return; }
					var c = { mode: $('#ai-m', m).value, model: $('#ai-o', m).value, limit: +$('#ai-b', m).value || 0 }, k = $('#ai-k', m).value.trim(); if (k) c.key = k;
					if (c.mode !== 'off' && !k && !j.has_key) return toast('A key is needed first'); send(b, c);
				});
				X.askBox($('[data-ask]', m));
			});
			var sel = function (id, L, v) { return '<select class="cbv-sel" id="' + id + '">' + L.map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === v ? ' selected' : '') + '>' + esc(x[1]) + '</option>'; }).join('') + '</select>'; };
			return page('AI Analysis', j.on ? 'On' : 'Off', X.rangeSel(), 'Optional. Chabad Stats works fully without it: purposes, outcomes and journeys come from rules on this server.', '<div class="cbv-form">' +
				X.card('What is sent, and what never is', '<p style="margin-top:0">' + (j.on ? 'The AI is on.' : '<b>The AI is off. Nothing is sent to any outside service.</b>') + ' ' + esc(j.about) + '</p><p><button class="cbv-btn" data-ai="preview">Show me exactly what would be sent</button></p><div id="ai-pv"></div>') +
				'<div data-ask></div>' +
				X.card('Settings', '<label for="ai-m">When may it be used</label>' + sel('ai-m', (j.modes || []).map(function (x) { return [x.k, x.n]; }), j.mode) + '<label for="ai-k">Key of your Claude account ' + (j.has_key ? '<small class="mut">(saved, ends in ' + esc(j.key_last4 || '…') + ')</small>' : '') + '</label><input class="cbv-in" id="ai-k" type="password" autocomplete="off" placeholder="' + (j.has_key ? 'Leave empty to keep it' : 'sk-ant-…') + '"><p class="mut" style="margin:4px 0 0">It is kept scrambled on this server and never shown again.</p><label for="ai-o">Model <span class="mut" style="font-weight:400">(price per million tokens, in / out)</span></label>' + sel('ai-o', (j.models || []).map(function (x) { return [x.k, x.n + ', $' + x['in'] + ' / $' + x.out]; }), j.model) + '<label for="ai-b">Stop at this cost each month ($)</label><input class="cbv-in num" id="ai-b" type="number" min="0" max="1000" step="any" value="' + esc(j.limit) + '"><p><button class="cbv-btn pri" data-ai="save">Save</button>' + (j.has_key ? ' <button class="cbv-btn" data-ai="forget">Remove the key</button>' : '') + '</p>') +
				X.card('Used this month', X.tiles([['Answers', nf(u.calls || 0)], ['Cost, estimated', usd(u.cost)], ['Left of the limit', usd(j.left)]]) + '<p class="mut">Worked out here from the list prices. The bill of your Claude account is what counts.</p>') +
				((j.recent || []).length ? X.card('Earlier answers', j.recent.map(function (r) { var p = String(r.ref || '').split('|'); return '<details><summary>' + (r.kind === 'ask' ? 'Question' : 'Summary') + ' · ' + esc((p[1] || '') + (p[2] && p[2] !== p[1] ? ' – ' + p[2] : '')) + ' <span class="mut">' + esc(X.fdm(r.at)) + '</span></summary>' + aiAnswer(r) + '</details>'; }).join('')) : '') + '</div>');
		}, function (e) { return page('AI Analysis', 'Off', '', '', panel('<p><b>AI analysis is off.</b> Nothing is sent to any outside service.</p><p class="mut">' + esc(e.message || '') + '</p>')); });
	};

	/* ================= QR codes, made here (no outside service) ================= */
	/* bytes, correction level M (15%) or Q (25%), versions 1-20. Returns rows of 0/1. */
	var QM = { M: [0, [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26], [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16]], Q: [3, [0, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30], [0, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20]] };
	function qrMake(text, lev) {
		var T = QM[lev || 'M'], by = Array.from(new TextEncoder().encode(text)), v = 0, cap = 0, i, j, k;
		var raw = function (v) { var n = (16 * v + 128) * v + 64; if (v > 1) { var a = Math.floor(v / 7) + 2; n -= (25 * a - 10) * a - 55; if (v > 6) n -= 36; } return n; };
		for (v = 1; v <= 20; v++) { cap = Math.floor(raw(v) / 8) - T[1][v] * T[2][v]; if (4 + (v < 10 ? 8 : 16) + by.length * 8 <= cap * 8) break; }
		if (v > 20) return null;
		var bits = [], put = function (x, n) { for (var i = n - 1; i >= 0; i--) bits.push(x >>> i & 1); };
		put(4, 4); put(by.length, v < 10 ? 8 : 16); by.forEach(function (b) { put(b, 8); }); put(0, Math.min(4, cap * 8 - bits.length)); put(0, (8 - bits.length % 8) % 8);
		for (var pad = 0xEC; bits.length < cap * 8; pad ^= 0xEC ^ 0x11) put(pad, 8);
		var D = []; for (i = 0; i < bits.length; i += 8) { k = 0; for (j = 0; j < 8; j++) k = k << 1 | bits[i + j]; D.push(k); }
		var mul = function (x, y) { var z = 0; for (var i = 7; i >= 0; i--) { z = z << 1 ^ (z >>> 7) * 0x11D; z ^= (y >>> i & 1) * x; } return z; };
		var el = T[1][v], nb = T[2][v], tot = Math.floor(raw(v) / 8), shortN = nb - tot % nb, sl = Math.floor(tot / nb), div = []; for (i = 0; i < el - 1; i++) div.push(0); div.push(1);
		for (var root = 1, i2 = 0; i2 < el; i2++) { for (j = 0; j < el; j++) { div[j] = mul(div[j], root); if (j + 1 < el) div[j] ^= div[j + 1]; } root = mul(root, 2); }
		var B = [], at = 0; for (i = 0; i < nb; i++) { var d = D.slice(at, at + sl - el + (i < shortN ? 0 : 1)); at += d.length; var r = div.map(function () { return 0; }); d.forEach(function (b) { var f = b ^ r.shift(); r.push(0); div.forEach(function (c, q) { r[q] ^= mul(c, f); }); }); if (i < shortN) d.push(-1); B.push(d.concat(r)); }
		var C2 = []; for (i = 0; i < B[0].length; i++) for (j = 0; j < nb; j++) if (B[j][i] >= 0) C2.push(B[j][i]);
		var n = v * 4 + 17, M = [], F = []; for (i = 0; i < n; i++) { M.push(new Array(n).fill(0)); F.push(new Array(n).fill(0)); }
		var set = function (x, y, d) { M[y][x] = d ? 1 : 0; F[y][x] = 1; };
		for (i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
		[[3, 3], [n - 4, 3], [3, n - 4]].forEach(function (c) { for (var y = -4; y <= 4; y++) for (var x = -4; x <= 4; x++) { var q = Math.max(Math.abs(x), Math.abs(y)), X1 = c[0] + x, Y1 = c[1] + y; if (X1 >= 0 && X1 < n && Y1 >= 0 && Y1 < n) set(X1, Y1, q !== 2 && q !== 4); } });
		var al = []; if (v > 1) { var na = Math.floor(v / 7) + 2, step = Math.floor((v * 8 + na * 3 + 5) / (na * 4 - 4)) * 2; for (i = 0, k = n - 7; i < na - 1; i++, k -= step) al.unshift(k); al.unshift(6); }
		al.forEach(function (a, p) { al.forEach(function (b, q) { if ((!p && !q) || (!p && q === al.length - 1) || (p === al.length - 1 && !q)) return; for (var y = -2; y <= 2; y++) for (var x = -2; x <= 2; x++) set(a + x, b + y, Math.max(Math.abs(x), Math.abs(y)) !== 1); }); });
		var fmt = function (m) { var d = T[0] << 3 | m, r = d; for (var i = 0; i < 10; i++) r = r << 1 ^ (r >>> 9) * 0x537; var b = (d << 10 | r) ^ 0x5412, g = function (i) { return b >>> i & 1; }; for (i = 0; i <= 5; i++) set(8, i, g(i)); set(8, 7, g(6)); set(8, 8, g(7)); set(7, 8, g(8)); for (i = 9; i < 15; i++) set(14 - i, 8, g(i)); for (i = 0; i < 8; i++) set(n - 1 - i, 8, g(i)); for (i = 8; i < 15; i++) set(8, n - 15 + i, g(i)); set(8, n - 8, 1); };
		fmt(0);
		if (v > 6) { var r7 = v; for (i = 0; i < 12; i++) r7 = r7 << 1 ^ (r7 >>> 11) * 0x1F25; var b7 = v << 12 | r7; for (i = 0; i < 18; i++) { var a7 = n - 11 + i % 3, c7 = Math.floor(i / 3); set(a7, c7, b7 >>> i & 1); set(c7, a7, b7 >>> i & 1); } }
		k = 0; for (var rt = n - 1; rt >= 1; rt -= 2) { if (rt === 6) rt = 5; for (var ve = 0; ve < n; ve++) for (j = 0; j < 2; j++) { var x = rt - j, up = (rt + 1 & 2) === 0, y = up ? n - 1 - ve : ve; if (!F[y][x] && k < C2.length * 8) { M[y][x] = C2[k >>> 3] >>> 7 - (k & 7) & 1; k++; } } }
		var W = [function (x, y) { return (x + y) % 2; }, function (x, y) { return y % 2; }, function (x) { return x % 3; }, function (x, y) { return (x + y) % 3; }, function (x, y) { return (Math.floor(x / 3) + Math.floor(y / 2)) % 2; }, function (x, y) { return x * y % 2 + x * y % 3; }, function (x, y) { return (x * y % 2 + x * y % 3) % 2; }, function (x, y) { return ((x + y) % 2 + x * y % 3) % 2; }];
		var flip = function (m) { for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) if (!F[y][x] && !W[m](x, y)) M[y][x] ^= 1; };
		var bad = function () { // the pattern that a camera reads best: no long runs, blocks or false corner marks
			var p = 0, dark = 0, line = function (get) { var run = 1, s = '' + get(0); for (var i = 1; i < n; i++) { s += get(i); if (get(i) === get(i - 1)) { run++; if (run === 5) p += 3; else if (run > 5) p++; } else run = 1; } ['10111010000', '00001011101'].forEach(function (z) { for (var q = s.indexOf(z); q >= 0; q = s.indexOf(z, q + 1)) p += 40; }); };
			for (var y = 0; y < n; y++) { line(function (i) { return M[y][i]; }); line(function (i) { return M[i][y]; }); for (var x = 0; x < n; x++) { dark += M[y][x]; if (x && y && M[y][x] === M[y - 1][x] && M[y][x] === M[y][x - 1] && M[y][x] === M[y - 1][x - 1]) p += 3; } }
			return p + Math.floor(Math.abs(dark * 20 - n * n * 10) / (n * n)) * 10;
		};
		var best = 0, min = Infinity; for (i = 0; i < 8; i++) { flip(i); fmt(i); var s0 = bad(); if (s0 < min) { min = s0; best = i; } flip(i); }
		flip(best); fmt(best); return M;
	}
	X.qrMake = qrMake;
	function qrSvg(M, dark, light) { var n = M.length, p = ''; M.forEach(function (r, y) { for (var x = 0; x < n; x++) if (r[x]) { var w = 1; while (r[x + w]) w++; p += 'M' + (x + 4) + ' ' + (y + 4) + 'h' + w + 'v1h-' + w + 'z'; x += w; } }); n += 8; return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + n + ' ' + n + '" width="' + n * 10 + '" height="' + n * 10 + '" shape-rendering="crispEdges">' + (light ? '<rect width="' + n + '" height="' + n + '" fill="' + light + '"/>' : '') + '<path d="' + p + '" fill="' + dark + '"/></svg>'; }
	function lum(h) { var a = [1, 3, 5].map(function (i) { var c = parseInt(h.substr(i, 2), 16) / 255; return c <= .03928 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4); }); return .2126 * a[0] + .7152 * a[1] + .0722 * a[2]; }
	X.qr = function (r) {
		var q = {}; try { q = JSON.parse(r.qr || '{}') || {}; } catch (e) {} var hx = function (x, d) { return /^#[0-9a-f]{6}$/i.test(x || '') ? x : d; };
		X.dialog('<h3>QR code</h3><p class="mut" style="margin:0">' + esc(r.name) + ' · ' + esc(r.href.replace(/^https:\/\//, '')) + '</p><div class="cbv-qr"></div><div class="row"><label>Color <input type="color" id="qr-d" value="' + hx(q.d, '#000000') + '"></label><label>Background <input type="color" id="qr-l" value="' + hx(q.l, '#ffffff') + '"></label><label class="chk"><input type="checkbox" id="qr-c"' + (+q.c ? ' checked' : '') + '> See-through (PNG and SVG)</label></div><p class="cbv-cnote" id="qr-w" hidden></p><div class="acts"><button class="cbv-btn" data-close>Close</button><button class="cbv-btn" data-qr="svg">Download SVG (print)</button><button class="cbv-btn pri" data-qr="png">Download PNG (2000+ px)</button></div>', function (box) {
			var M = qrMake(r.href, 'Q') || qrMake(r.href, 'M'), g = function (i) { return box.querySelector(i); };
			if (!M) { g('.cbv-qr').textContent = 'This address is too long for a QR code.'; return; }
			var C3 = function () { return [g('#qr-d').value, g('#qr-l').value, g('#qr-c').checked]; };
			var draw = function () { var c = C3(), a = lum(c[0]), b = lum(c[1]), w = g('#qr-w'); g('.cbv-qr').innerHTML = qrSvg(M, c[0], c[1]); w.hidden = b > a && (b + .05) / (a + .05) >= 4; w.textContent = b <= a ? 'The code must be darker than its background, or many phones cannot read it.' : 'These colors are too alike; some phones may not read it.'; };
			draw(); box.addEventListener('input', draw);
			box.addEventListener('change', function () { var c = C3(); r.qr = JSON.stringify({ d: c[0], l: c[1], c: c[2] ? 1 : 0 }); api('links', { method: 'POST', body: { op: 'save', id: r.id, qr: { d: c[0], l: c[1], c: c[2] ? 1 : 0 } } }).catch(function () {}); });
			var save = function (b, ext) { var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'qr-' + (r.slug || 'code') + '.' + ext; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000); };
			box.addEventListener('click', function (e) {
				var b = e.target.closest('[data-qr]'); if (!b) return; var c = C3();
				if (b.dataset.qr === 'svg') return save(new Blob([qrSvg(M, c[0], c[2] ? '' : c[1])], { type: 'image/svg+xml' }), 'svg');
				var n = M.length + 8, k = Math.ceil(2000 / n), cv = document.createElement('canvas'), x = cv.getContext('2d'); cv.width = cv.height = n * k;
				if (!c[2]) { x.fillStyle = c[1]; x.fillRect(0, 0, cv.width, cv.height); }
				x.fillStyle = c[0]; M.forEach(function (row, yy) { row.forEach(function (d, xx) { if (d) x.fillRect((xx + 4) * k, (yy + 4) * k, k, k); }); }); cv.toBlob(function (bl) { save(bl, 'png'); }, 'image/png');
			});
		});
	};

	/* ================= search box and keys ================= */
	var KEYS = [['/', 'Search reports, pages, labels'], ['g o', 'Overview'], ['g a', 'Visitor Activity'], ['g l', 'Live Visitors'], ['g p', 'Top Pages'], ['g s', 'Traffic Sources'], ['g c', 'Conversions'], ['g r', 'Session Replays'], ['g h', 'Heatmaps'], ['f', 'Add a filter'], ['r', 'Read the numbers again'], ['1 2 3', 'Human, All tracked, Automated'], ['?', 'This list'], ['Esc', 'Close what is open'], ['N, P, B', 'In a recording: next, previous, bookmark']];
	var GO = { o: 'summary', a: 'activity', l: 'realtime', p: 'pages-top', s: 'tr-sources', c: 'goals', r: 'replays', h: 'heatmaps' };
	function places() { var L = []; X.MENU.forEach(function (m) { if (m.v) L.push([m.n, '', X.href(m.v, {})]); else m.items.forEach(function (x) { L.push([x[1], m.g, X.href(x[0], {})]); }); }); return L; }
	X.finder = function () {
		if ($('.cbv-find')) return;
		X.dialog('<div class="cbv-find"><input class="cbv-in" type="search" placeholder="Report, page, label, city, IP address…" aria-label="Search" autocomplete="off"><div class="res" role="listbox"></div></div>', function (box, close) {
			var inp = box.querySelector('input'), out = box.querySelector('.res'), on = 0, L = [], pages = {}, lab = null;
			inp.focus();
			X.load({ site: st().site, from: X.ymdAdd(X.today(), -6), to: X.today() }).then(function (j) { j.visits.forEach(function (v) { v.p.forEach(function (p) { var k = X.pkey(v, p); pages[k] = p[3] || pages[k] || ''; }); }); if (inp.value) draw(); }).catch(function () {});
			api('labels').then(function (j) { lab = j; if (inp.value) draw(); }).catch(function () {});
			function draw() {
				var q = inp.value.trim().toLowerCase(), w = q.split(/\s+/); L = [];
				var hit = function (s) { s = s.toLowerCase(); return w.every(function (x) { return s.indexOf(x) >= 0; }); };
				if (!q) { X.favs().forEach(function (x) { L.push([x.n, 'Favorite', x.h]); }); X.recents().slice(0, 8).forEach(function (x) { L.push([x.n, 'Recently viewed' + (x.s !== 'all' ? ' · ' + X.shortSite(x.s) : ''), x.h]); }); }
				else {
					places().forEach(function (x) { if (hit(x[0] + ' ' + x[1])) L.push([x[0], x[1] || 'Report', x[2]]); });
					var ls = (lab && (lab.labels || lab.rows)) || {}; Object.keys(ls).forEach(function (k) { var n = ls[k].n || ls[k].name; if (n && hit(n)) L.push([n, 'Visitor label', X.href('activity', { day: 'last24', f: JSON.stringify([{ k: 'label', op: 'is', v: n }]) })]); });
					X.segs().forEach(function (s) { if (hit(s.n)) L.push([s.n, 'Saved filters', X.href(X.SCOPED[st().view] ? st().view : 'activity', { f: JSON.stringify(s.f) })]); });
					Object.keys(pages).filter(function (k) { return hit(k + ' ' + pages[k]); }).slice(0, 12).forEach(function (k) { L.push([pages[k] || k, k.replace(/^https:\/\/(www\.)?/, ''), X.href('page', { pu: k })]); });
					if (/^[0-9a-f]{0,4}[.:][0-9a-f.:]+$/i.test(q) || /^\d+\.\d+\.\d+\.\d+$/.test(q)) L.push(['Look up ' + q, 'IP address', X.href('ip', { ip: q })]);
					L.push(['Visits from “' + inp.value.trim() + '”', 'Place, last 24 hours', X.href('activity', { day: 'last24', f: JSON.stringify([{ k: 'loc', op: 'is', v: inp.value.trim() }]) })]);
					L.push(['Visits to pages with “' + inp.value.trim() + '”', 'Page, last 24 hours', X.href('activity', { day: 'last24', f: JSON.stringify([{ k: 'page', op: 'is', v: inp.value.trim() }]) })]);
				}
				on = 0; out.innerHTML = L.slice(0, 40).map(function (x, i) { return '<a role="option" href="' + esc(x[2]) + '" class="' + (i ? '' : 'on') + '"><b>' + esc(x[0]) + '</b><small>' + esc(x[1]) + '</small></a>'; }).join('') || '<p class="mut">Type to search. Favorites and what you opened last will show here.</p>';
			}
			draw();
			inp.addEventListener('input', draw);
			inp.addEventListener('keydown', function (e) { var a = $$('a', out); if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (!a.length) return; a[on] && a[on].classList.remove('on'); on = (on + (e.key === 'ArrowDown' ? 1 : a.length - 1)) % a.length; a[on].classList.add('on'); a[on].scrollIntoView({ block: 'nearest' }); } else if (e.key === 'Enter' && a[on]) { e.preventDefault(); a[on].click(); } });
			out.addEventListener('click', function (e) { var a = e.target.closest('a'); if (!a) return; e.preventDefault(); close(); location.hash = a.getAttribute('href'); });
		});
	};
	var g1 = 0;
	document.addEventListener('keydown', function (e) {
		if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName || '') || e.target.isContentEditable || $('.cbv-dlg-bg') || $('.cbv-rp-bg')) return;
		if (C.inAdmin && !X.app().contains(e.target) && e.target !== document.body) return;
		var k = e.key;
		if (Date.now() - g1 < 1200 && GO[k]) { g1 = 0; e.preventDefault(); X.go(GO[k], {}); return; }
		g1 = 0;
		if (k === 'g') g1 = Date.now();
		else if (k === '/') { e.preventDefault(); X.finder(); }
		else if (k === '?') X.go('display', {});
		else if (k === 'f') { var b = $('[data-addf]', X.app()); if (b) { e.preventDefault(); b.click(); } }
		else if (k === 'r') X.render(true);
		else if (/^[123]$/.test(k) && X.SCOPED[st().view]) { var s = ['human', 'all', 'auto'][+k - 1]; X.setPref('sc', s); X.setQ({ sc: s }); }
	});
})();
