/* Chabad Stats tracker. One tag per site (wp-admin → Chabad Stats → Sites & Setup).
   1. Page views and events. Your pages can add their own: window.cbStats.track('name', {details}).
   2. A random visitor id kept in this site's localStorage, so a returning visitor is recognised.
   3. Once per visit: browser version and device model (the server adds the address and provider).
   4. Clicks on links that leave the site and on files; form sends (the form's name only, never what was typed).
   5. How a page is used: time it was really looked at (tab in front, visitor active), how far down, which parts were on screen, which browser
      tab, speed, and signs of trouble (errors, clicks that do nothing). Sent as totals every now and then and when the page is left.
   6. Starts recorder.js for replays and heatmaps, if they are switched on.
   No cookies; nothing goes anywhere but the server this file comes from. */
(function (w, d) {
	if (w.cbvT) return;
	w.cbvT = 1;
	try { if (w.localStorage.getItem('cbs_off')) return; } catch (e) {} // "do not record this browser" switch
	if (navigator.webdriver === true) return;
	var tag = d.currentScript && d.currentScript.getAttribute('data-cbs') ? d.currentScript : d.querySelector('script[data-cbs]');
	if (!tag) return;
	if (tag.getAttribute('data-gpc') !== '0' && navigator.globalPrivacyControl === true) return;
	var ID = tag.getAttribute('data-cbs'), API = tag.getAttribute('data-api'), DIR = tag.src.replace(/[^\/]*$/, '');
	var useOnly = tag.getAttribute('data-cbs-mode') === 'use'; // people type private things on this page: only that it was used, nothing about its parts, clicks or forms
	var OWN = {}; // your other sites, learned with the answer to a page view
	var host = location.hostname.replace(/^www\./, '');
	if (!ID || !API || host !== tag.getAttribute('data-host')) return; // a copy of the page somewhere else, or a test address
	var withQ = function (u, q) { return u + (u.indexOf('?') < 0 ? '?' : '&') + q; };
	/* two doors to the collector: the light one, and the same through WordPress for hosts that block the first (remembered for this tab) */
	var DOORS = [DIR + 'c.php', API + 'c'], door = 0;
	try { door = w.sessionStorage.getItem('cbs_door') === '1' ? 1 : 0; } catch (e) {}
	function ep(a) { return withQ(DOORS[door], 'a=' + a); }
	function toDoor(body, keep, a) {
		return fetch(ep(a || 'send'), { method: 'POST', mode: 'cors', credentials: 'omit', keepalive: keep, headers: { 'Content-Type': 'text/plain' }, body: body })
			.then(function (r) { return r.json(); }).then(function (j) { if (!j || typeof j.ok === 'undefined' || (!j.ok && !door)) throw 0; return j; });
	}
	function toServer(body, keep, a) {
		return toDoor(body, keep, a).catch(function (e) {
			if (door) throw e;
			door = 1;
			return toDoor(body, keep, a).then(function (j) { if (j.ok) try { w.sessionStorage.setItem('cbs_door', '1'); } catch (x) {} else door = 0; return j; }, function (x) { door = 0; throw x; });
		});
	}
	var ls = null, ss = null;
	try { ls = w.localStorage; } catch (e) {}
	try { ss = w.sessionStorage; } catch (e) {}
	function bytes(n) { var a = new Uint8Array(n); (w.crypto || w.msCrypto).getRandomValues(a); return a; }
	function hex(a) { var s = ''; for (var i = 0; i < a.length; i++) s += ('0' + a[i].toString(16)).slice(-2); return s; }
	function uuid() { var a = bytes(16); a[6] = a[6] & 15 | 64; a[8] = a[8] & 63 | 128; var h = hex(a); return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20); }
	var vid = '';
	try {
		vid = ls.getItem('cbv_id') || '';
		if (!/^[A-Za-z0-9_-]{12,40}$/.test(vid)) { vid = hex(bytes(12)); ls.setItem('cbv_id', vid); }
	} catch (e) { vid = ''; }
	var memVisit = null;
	function visitId() { // a visit ends after 30 minutes without activity
		var n = Date.now(), o = null;
		try { o = JSON.parse(ls.getItem('cbs_v') || 'null'); } catch (e) { o = memVisit; }
		if (!o || !o.id || n - o.t > 18e5) o = { id: uuid() };
		o.t = n; memVisit = o;
		try { ls.setItem('cbs_v', JSON.stringify(o)); } catch (e) {}
		return o.id;
	}

	/* ---- which tab (kept for the life of the tab; a duplicated tab gets a new id) ---- */
	function h16() { return hex(bytes(8)); }
	function get(st, k) { try { return JSON.parse(st.getItem(k) || 'null'); } catch (e) { return null; } }
	function put(st, k, v) { try { st.setItem(k, JSON.stringify(v)); } catch (e) {} }
	var tab = get(ss, 'cbs_tab'), me = h16(), opener = '';
	if (!tab || !/^[0-9a-f]{16}$/.test(tab.id)) {
		var om = get(ls, 'cbs_open'); // the tab whose link opened this one
		if (om && Date.now() - om.t < 15000 && om.u === location.href.split('#')[0]) { opener = om.tab; try { ls.removeItem('cbs_open'); } catch (e) {} }
		tab = { id: h16(), op: opener }; put(ss, 'cbs_tab', tab);
	} else opener = tab.op || '';
	/* tabs ask each other through localStorage: an open BroadcastChannel would keep the page out of the browser's back/forward store */
	w.addEventListener('storage', function (e) {
		if (e.key !== 'cbs_ask' || !e.newValue) return;
		var m = null; try { m = JSON.parse(e.newValue); } catch (x) {}
		if (!m || m.tab !== tab.id || m.me === me) return;
		if (m.q) put(ls, 'cbs_ask', { tab: tab.id, me: me, to: m.me }); // "that id is mine": the newer page takes another
		else if (m.to === me) { opener = tab.id; tab = { id: h16(), op: opener }; put(ss, 'cbs_tab', tab); sig('tabdup', ''); }
	});
	function ask() { put(ls, 'cbs_ask', { q: 1, tab: tab.id, me: me, r: h16() }); }
	ask();
	/* a link to another of our sites carries this visit's id after the # for a moment, so the two visits can be joined without guessing */
	var from = '', jm = /^#cbj-([0-9a-f-]{36})-([0-9a-z]+)$/.exec(location.hash);
	if (jm) {
		if (Math.abs(Date.now() - parseInt(jm[2], 36)) < 120000) from = jm[1];
		try { history.replaceState(history.state, '', location.pathname + location.search); } catch (e) {}
	}

	/* ---- page views + events ---- */
	var pg = null;
	var cur = null, token = '', whoDone = false, lastUrl = '', ref = d.referrer;
	function send(name, data) {
		var body = { type: 'event', payload: { website: ID, vid: vid, visit: visitId(), url: location.pathname + location.search, title: d.title, referrer: ref,
			screen: screen.width + 'x' + screen.height, language: navigator.language, pv: pg ? pg.id : undefined, prev: name ? undefined : from || undefined, name: name || undefined, data: name && data && typeof data === 'object' ? data : undefined } };
		try { // just before the page is left, only a beacon is sure to get out in every browser
			if (/^(form-attempt|outbound|download)$/.test(name || '') && navigator.sendBeacon && navigator.sendBeacon(ep('send'), new Blob([JSON.stringify(body)], { type: 'text/plain' }))) return Promise.resolve({ ok: 1 });
		} catch (e) {}
		try {
			return toServer(JSON.stringify(body), true).then(function (j) {
					if (j && j.key) { token = j.key; cur = { s: j.sessionId, v: j.visitId }; if (!useOnly && j.su && j.su.length && !marks.length) { marks = j.su; scan(); } if (!whoDone) { whoDone = true; who(cur); } (j.own || []).forEach(function (h) { OWN[h] = 1; }); if (j.rec && !useOnly) record(j.rec); }
					return j;
				}).catch(function () {});
		} catch (e) { return Promise.resolve(); }
	}
	function real(r) { fetch(API + 'real', { method: 'POST', mode: 'cors', credentials: 'omit', keepalive: true, headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(r) }).catch(function () {}); }
	var recOn = false;
	function record(set) {
		if (recOn || (!set.replay && !set.heat)) return;
		recOn = true;
		w.cbsConfig = { site: ID, set: set, ep: ep, real: real,
			who: function () { return { key: token, tab: tab.id, pv: pg ? pg.id : '', visit: cur ? cur.v : '' }; } };
		var s = d.createElement('script'); s.src = DIR + 'recorder.js' + (tag.src.match(/\?.*$/) || [''])[0]; s.async = true;
		s.setAttribute('data-cfasync', 'false'); (d.head || d.documentElement).appendChild(s);
	}
	function view() { var u = location.pathname + location.search; if (u === lastUrl) return; var spa = !!lastUrl; if (spa) { ref = location.origin + lastUrl; ping(true); } lastUrl = u; open(spa ? 'spa' : navType()); send(); pg.v = memVisit ? memVisit.id : ''; }
	function again() { lastUrl = location.pathname + location.search; ref = ''; from = ''; whoDone = false; open('load'); send(); pg.v = memVisit ? memVisit.id : ''; } // the same page, a new visit
	var ours = { track: function (a, b) { if (typeof a === 'string') return send(a.slice(0, 60), b); if (a && typeof a === 'object' && a.name) return send(String(a.name).slice(0, 60), a.data); return view(); },
		identify: function () {}, cbs: 1 };
	w.cbStats = ours;
	w.cbsLive = 1;
	// pages that change their address without loading again
	['pushState', 'replaceState'].forEach(function (k) { var o = history[k]; if (!o) return; history[k] = function () { var r = o.apply(this, arguments); setTimeout(view, 300); return r; }; });
	w.addEventListener('popstate', function () { setTimeout(view, 300); });

	/* ---- how the page is used ---- */
	var IDLE = 45000, MIN_MS = 1000; // no input for 45 s = not active; a part counts as seen after one second
	var KEY = /^(rage|dead|error|broken|reload|nf|formerr|copy|tabdup)$/, clock = null, io = null, spot = null;
	function now() { return Date.now(); }
	function navType() { try { var t = performance.getEntriesByType('navigation')[0].type; return t === 'reload' ? 'reload' : t === 'back_forward' ? 'back' : 'load'; } catch (e) { return 'load'; } }
	function open(nav) {
		pg = { id: h16(), t: now(), nav: nav, url: location.pathname, v: '', en: 0, vi: 0, dp: 0, ac: 0, hw: 0, la: 0, a: [], s: [], sg: [], es: {}, at: {}, ver: '', pf: {}, last: now(), tv: now(), next: 5000, sent: '', n: 0, x: 0, cn: 0, gv: 0, gr: -1 };
		if (nav === 'reload') sig('reload', '');
		if (io) { io.disconnect(); io = null; }
		spot = null;
		if (d.readyState !== 'loading') setTimeout(scan, 400);
	}
	function sig(kind, info, t) { if (useOnly && !/^(reload|error|broken|nf|tabdup)$/.test(kind)) return; if (useOnly && kind === 'error') info = ''; if (!pg || !KEY.test(kind) || pg.n >= 40) return; pg.n++; pg.sg.push([t || now(), kind, String(info || '').slice(0, 300)]); }
	function add(L, a, b) { var x = L[L.length - 1]; if (x && a - x[1] < 1500) x[1] = b; else if (L.length < 80) L.push([a, b]); else x[1] = b; }
	function front() { return d.visibilityState === 'visible' && (!d.hasFocus || d.hasFocus()); }
	function tick() { // once a second while the tab is visible
		if (!pg) return;
		var n = now(), was = pg.last, gap = n - was;
		pg.last = n;
		if (gap <= 0 || gap > 2500) return; // the computer slept: that time is nobody's
		if (d.visibilityState !== 'visible') return;
		pg.vi += gap; add(pg.s, was - pg.t, n - pg.t);
		var on = front() && n - Math.max(pg.la, pg.t) < IDLE;
		if (on) { pg.en += gap; add(pg.a, was - pg.t, n - pg.t); if (n - pg.tv > 15000) { pg.tv = n; visitTouch(); } }
		look(gap, on); gift(gap, on);
		if (n - pg.t >= pg.next) { pg.next = n - pg.t + (pg.next < 20000 ? 10000 : 30000); ping(false); }
	}
	function over(n) { var o = get(ls, 'cbs_v') || memVisit; return !o || n - o.t > 18e5; }
	function visitTouch() { var o = get(ls, 'cbs_v'); if (o && o.id === pg.v) { o.t = now(); put(ls, 'cbs_v', o); } } // reading a long page is not the end of a visit
	function run(on) { if (on && !clock) { if (pg) pg.last = now(); clock = setInterval(tick, 1000); } else if (!on && clock) { tick(); clearInterval(clock); clock = null; } }
	function depth() { var s = d.scrollingElement || d.documentElement; if (!s) return; var h = Math.max(1, s.scrollHeight), p = Math.min(100, Math.round((s.scrollTop + w.innerHeight) / h * 100)); if (pg && p > pg.dp) pg.dp = p; }
	function input(bit, e) {
		if (!e.isTrusted || !pg) return;
		var n = now(), was = pg.la;
		if (n - Math.max(was, pg.t) > 18e5 && over(n)) { ping(true); again(); } // back after half an hour: a new visit
		pg.la = n; pg.hw |= bit;
		if (bit !== 1 || n - was > 1000) pg.ac++;
	}
	[['mousemove', 1], ['pointerdown', 2], ['keydown', 4], ['wheel', 8], ['touchmove', 8]].forEach(function (x) { d.addEventListener(x[0], function (e) { input(x[1], e); }, { passive: true, capture: true }); });
	var later = null;
	w.addEventListener('scroll', function () { if (!later) later = setTimeout(function () { later = null; depth(); }, 400); }, { passive: true }); // asking for sizes makes the browser lay the page out: not at every step

	/* parts named in the settings by a CSS selector: [[selector, name, key], …], learned with the answer to the page view */
	var marks = [];
	function marked(fn) { marks.forEach(function (m) { try { var L = d.querySelectorAll(m[0]); for (var i = 0; i < L.length && i < 5; i++) if (!L[i].closest('[data-cbs-private]')) fn(L[i], m, i); } catch (e) {} }); } // a selector with a mistake in it is passed over

	/* which parts of the page were on screen (not where anybody looked) */
	var PICK = '[data-cbs-el],[data-cbs-success],h1,h2,h3,p,img,video,iframe,button,summary,form,address,input[type=submit],a[href^="tel:"],a[href^="mailto:"],a[role=button],a.button,a[class*="btn"],a[class*="button"],li[class*="event"],article';
	function words(s, n) { return String(s || '').replace(/\s+/g, ' ').trim().slice(0, n); }
	function hash(s) { var h = 5381; for (var i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36); }
	function kindOf(e) {
		var t = e.tagName.toLowerCase(), href = e.getAttribute('href') || '';
		if (e.hasAttribute('data-cbs-success')) return 'info';
		if (/^h[1-3]$/.test(t)) return 'heading';
		if (t === 'p') return 'text';
		if (t === 'img') return 'image';
		if (t === 'video' || t === 'iframe') return 'video';
		if (/^(tel|mailto):/i.test(href) || t === 'address') return 'contact';
		if (t === 'button' || t === 'summary' || t === 'a' || t === 'input') return 'button';
		return t === 'form' ? 'form' : 'section';
	}
	function labelOf(e, k) {
		if (e.getAttribute('data-cbs-el')) return words(e.getAttribute('data-cbs-el'), 80);
		if (e.getAttribute('data-cbs-success')) return words(e.getAttribute('data-cbs-success'), 80);
		if (k === 'image') return words(e.alt || (e.currentSrc || e.src || '').replace(/[?#].*$/, '').split('/').pop(), 80);
		if (k === 'form') return formName(e);
		if (k === 'video') return words(e.title || 'Video', 80);
		if (k === 'section') { var h = e.querySelector('h1,h2,h3,h4') || e.querySelector('p,li,a'); return words(e.getAttribute('aria-label') || (h ? h.textContent : e.querySelector('style,script') ? 'Section' : e.textContent), 80); } // its heading, not all of its text
		return words(e.getAttribute('aria-label') || (e.tagName === 'INPUT' ? e.value : e.textContent), k === 'text' ? 60 : 80);
	}
	function idOf(e, k, lab) {
		var x = e.getAttribute('data-cbs-el') || e.getAttribute('data-cbs-success');
		if (x) return 'x:' + words(x, 90);
		if (e.id && !/\d{4,}|[0-9a-f]{8}/.test(e.id)) return '#' + e.id.slice(0, 90);
		return k + ':' + hash(lab + (k === 'button' ? '|' + (e.getAttribute('href') || '').split('?')[0] : ''));
	}
	var FEW = 250, SENT = 120; // parts watched on a page, parts kept in the totals
	function scan() {
		if (useOnly || !pg || !w.IntersectionObserver || !w.Map) return;
		if (!io) { spot = new Map(); io = new IntersectionObserver(function (L) { L.forEach(function (x) { var o = spot && spot.get(x.target); if (o) { o.r = x.isIntersecting ? x.intersectionRatio : 0; o.h = x.intersectionRect.height; o.big = x.boundingClientRect.height > w.innerHeight * .6; } }); }, { threshold: [0, .25, .5, .75, 1] }); }
		var list = [].slice.call(d.querySelectorAll(PICK)), used = {}, all = [], i, e;
		spot.forEach(function (o, el) { if (el.isConnected === false) { io.unobserve(el); spot.delete(el); } else used[o.id] = 1; });
		if (list.length > FEW) list = list.filter(function (x) { return !/^(P|IMG)$/.test(x.tagName); }).concat(list.filter(function (x) { return /^(P|IMG)$/.test(x.tagName); })).slice(0, 2 * FEW); // a very long page: headings, buttons and forms first
		for (i = 0; i < list.length && spot.size < FEW; i++) {
			e = list[i];
			if (spot.has(e) || (e.closest && e.closest('[data-cbs-private],[aria-hidden="true"],#wpadminbar'))) continue;
			var k = kindOf(e), r = e.getBoundingClientRect();
			if (r.width < 8 || r.height < 8 || (k === 'image' && (r.width < 120 || r.height < 80))) continue;
			if (/text|heading|section/.test(k) && e.closest('form,output,[contenteditable]')) continue; // may repeat what was typed
			if (k === 'text' && (e.textContent || '').trim().length < 80) continue;
			var lab = labelOf(e, k); if (!lab) continue;
			var id = idOf(e, k, lab), n = 2, base = id; while (used[id]) id = base + '~' + n++;
			used[id] = 1;
			spot.set(e, { id: id, k: k, l: lab, r: 0, h: 0, on: 0, run: 0 });
			io.observe(e);
		}
		marked(function (el, m, i) {
			var o = spot.get(el), id = 's:' + words(m[2], 90) + (i ? '~' + (i + 1) : '');
			if (o) { if (o.id !== id) { o.id = id; o.k = 'info'; o.l = words(m[1], 80); o.run = 0; o.on = 0; } }
			else { spot.set(el, { id: id, k: 'info', l: words(m[1], 80), r: 0, h: 0, on: 0, run: 0 }); io.observe(el); }
		});
		if (!pg.ver) { spot.forEach(function (o) { all.push(o.id); }); pg.ver = (w.innerWidth < 600 ? 'm' : w.innerWidth < 1025 ? 't' : 'd') + hash(all.slice(0, 40).join()); }
		depth();
	}
	function rec(o, e) {
		var x = pg.at[o.id];
		if (!x) { if (pg.cn >= SENT) return null; pg.cn++; var r = e.getBoundingClientRect(); x = pg.at[o.id] = [o.k, o.l, 0, 0, 0, 0, 0, Math.max(0, Math.round(r.top + (w.pageYOffset || 0))), Math.round(r.height), Math.max(0, now() - pg.t)]; }
		return x;
	}
	function look(ms, on) {
		if (!spot) return;
		spot.forEach(function (o, e) {
			if (!o.r) { o.run = 0; o.on = 0; return; }
			if (o.big && o.r > 0) { var b = e.getBoundingClientRect(); o.h = Math.max(0, Math.min(b.bottom, w.innerHeight) - Math.max(b.top, 0)); o.r = Math.max(.001, o.h / Math.max(1, b.height)); }
			var seen = o.r >= .5 || o.h >= w.innerHeight * .5;
			if (!seen) { o.run = 0; o.on = 0; return; }
			o.run += ms;
			if (o.run < MIN_MS) return;
			var x = rec(o, e); if (!x) return;
			if (!o.on) { if (on) { o.on = 1; x[2]++; } } // one exposure = came on screen and stayed a second while the visitor was here
			x[4] += ms; if (on) x[3] += ms;
			x[5] = Math.max(x[5], Math.round(o.r * 100));
		});
	}
	/* the donation form is shown: a donation frame, a GiveWP form in the page, or a part marked data-cbs-donation was half on screen (or filled half of it)
	   for one second while the visitor was here. Said once per page view. Looked for every second, so a frame that comes later is found too. */
	function giftFrame(f) {
		if (!f || f.tagName !== 'IFRAME') return false;
		var src = f.src || f.getAttribute('data-src') || '';
		return !/youtube|youtu\.be|vimeo|google\.[a-z.]+\/maps/i.test(src) && /(^|[^a-z])give(wp|[^a-z]|$)|donat/i.test(src + ' ' + f.id + ' ' + f.title + ' ' + f.className);
	}
	function gift(ms, on) {
		if (useOnly || pg.gv) return;
		var L = on ? d.querySelectorAll('iframe,form[id^="give-form"],form.give-form,[data-cbs-donation]') : [], seen = false, i, r, h;
		for (i = 0; i < L.length && !seen; i++) {
			if (L[i].tagName === 'IFRAME' && !L[i].hasAttribute('data-cbs-donation') && !giftFrame(L[i])) continue;
			r = L[i].getBoundingClientRect(); h = Math.min(r.bottom, w.innerHeight) - Math.max(r.top, 0);
			seen = r.width >= 100 && r.height >= 40 && r.right > 0 && r.left < w.innerWidth && h > 0 && (h >= r.height * .5 || h >= w.innerHeight * .5) && w.getComputedStyle(L[i]).visibility !== 'hidden';
		}
		if (!seen) { pg.gr = -1; return; }
		pg.gr = pg.gr < 0 ? 0 : pg.gr + ms; // first look: it is there; from then on the time counts
		if (pg.gr >= 950) { pg.gv = 1; send('donation-view', { page: location.pathname }); }
	}
	function tapped(e) { // a click on, or inside, one of the parts
		if (!spot || !pg) return;
		for (var el = e.target; el && el !== d; el = el.parentNode) { var o = spot.get(el); if (o) { var y = rec(o, el); if (y) y[6]++; if (/button|contact|info/.test(o.k)) { var b = pg.es[o.id] = pg.es[o.id] || [1, 0, now()]; b[1]++; } return; } }
	}

	/* clicks that got no answer, and clicks in anger */
	var burst = [], moved = 0;
	try { new MutationObserver(function (L) { moved = now(); for (var i = 0; i < L.length; i++) if (L[i].addedNodes.length) { clearTimeout(rescan); rescan = setTimeout(scan, 1500); break; } }).observe(d.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style', 'open', 'hidden', 'aria-expanded'] }); } catch (e) {}
	var rescan = null;
	function nameOf(el) { var c = el.closest ? el.closest('a,button,[role=button],summary,input,label') || el : el; return c.tagName.toLowerCase() + (c.id ? '#' + c.id : '') + ' ' + words(c.getAttribute('aria-label') || (/INPUT|TEXTAREA|SELECT/.test(c.tagName) ? c.type : c.textContent), 60); }
	d.addEventListener('click', function (e) {
		if (useOnly || !e.isTrusted || !pg || !e.target.closest) return;
		tapped(e);
		var n = now(), t = e.target, field = t.closest('input:not([type=submit]):not([type=button]),textarea,select,label,option,video,audio,iframe,canvas,[contenteditable]');
		burst = burst.filter(function (b) { return n - b.t < 1200 && Math.abs(b.x - e.clientX) < 30 && Math.abs(b.y - e.clientY) < 30; });
		burst.push({ t: n, x: e.clientX, y: e.clientY });
		if (burst.length === 4 && !field) sig('rage', nameOf(t), n);
		if (field || burst.length > 1 || (w.getSelection && String(w.getSelection()))) return;
		var c = t.closest('a,button,[role=button],input[type=submit],input[type=button]'), href = c && c.tagName === 'A' ? c.getAttribute('href') || '' : '';
		if (!c && w.getComputedStyle(t).cursor !== 'pointer') return;
		if (href && href.charAt(0) !== '#') return; // a real link: the browser leaves, opens a tab or starts a download
		var y = w.pageYOffset, u = location.href, id = pg.id;
		setTimeout(function () { if (pg.id === id && moved < n && w.pageYOffset === y && location.href === u && d.visibilityState === 'visible' && d.hasFocus() && !(d.activeElement && /INPUT|TEXTAREA|SELECT/.test(d.activeElement.tagName))) sig('dead', nameOf(t), n); }, 1500);
	}, true);
	w.addEventListener('error', function (e) {
		var t = e.target;
		if (t && t !== w && t.tagName) { var src = t.src || t.href || ''; if (/^(SCRIPT|LINK|IMG)$/.test(t.tagName) && src.indexOf(location.origin) === 0) sig('broken', t.tagName.toLowerCase() + ' ' + src.split('?')[0]); return; }
		if (!e.message || /^Script error/.test(e.message) || /extension:|ResizeObserver loop/.test((e.filename || '') + e.message)) return; // other people's scripts and browser add-ons
		sig('error', words(e.message, 180) + (e.filename ? ' @ ' + e.filename.split('?')[0].replace(location.origin, '') + ':' + e.lineno : ''));
	}, true);
	w.addEventListener('unhandledrejection', function (e) { var r = e.reason, m = r && (r.message || r); if (typeof m === 'string' && !/extension:|AbortError|Failed to fetch|Load failed|NetworkError/.test(m)) sig('error', words(m, 200)); });

	/* copying a phone number, email, address or a part you marked. Only WHICH part is noted: the copied text and the clipboard are never read. */
	function copied(k) { if (pg && !pg.sg.some(function (x) { return x[1] === 'copy' && x[2] === k && now() - x[0] < 5000; })) sig('copy', k); }
	d.addEventListener('copy', function () {
		try {
			var s = w.getSelection(); if (!s || !s.rangeCount || s.isCollapsed) return;
			var mine = ''; marked(function (el, m) { if (!mine && s.containsNode(el, true)) mine = words(m[1], 80); });
			if (mine) return copied(mine);
			var L = d.querySelectorAll('[data-cbs-copy],[data-cbs-success],address,a[href^="tel:"],a[href^="mailto:"]'), i, k;
			for (i = 0; i < L.length; i++) if (s.containsNode(L[i], true)) {
				k = L[i].getAttribute('data-cbs-copy') || L[i].getAttribute('data-cbs-success') || (L[i].tagName === 'ADDRESS' ? 'address' : /^tel:/i.test(L[i].getAttribute('href')) ? 'phone' : 'email');
				return copied(k);
			}
		} catch (e) {}
	});

	/* speed */
	function watch(type, fn, o) { try { new PerformanceObserver(function (l) { l.getEntries().forEach(fn); }).observe(Object.assign({ type: type, buffered: true }, o || {})); } catch (e) {} }
	var shift = 0, shiftT = 0, shiftA = 0, first = '';
	function pf(k, v) { if (pg && pg.id === first && v > (pg.pf[k] === undefined ? -1 : pg.pf[k])) pg.pf[k] = Math.round(v); } // page loads only
	function speed() {
		try { if (PerformanceObserver.supportedEntryTypes.indexOf('layout-shift') > -1) pf('cls', 0); } catch (e) {}
		watch('largest-contentful-paint', function (e) { pf('lcp', e.startTime); });
		watch('layout-shift', function (e) { if (e.hadRecentInput) return; if (e.startTime - shiftT > 1000 || e.startTime - shiftA > 5000) { shift = 0; shiftA = e.startTime; } shiftT = e.startTime; shift += e.value; pf('cls', shift * 1000); }); // thousandths
		watch('event', function (e) { if (e.interactionId) pf('inp', e.duration); }, { durationThreshold: 40 });
	}
	function nav() { try { var n = performance.getEntriesByType('navigation')[0]; if (n) { pf('ttfb', n.responseStart); if (n.loadEventEnd) pf('ld', n.loadEventEnd); } var c = navigator.connection; if (c && c.effectiveType && pg) pg.pf.net = c.effectiveType; } catch (e) {} }

	function ping(leaving) {
		if (!pg) return;
		if (clock) tickNow();
		if (!pg.v) { if (!cur) return; pg.v = cur.v; }
		if (leaving) pg.x = 1;
		if (pg.id === first) nav();
		var n = now(), sum = [pg.en, pg.ac, pg.sg.length, pg.dp, pg.x].join();
		if (sum === pg.sent) return; // nothing happened since the last one
		pg.sent = sum;
		var body = JSON.stringify({ type: 'ping', payload: { website: ID, pv: pg.id, visit: pg.v, url: pg.url, now: n, tab: tab.id, op: opener, nav: pg.nav, ver: pg.ver, en: pg.en, vi: pg.vi, el: n - pg.t, dp: pg.dp, ac: pg.ac, hw: pg.hw, la: pg.la,
			ex: pg.x, vw: w.innerWidth, ph: (d.scrollingElement || d.documentElement).scrollHeight, pf: pg.pf, es: pg.es, sp: { a: pg.a, v: pg.s }, at: pg.at, sg: pg.sg.slice(-20) } });
		try { if (leaving && navigator.sendBeacon && navigator.sendBeacon(ep('ping'), new Blob([body], { type: 'text/plain' }))) return; } catch (e) {}
		try { toServer(body, body.length < 60000, 'ping').then(function (j) { if (j && j.real) real(j.real); }).catch(function () {}); } catch (e) {}
	}
	function tickNow() { var n = pg.next; pg.next = 1e15; tick(); pg.next = n; }
	d.addEventListener('visibilitychange', function () { if (d.visibilityState === 'hidden') { run(false); ping(false); } else run(true); });
	w.addEventListener('pagehide', function () { ping(true); run(false); });
	w.addEventListener('pageshow', function (e) { if (!e.persisted) return; ask(); var v = pg ? pg.v : ''; if (over(now())) again(); else { open('back'); pg.v = v; } run(d.visibilityState === 'visible'); }); // the browser's own copy of the page came back

	view();
	first = pg.id; if (d.visibilityState === 'visible') speed(); // a page opened behind another one has no meaningful paint time
	if (d.visibilityState === 'visible') run(true);
	function ready() { scan(); depth(); if (d.body && /\berror404\b/.test(d.body.className)) sig('nf', d.referrer.split('?')[0]); }
	if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', ready); else ready();

	/* ---- once per visit: IP / ISP / browser version / device model ---- */
	function post(path, o) {
		try { return fetch(API + path, { method: 'POST', mode: 'cors', credentials: 'omit', keepalive: true, headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(o) }); } catch (e) { return Promise.reject(e); }
	}
	function beacon(path, o) {
		var body = JSON.stringify(o);
		try { if (navigator.sendBeacon && navigator.sendBeacon(API + path, new Blob([body], { type: 'text/plain' }))) return; } catch (e) {}
		post(path, o).catch(function () {});
	}
	function hints() {
		var u = navigator.userAgentData;
		if (!u || !u.getHighEntropyValues) return Promise.resolve({});
		return Promise.race([
			u.getHighEntropyValues(['platformVersion', 'model', 'fullVersionList']).then(function (h) { return { fv: h.fullVersionList || [], pf: h.platform || '', pv: h.platformVersion || '', md: h.model || '', mb: !!h.mobile }; }).catch(function () { return {}; }),
			new Promise(function (r) { setTimeout(function () { r({}); }, 1500); })
		]);
	}
	function who(s) {
		var sent = null;
		try { sent = JSON.parse(ss.getItem('cbv_sent') || 'null'); } catch (e) {}
		if (sent && sent.v === s.v) return; // already told for this visit
		hints().then(function (ch) { return post('who', { s: s.s, v: s.v, vid: vid, ch: ch, p: location.pathname, r: d.referrer.slice(0, 300) }); })
			.then(function (r) { return r.json(); }).then(function (j) { if (j && j.ok) try { ss.setItem('cbv_sent', JSON.stringify({ v: s.v })); } catch (e) {} }).catch(function () {});
	}

	/* ---- clicks ---- */
	var FILE = /\.(pdf|docx?|xlsx?|pptx?|zip|rar|7z|csv|rtf|odt|ods|epub|mp3|m4a|wav|mp4|mov|ics|heic|jpe?g|png|gif|webp)$/i;
	function onClick(e) {
		var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
		if (!a) return;
		var href = a.getAttribute('href') || '';
		if (!href || href.charAt(0) === '#' || /^javascript:/i.test(href)) return;
		var u;
		try { u = new URL(a.href, location.href); } catch (x) { return; }
		if (/^https?:$/.test(u.protocol) && (a.target === '_blank' || e.ctrlKey || e.metaKey || e.shiftKey || e.button === 1) && u.hostname === location.hostname) put(ls, 'cbs_open', { u: u.href.split('#')[0], t: Date.now(), tab: tab.id });
		if (cur && !u.hash && /^https?:$/.test(u.protocol) && u.hostname.replace(/^www\./, '') !== host && OWN[u.hostname.replace(/^www\./, '')] && !FILE.test(u.pathname)) {
			a.href = u.href + '#cbj-' + cur.v + '-' + Date.now().toString(36);
			setTimeout(function () { a.setAttribute('href', href); }, 500);
		}
		var type = '';
		if (/^https?:$/.test(u.protocol) && FILE.test(u.pathname)) type = 'download';
		else if (/^(mailto|tel|sms):$/.test(u.protocol)) type = 'outbound';
		else if (/^https?:$/.test(u.protocol) && u.hostname.replace(/^www\./, '') !== host) type = 'outbound';
		if (!type) return;
		var url = u.href.slice(0, 700);
		send(type, type === 'download' ? { file: url } : { url: url });
		var s = cur || {};
		beacon('click', { s: s.s || '', v: s.v || '', vid: vid, ty: type, u: url, pg: location.pathname + location.search });
	}
	d.addEventListener('click', onClick, true);
	d.addEventListener('auxclick', function (e) { if (e.button === 1) onClick(e); }, true);

	/* ---- forms (conversions): only the form's name, never what was typed ---- */
	function formName(f) {
		var nm = f.getAttribute('data-form') || f.getAttribute('name') || f.id || f.getAttribute('aria-label') || '';
		if (!nm) { try { nm = new URL(f.action || location.href).pathname; } catch (x) { nm = 'form'; } }
		return String(nm).slice(0, 80);
	}
	var gfSeen = {};
	function gf(id) { if (useOnly || gfSeen[id]) return; gfSeen[id] = 1; formOk('gf-' + id); }
	function late() {
		if (w.jQuery) { try { w.jQuery(d).on('gform_confirmation_loaded', function (ev, id) { gf(id); }); } catch (x) {} }
		var conf = d.querySelector('[id^="gform_confirmation_message_"]'); // Gravity Forms without AJAX: the confirmation shows on the next page load
		if (conf) gf(conf.id.replace('gform_confirmation_message_', ''));
	}
	if (d.readyState === 'complete') late(); else w.addEventListener('load', late);
	function skipForm(f) { return useOnly || !f || f.tagName !== 'FORM' || f.getAttribute('role') === 'search' || /search/i.test(f.className + ' ' + f.id + ' ' + (f.getAttribute('action') || '')) || f.hasAttribute('data-cbs-private'); }
	function stage(f) { return /^gform_\d+$/.test(f.id) ? f.id.replace('gform_', 'gf-') : formName(f); }
	var begun = {};
	d.addEventListener('input', function (e) { // started: the first thing typed or chosen (what it was is not looked at)
		var f = e.isTrusted && e.target.form; if (skipForm(f)) return;
		var n = stage(f); if (begun[n]) return; begun[n] = 1;
		send('form-start', { form: n, page: location.pathname });
	}, true);
	d.addEventListener('invalid', function (e) { var f = e.target.form; if (!skipForm(f)) sigOnce('formerr', stage(f)); }, true);
	var told = {};
	function sigOnce(k, i) { if (told[k + i] && Date.now() - told[k + i] < 3000) return; told[k + i] = Date.now(); sig(k, i); }
	d.addEventListener('submit', function (e) { // pressed Send. Whether it worked is known only from what comes back
		var f = e.target; if (skipForm(f)) return;
		var n = stage(f);
		delete gfSeen[n.replace('gf-', '')];
		var go = h16().slice(0, 8); // this sending; the confirmation carries the same mark
		send('form-attempt', { form: n, page: location.pathname, go: go });
		put(ss, 'cbs_form', { n: n, t: Date.now(), p: location.pathname, go: go });
	}, true);
	function formOk(n) { var p = get(ss, 'cbs_form'); try { ss.removeItem('cbs_form'); } catch (x) {} send('form', { form: String(n).slice(0, 80), page: location.pathname, go: p && Date.now() - p.t < 6e5 && (p.n === n || !/^gf-/.test(n)) ? p.go : undefined }); }
	d.addEventListener('wpcf7mailsent', function (e) { formOk('cf7-' + ((e.detail && e.detail.contactFormId) || '')); });
	d.addEventListener('wpcf7invalid', function (e) { sigOnce('formerr', 'cf7-' + ((e.detail && e.detail.contactFormId) || '')); });
	d.addEventListener('cbs:form-success', function (e) { formOk((e.detail && e.detail.form) || 'form'); }); // for a page's own forms
	d.addEventListener('cbs:form-error', function (e) { sigOnce('formerr', (e.detail && e.detail.form) || 'form'); });
	function back() { // the page after the form
		var p = get(ss, 'cbs_form');
		if (p && Date.now() - p.t < 120000 && !/^gf-/.test(p.n)) {
			if (/[?&](sent=(1|ok|true)\b|_qf_ThankYou_display=)/.test(location.search) || /\/(thanks|thank-you[^\/]*|success|confirmation)\/?$/i.test(location.pathname) || d.querySelector('[data-cbs-form-success]')) formOk(p.n);
			else if (/[?&]sent=(fail|empty|0|error)\b/.test(location.search)) { sigOnce('formerr', p.n); try { ss.removeItem('cbs_form'); } catch (x) {} }
		}
		var bad = d.querySelector('.gform_validation_error,.gform_validation_errors'); if (bad) { var g = bad.closest('.gform_wrapper'); sigOnce('formerr', g ? g.id.replace('gform_wrapper_', 'gf-') : 'form'); }
		if (w.jQuery) try {
			w.jQuery(d).on('gform_post_render', function (ev, id) { if (d.querySelector('#gform_wrapper_' + id + '.gform_validation_error,#gform_wrapper_' + id + ' .gform_validation_errors')) sigOnce('formerr', 'gf-' + id); });
			w.jQuery(d).on('wpformsAjaxSubmitSuccess', function (ev) { formOk('wpforms-' + (w.jQuery(ev.target).data('formid') || '')); });
			w.jQuery(d).on('submit_success', function (ev) { if (ev.target && ev.target.tagName === 'FORM') formOk(formName(ev.target)); });
		} catch (x) {}
	}
	if (d.readyState === 'complete') back(); else w.addEventListener('load', back);
	w.addEventListener('blur', function () { setTimeout(function () { // the donation form is a frame: clicking into it is all a page can know
		var f = d.activeElement; if (useOnly || begun.gift || !giftFrame(f)) return;
		begun.gift = 1; send('donation-start', { page: location.pathname });
	}, 0); });
})(window, document);
