
(function () {
	'use strict';
	var C = window.CBV || {};
	var APP = document.getElementById('cbv-app');
	var X = window.CBVX = {}; // shared with intel.js (see the end of this file)
	function finder() { if (X.finder) X.finder(); }
	if (!APP) return;
	var SITES = {};
	C.sites.forEach(function (s) { SITES[s.k] = s; });
	var TZ = C.tz || 'UTC', FIRST = C.first || new Date().toISOString().slice(0, 10); // the first day we have numbers for

	/* ================= helpers ================= */
	function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
	function nf(n) { return (n || 0).toLocaleString('en-US'); }
	function pct(a, b) { return b ? (Math.round(a / b * 1000) / 10) + '%' : '0%'; }
	function $(s, r) { return (r || document).querySelector(s); }
	function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
	var PARTS = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23', weekday: 'short' });
	function parts(ms) { var p = {}; PARTS.formatToParts(new Date(ms)).forEach(function (x) { p[x.type] = x.value; }); return p; }
	function fdt(ms) { var p = parts(ms); return p.day + ' ' + p.month + ' ' + p.year + ' ' + p.hour + ':' + p.minute + ':' + p.second; }
	/* this person's own choices on this device: date style, clock, light or dark, compact list, tiles… (Settings → Display). fdt() above stays as it is: exports use it. */
	function prefs() { try { return JSON.parse(localStorage.getItem('cbv_prefs') || '{}') || {}; } catch (e) { return {}; } }
	function pref(k, d) { var p = prefs(); return p[k] == null ? d : p[k]; }
	function setPref(k, v) { try { var p = prefs(); if (v == null) delete p[k]; else p[k] = v; localStorage.setItem('cbv_prefs', JSON.stringify(p)); } catch (e) {} readPrefs(); }
	var MDY = false, H12 = false;
	function readPrefs() { MDY = pref('df', 'dmy') === 'mdy'; H12 = pref('tf', '24') === '12'; }
	readPrefs();
	function theme() { var t = pref('theme', 'auto'), dark = t === 'dark' || (t === 'auto' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches); document.documentElement.classList.toggle('cbv-dark', dark); }
	theme();
	try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', theme); } catch (e) {}
	function dm(d, m) { return MDY ? m + ' ' + d : d + ' ' + m; }
	function hm(p, sec) { var h = +p.hour; return (H12 ? (h % 12 || 12) : p.hour) + ':' + p.minute + (sec ? ':' + p.second : '') + (H12 ? (h < 12 ? ' AM' : ' PM') : ''); }
	function fds(ms) { var p = parts(ms); return dm(p.day, p.month) + ' ' + hm(p, 1); }
	function ftm(ms) { return hm(parts(ms), 1); }
	function fdm(ms) { var p = parts(ms); return dm(p.day, p.month) + ' ' + hm(p); }
	/* "Today 14:05:09", "Yesterday …", "28 Dec …" and "3 minutes ago" */
	function fday(ms) { var d = ymd(ms), t = today(); return (d === t ? 'Today' : d === ymdAdd(t, -1) ? 'Yesterday' : dayLabel(d)) + ' ' + ftm(ms); }
	function ago(ms) {
		var s = Math.max(0, Math.round((Date.now() - ms) / 1000)), w = function (n, u) { return n + ' ' + u + (n === 1 ? '' : 's') + ' ago'; };
		return s < 45 ? 'just now' : s < 3600 ? w(Math.max(1, Math.round(s / 60)), 'minute') : s < 86400 ? w(Math.round(s / 3600), 'hour') : w(Math.round(s / 86400), 'day');
	}
	var YMD = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });
	function ymd(ms) { return YMD.format(new Date(ms)); }
	function hourOf(ms) { return +parts(ms).hour; }
	function ymdAdd(d, n) { var t = new Date(d + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); }
	function dayLabel(d) { var t = new Date(d + 'T12:00:00Z'); return dm(t.getUTCDate(), ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][t.getUTCMonth()]); }
	function wdLabel(d) { return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(d + 'T12:00:00Z').getUTCDay()] + ' ' + dayLabel(d); }
	function today() { return ymd(Date.now()); }
	function dur(ms) {
		var s = Math.round(ms / 1000);
		if (s < 60) return s + (s === 1 ? ' second' : ' seconds');
		var m = Math.floor(s / 60), r = s % 60;
		if (m < 60) return m + (m === 1 ? ' min ' : ' mins ') + r + (r === 1 ? ' sec' : ' secs');
		var h = Math.floor(m / 60);
		return h + (h === 1 ? ' hour ' : ' hours ') + (m % 60) + ' mins';
	}
	function sdur(ms) { var s = Math.round(ms / 1000); if (s < 60) return s + 's'; var m = Math.floor(s / 60); if (m < 60) return m + 'm ' + ('0' + s % 60).slice(-2) + 's'; return Math.floor(m / 60) + 'h ' + ('0' + m % 60).slice(-2) + 'm'; }
	var DN = null;
	try { DN = new Intl.DisplayNames(['en'], { type: 'region' }); } catch (e) {}
	function cname(cc) { if (!cc) return ''; try { return DN ? DN.of(cc) : cc; } catch (e) { return cc; } }
	function flag(cc) { if (!cc || cc.length !== 2) return ''; return String.fromCodePoint(0x1F1E6 + cc.charCodeAt(0) - 65, 0x1F1E6 + cc.charCodeAt(1) - 65); }
	var REG = { 'US-AL': 'Alabama', 'US-AK': 'Alaska', 'US-AZ': 'Arizona', 'US-AR': 'Arkansas', 'US-CA': 'California', 'US-CO': 'Colorado', 'US-CT': 'Connecticut', 'US-DE': 'Delaware', 'US-DC': 'District of Columbia', 'US-FL': 'Florida', 'US-GA': 'Georgia', 'US-HI': 'Hawaii', 'US-ID': 'Idaho', 'US-IL': 'Illinois', 'US-IN': 'Indiana', 'US-IA': 'Iowa', 'US-KS': 'Kansas', 'US-KY': 'Kentucky', 'US-LA': 'Louisiana', 'US-ME': 'Maine', 'US-MD': 'Maryland', 'US-MA': 'Massachusetts', 'US-MI': 'Michigan', 'US-MN': 'Minnesota', 'US-MS': 'Mississippi', 'US-MO': 'Missouri', 'US-MT': 'Montana', 'US-NE': 'Nebraska', 'US-NV': 'Nevada', 'US-NH': 'New Hampshire', 'US-NJ': 'New Jersey', 'US-NM': 'New Mexico', 'US-NY': 'New York', 'US-NC': 'North Carolina', 'US-ND': 'North Dakota', 'US-OH': 'Ohio', 'US-OK': 'Oklahoma', 'US-OR': 'Oregon', 'US-PA': 'Pennsylvania', 'US-RI': 'Rhode Island', 'US-SC': 'South Carolina', 'US-SD': 'South Dakota', 'US-TN': 'Tennessee', 'US-TX': 'Texas', 'US-UT': 'Utah', 'US-VT': 'Vermont', 'US-VA': 'Virginia', 'US-WA': 'Washington', 'US-WV': 'West Virginia', 'US-WI': 'Wisconsin', 'US-WY': 'Wyoming', 'US-PR': 'Puerto Rico',
		'CA-AB': 'Alberta', 'CA-BC': 'British Columbia', 'CA-MB': 'Manitoba', 'CA-NB': 'New Brunswick', 'CA-NL': 'Newfoundland and Labrador', 'CA-NS': 'Nova Scotia', 'CA-ON': 'Ontario', 'CA-PE': 'Prince Edward Island', 'CA-QC': 'Quebec', 'CA-SK': 'Saskatchewan', 'CA-NT': 'Northwest Territories', 'CA-NU': 'Nunavut', 'CA-YT': 'Yukon',
		'IL-JM': 'Jerusalem', 'IL-TA': 'Tel Aviv', 'IL-HA': 'Haifa', 'IL-M': 'Central District', 'IL-D': 'Southern District', 'IL-Z': 'Northern District', 'GB-ENG': 'England', 'GB-SCT': 'Scotland', 'GB-WLS': 'Wales', 'GB-NIR': 'Northern Ireland' };
	function rname(rg) { return rg ? (REG[rg] || rg.replace(/^[A-Z]{2}-/, '')) : ''; }
	function place(v) { return [v.ct, rname(v.rg), cname(v.cc)].filter(Boolean).join(', '); }
	var BR = { chrome: 'Chrome', crios: 'Chrome for iOS', ios: 'Safari (iOS)', safari: 'Safari', firefox: 'Firefox', fxios: 'Firefox for iOS', 'edge-chromium': 'Edge', 'edge-ios': 'Edge for iOS', edge: 'Edge', samsung: 'Samsung Internet', facebook: 'Facebook app', instagram: 'Instagram app', opera: 'Opera', 'opera-mini': 'Opera Mini', 'chromium-webview': 'Android WebView', 'ios-webview': 'iOS WebView', android: 'Android browser', yandexbrowser: 'Yandex', silk: 'Silk', miui: 'MIUI browser', duckduckgo: 'DuckDuckGo', brave: 'Brave' };
	function bname(b) { return BR[b] || (b ? b.charAt(0).toUpperCase() + b.slice(1) : 'Unknown'); }
	function devName(d) { return { mobile: 'Mobile', desktop: 'Desktop', laptop: 'Laptop', tablet: 'Tablet' }[d] || (d || 'Unknown'); }
	function platform(d) { return d === 'mobile' ? 'Mobile' : d === 'tablet' ? 'Tablet' : d ? 'Desktop' : 'Unknown'; }
	function sys1(v) { return v.x && v.x.br ? v.x.br + (v.x.osv ? ' / ' + v.x.osv : '') : bname(v.b) + (v.os ? ' / ' + v.os : ''); }
	function sys2(v) {
		if (v.x && v.x.md) return v.x.md;
		if (v.os === 'iOS') return v.dv === 'tablet' ? 'Apple iPad' : 'Apple iPhone';
		if (v.os === 'Mac OS') return 'Apple Mac';
		return devName(v.dv);
	}
	/* small device / system / browser pictures for the System line (our own simple drawings) */
	var DEV = { mobile: 'M7 1h10a2 2 0 0 1 2 2v18a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V3a2 2 0 0 1 2-2zm0 3v14h10V4H7z', tablet: 'M5 1h14a2 2 0 0 1 2 2v18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V3a2 2 0 0 1 2-2zm0 3v15h14V4H5z',
		laptop: 'M4 5h16a1 1 0 0 1 1 1v10H3V6a1 1 0 0 1 1-1zm1 2v7h14V7H5zM1 17h22v1a1 1 0 0 1-1 1H2a1 1 0 0 1-1-1v-1z', desktop: 'M3 3h18a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1h-7v2h3v2H7v-2h3v-2H3a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zm1 2v10h16V5H4z' };
	function disc(c, l, fs) { return '<circle cx="12" cy="12" r="11" fill="' + c + '"/>' + (l ? '<text x="12" y="' + (fs ? 15.5 : 16.6) + '" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="' + (fs || 14) + '" font-weight="700" fill="#fff">' + l + '</text>' : ''); }
	var BRI = {
		chrome: '<circle cx="12" cy="12" r="11" fill="#db4437"/><path fill="#ffcd40" d="M12 12L21.53 6.5A11 11 0 0 1 12 23z"/><path fill="#0f9d58" d="M12 12v11A11 11 0 0 1 2.47 6.5z"/><circle cx="12" cy="12" r="5.2" fill="#fff"/><circle cx="12" cy="12" r="4" fill="#4285f4"/>',
		safari: '<circle cx="12" cy="12" r="11" fill="#1e9bf0"/><circle cx="12" cy="12" r="9" fill="none" stroke="#fff" stroke-width="1"/><path fill="#ff3b30" d="M17 7l-3.6 6.4-2.8-2.8z"/><path fill="#fff" d="M7 17l3.6-6.4 2.8 2.8z"/>',
		firefox: '<circle cx="12" cy="12" r="11" fill="#ff7139"/><circle cx="13" cy="11" r="6" fill="#7542e5"/><path fill="#ffbd4f" d="M3 9c2 0 3 1 4 3s3 4 6 4 5-2 6-4c0 6-3 10-8 10S2 17 3 9z"/>',
		edge: disc('#0f78d4', 'e', 16), samsung: disc('#6a4fd8', 'S'), opera: '<circle cx="12" cy="12" r="11" fill="#ff1b2d"/><ellipse cx="12" cy="12" rx="4" ry="6.6" fill="#fff"/>',
		facebook: disc('#1877f2', 'f', 16), instagram: disc('#d6249f', 'ig', 11), duckduckgo: disc('#de5833', 'D'), brave: disc('#fb542b', 'B'), yandexbrowser: disc('#fc3f1d', 'Y'),
		other: '<circle cx="12" cy="12" r="11" fill="#8a96a6"/><path fill="none" stroke="#fff" stroke-width="1.4" d="M3 12h18M12 3c-5 5-5 13 0 18M12 3c5 5 5 13 0 18"/>'
	};
	var BRK = { crios: 'chrome', 'chromium-webview': 'chrome', android: 'chrome', ios: 'safari', 'ios-webview': 'safari', fxios: 'firefox', 'edge-chromium': 'edge', 'edge-ios': 'edge', 'opera-mini': 'opera' };
	function sysIcons(v) {
		var dv = DEV[v.dv] ? v.dv : 'desktop', os = String(v.os || ''), osm = '', b = BRK[v.b] || v.b;
		if (/windows/i.test(os)) osm = '<svg viewBox="0 0 24 24" class="os"><path fill="#0a78d4" d="M3 4h8v8H3zM13 4h8v8h-8zM3 14h8v7H3zM13 14h8v7h-8z"/></svg>';
		else if (/android/i.test(os)) osm = '<svg viewBox="0 0 24 24" class="os"><path fill="#3ba55d" d="M6 18a1 1 0 0 0 1 1h1v3a1.5 1.5 0 0 0 3 0v-3h2v3a1.5 1.5 0 0 0 3 0v-3h1a1 1 0 0 0 1-1V8H6v10zM3.5 8A1.5 1.5 0 0 0 2 9.5v7a1.5 1.5 0 0 0 3 0v-7A1.5 1.5 0 0 0 3.5 8zm17 0A1.5 1.5 0 0 0 19 9.5v7a1.5 1.5 0 0 0 3 0v-7A1.5 1.5 0 0 0 20.5 8zM6 7h12a6 6 0 0 0-12 0zm3-2.5h1v1H9zm5 0h1v1h-1z"/></svg>';
		else if (/^ios/i.test(os)) osm = '<small>iOS</small>';
		else if (/mac/i.test(os)) osm = '<small>mac</small>';
		else if (/linux|chrome os/i.test(os)) osm = '<small>' + (/chrome/i.test(os) ? 'cros' : 'lnx') + '</small>';
		return '<span class="cbv-si" title="' + esc(devName(v.dv) + ' · ' + (v.os || 'Unknown system') + ' · ' + bname(v.b)) + '"><svg viewBox="0 0 24 24" class="dv"><path d="' + DEV[dv] + '"/></svg>' + osm + '<svg viewBox="0 0 24 24" class="br">' + (BRI[b] || BRI.other) + '</svg></span>';
	}
	function host(s) { return (SITES[s] || {}).host || ''; }
	function purl(v, p) { return 'https://' + host(p[4] || v.s) + p[1] + (p[2] ? '?' + p[2] : ''); }
	function shortSite(s) { return (SITES[s] || {}).name || s; }
	function qparse(q) { var o = {}; (q || '').split('&').forEach(function (kv) { if (!kv) return; var i = kv.indexOf('='); var k = i < 0 ? kv : kv.slice(0, i); var val = i < 0 ? '' : kv.slice(i + 1); try { k = decodeURIComponent(k.replace(/\+/g, ' ')); val = decodeURIComponent(val.replace(/\+/g, ' ')); } catch (e) {} o[k.toLowerCase()] = val; }); return o; }
	function safeUrl(u) { return /^(https?:|mailto:|tel:|sms:)/i.test(u || '') ? u : ''; }
	function link(u, txt, cls) { var s = safeUrl(u); return s ? '<a href="' + esc(s) + '" target="_blank" rel="noopener noreferrer"' + (cls ? ' class="' + cls + '"' : '') + '>' + esc(txt == null ? u : txt) + '</a>' : esc(txt == null ? u : txt); }
	function toast(msg) { var t = document.createElement('div'); t.className = 'cbv-toast'; t.textContent = msg; document.body.appendChild(t); setTimeout(function () { t.remove(); }, 2600); }
	var COPYING = false;
	function csv(name, rows) { // the same rows make the file and the copied table
		var safe = function (c) { c = c == null ? '' : String(c); return /^\s*[=+@\t\r]|^\s*-(?![\d.,]+%?$)/.test(c) ? "'" + c : c; }; // text from visitors must not run as a formula in a spreadsheet; plain negative numbers stay
		if (COPYING) {
			var tx = rows.map(function (r) { return r.map(function (c) { return safe(c).replace(/[\t\r\n]+/g, ' '); }).join('\t'); }).join('\n');
			copyText(tx, 'Table copied: ' + nf(Math.max(0, rows.length - 1)) + ' rows'); return;
		}
		if (st && SCOPED[st.view]) name += '-' + st.sc + (st.f.length ? '-filtered' : '');
		var s = rows.map(function (r) { return r.map(function (c) { c = safe(c); return /[",\n\r]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(','); }).join('\r\n');
		var b = new Blob(['﻿' + s], { type: 'text/csv;charset=utf-8' });
		var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name + '.csv'; document.body.appendChild(a); a.click();
		setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
	}
	function copyText(t, msg) { try { navigator.clipboard.writeText(t).then(function () { toast(msg || 'Copied'); }, function () { prompt('Copy:', t); }); } catch (e) { prompt('Copy:', t); } }
	function loadScript(src) { return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }
	var leafletP = null, chartP = null;
	function leaflet() {
		if (!leafletP) { var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = C.leaflet.css; document.head.appendChild(l); leafletP = loadScript(C.leaflet.js); }
		return leafletP;
	}
	function chartjs() { if (!chartP) chartP = loadScript(C.chart); return chartP; }
	var IC = {
		game: 'M21 6H3c-1.1 0-2 .9-2 2v8c0 1.1.9 2 2 2h18c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zm-10 7H8v3H6v-3H3v-2h3V8h2v3h3v2zm4.5 2c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zm4-3c-.83 0-1.5-.67-1.5-1.5S18.67 9 19.5 9s1.5.67 1.5 1.5-.67 1.5-1.5 1.5z',
		home: 'M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z', clock: 'M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67z', out: 'M19 19H5V5h7V3H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2v-7h-2v7zM14 3v2h3.59l-9.83 9.83 1.41 1.41L19 6.41V10h2V3h-7z', sum: 'M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z', page: 'M14 2H6c-1.1 0-2 .9-2 2v16c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z',
		src: 'M16 6l2.29 2.29-4.88 4.88-4-4L2 16.59 3.41 18l6-6 4 4 6.3-6.29L22 12V6z', heat: 'M13.5.67s.74 2.65.74 4.8c0 2.06-1.35 3.73-3.41 3.73-2.07 0-3.63-1.67-3.63-3.73l.03-.36C5.21 7.51 4 10.62 4 14c0 4.42 3.58 8 8 8s8-3.58 8-8C20 8.61 17.41 3.8 13.5.67z',
		act: 'M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z',
		path: 'M19 15l-6 6-1.42-1.42L15.17 16H4V4h2v10h9.17l-3.59-3.58L13 9l6 6z', pv: 'M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z',
		key: 'M12.65 10C11.83 7.67 9.61 6 7 6c-3.31 0-6 2.69-6 6s2.69 6 6 6c2.61 0 4.83-1.67 5.65-4H17v4h4v-4h2v-4H12.65zM7 14c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2z', came: 'M3.9 12c0-1.71 1.39-3.1 3.1-3.1h4V7H7c-2.76 0-5 2.24-5 5s2.24 5 5 5h4v-1.9H7c-1.71 0-3.1-1.39-3.1-3.1zM8 13h8v-2H8v2zm9-6h-4v1.9h4c1.71 0 3.1 1.39 3.1 3.1s-1.39 3.1-3.1 3.1h-4V17h4c2.76 0 5-2.24 5-5s-2.24-5-5-5z',
		dl: 'M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z', exit: 'M10.09 15.59L11.5 17l5-5-5-5-1.41 1.41L12.67 11H3v2h9.67l-2.58 2.59zM19 3H5c-1.11 0-2 .9-2 2v4h2V5h14v14H5v-4H3v4c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2z',
		map: 'M20.5 3l-.16.03L15 5.1 9 3 3.36 4.9c-.21.07-.36.25-.36.48V20.5c0 .28.22.5.5.5l.16-.03L9 18.9l6 2.1 5.64-1.9c.21-.07.36-.25.36-.48V3.5c0-.28-.22-.5-.5-.5zM15 19l-6-2.11V5l6 2.11V19z', ip: 'M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z',
		bot: 'M20 9V7c0-1.1-.9-2-2-2h-3c0-1.66-1.34-3-3-3S9 3.34 9 5H6c-1.1 0-2 .9-2 2v2c-1.66 0-3 1.34-3 3s1.34 3 3 3v4c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2v-4c1.66 0 3-1.34 3-3s-1.34-3-3-3zM7.5 11.5c0-.83.67-1.5 1.5-1.5s1.5.67 1.5 1.5S9.83 13 9 13s-1.5-.67-1.5-1.5zM16 17H8v-2h8v2zm-1-4c-.83 0-1.5-.67-1.5-1.5S14.17 10 15 10s1.5.67 1.5 1.5S15.83 13 15 13z',
		tag: 'M21.41 11.58l-9-9C12.05 2.22 11.55 2 11 2H4c-1.1 0-2 .9-2 2v7c0 .55.22 1.05.59 1.42l9 9c.36.36.86.58 1.41.58.55 0 1.05-.22 1.41-.59l7-7c.37-.36.59-.86.59-1.41 0-.55-.23-1.06-.59-1.42zM5.5 7C4.67 7 4 6.33 4 5.5S4.67 4 5.5 4 7 4.67 7 5.5 6.33 7 5.5 7z',
		gear: 'M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z',
		goal: 'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm0-14c-3.31 0-6 2.69-6 6s2.69 6 6 6 6-2.69 6-6-2.69-6-6-6zm0 10c-2.21 0-4-1.79-4-4s1.79-4 4-4 4 1.79 4 4-1.79 4-4 4zm0-6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z',
		x: 'M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z', menu: 'M3 18h18v-2H3v2zm0-5h18v-2H3v2zm0-7v2h18V6H3z', filt: 'M10 18h4v-2h-4v2zM3 6v2h18V6H3zm3 7h12v-2H6v2z', csv: 'M19 12v7H5v-7H3v7c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2v-7h-2zm-6 .67l2.59-2.58L17 11.5l-5 5-5-5 1.41-1.41L11 12.67V3h2z',
		zoom: 'M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14zm.5-7H9v2H7v1h2v2h1v-2h2V9h-2z',
		play: 'M8 5v14l11-7z', eyeoff: 'M12 7c2.76 0 5 2.24 5 5 0 .65-.13 1.26-.36 1.83l2.92 2.92c1.51-1.26 2.7-2.89 3.43-4.75-1.73-4.39-6-7.5-11-7.5-1.4 0-2.74.25-3.98.7l2.16 2.16C10.74 7.13 11.35 7 12 7zM2 4.27l2.28 2.28.46.46C3.08 8.3 1.78 10.02 1 12c1.73 4.39 6 7.5 11 7.5 1.55 0 3.03-.3 4.38-.84l.42.42L19.73 22 21 20.73 3.27 3 2 4.27zM7.53 9.8l1.55 1.55c-.05.21-.08.43-.08.65 0 1.66 1.34 3 3 3 .22 0 .44-.03.65-.08l1.55 1.55c-.67.33-1.41.53-2.2.53-2.76 0-5-2.24-5-5 0-.79.2-1.53.53-2.2zm4.31-.78l3.15 3.15.02-.16c0-1.66-1.34-3-3-3l-.17.01z', cal: 'M19 4h-1V2h-2v2H8V2H6v2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 16H5V9h14v11zM7 11h2v2H7zm4 0h2v2h-2zm4 0h2v2h-2zm-8 4h2v2H7zm4 0h2v2h-2z', rep: 'M3 5h14v2H3zm0 6h8v2H3zm0 6h6v2H3zm13.5-6a4.5 4.5 0 1 0 2.6 8.2l2.5 2.5 1.4-1.4-2.5-2.5A4.5 4.5 0 0 0 16.5 11zm0 2a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z', help: 'M11 18h2v-2h-2v2zm1-16C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm0-14c-2.21 0-4 1.79-4 4h2c0-1.1.9-2 2-2s2 .9 2 2c0 2-3 1.75-3 5h2c0-2.25 3-2.5 3-5 0-2.21-1.79-4-4-4z'
	};
	IC.live = 'M7 2v11h3v9l7-12h-4l4-8z'; IC.board = 'M4 5h16v4H4zm0 6h7v8H4zm9 0h7v8h-7z'; IC.pixel = 'M3 3h18v18H3V3zm2 2v14h14V5H5zm5 5h4v4h-4z';
	IC.share = 'M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7c.05-.23.09-.46.09-.7s-.04-.47-.09-.7l7.05-4.11c.54.5 1.25.81 2.04.81 1.66 0 3-1.34 3-3s-1.34-3-3-3-3 1.34-3 3c0 .24.04.47.09.7L8.04 9.81C7.5 9.31 6.79 9 6 9c-1.66 0-3 1.34-3 3s1.34 3 3 3c.79 0 1.5-.31 2.04-.81l7.12 4.16c-.05.21-.08.43-.08.65 0 1.61 1.31 2.92 2.92 2.92s2.92-1.31 2.92-2.92-1.31-2.92-2.92-2.92z';
	IC.star = 'M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z'; IC.copy = 'M16 1H4a2 2 0 0 0-2 2v14h2V3h12V1zm3 4H8a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2zm0 16H8V7h11v14z'; IC.tune = 'M3 17v2h6v-2H3zM3 5v2h10V5H3zm10 16v-2h8v-2h-8v-2h-2v6h2zM7 9v2H3v2h4v2h2V9H7zm14 4v-2H11v2h10zm-6-4h2V7h4V5h-4V3h-2v6z'; IC.tools = 'M22.7 19l-9.1-9.1c.9-2.3.4-5-1.5-6.9-2-2-5-2.4-7.4-1.3L9 6 6 9 1.6 4.7C.4 7.1.9 10.1 2.9 12.1c1.9 1.9 4.6 2.4 6.9 1.5l9.1 9.1c.4.4 1 .4 1.4 0l2.3-2.3c.5-.4.5-1.1.1-1.4z'; IC.tabs = 'M21 3H3a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h18a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zm0 16H3V5h10v4h8v10z';
	function ic(n) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + IC[n] + '"/></svg>'; }

	/* ================= API ================= */
	function api(path, opt) {
		opt = opt || {};
		var h = { Accept: 'application/json' };
		if (C.nonce) h['X-WP-Nonce'] = C.nonce;
		if (C.token) h['X-CBM-Token'] = C.token; if (C.own) h['X-CBV-Token'] = C.own;
		if (opt.body) h['Content-Type'] = 'application/json';
		return fetch(C.root + (C.root.indexOf('?') > -1 ? path.replace('?', '&') : path), { method: opt.method || 'GET', headers: h, credentials: 'same-origin', cache: 'no-store', body: opt.body ? JSON.stringify(opt.body) : undefined })
			.then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j && j.message || ('Error ' + r.status)); return j; }); });
	}

	/* ================= state + routing ================= */
	var st = {};
	function parseHash() {
		var h = location.hash.replace(/^#\/?/, '');
		var i = h.indexOf('?');
		var view = (i < 0 ? h : h.slice(0, i)) || 'summary';
		var q = {};
		(i < 0 ? '' : h.slice(i + 1)).split('&').forEach(function (kv) { if (!kv) return; var j = kv.indexOf('='); q[decodeURIComponent(kv.slice(0, j < 0 ? kv.length : j))] = j < 0 ? '' : decodeURIComponent(kv.slice(j + 1)); });
		var f = [];
		try { f = q.f ? JSON.parse(q.f) : []; } catch (e) { f = []; }
		var saved = {};
		try { saved = JSON.parse(localStorage.getItem('cbv_prefs') || '{}'); } catch (e) {}
		st = { view: view, q: q, sc: /^(human|all|auto)$/.test(q.sc || saved.sc || '') ? q.sc || saved.sc : 'human', cp: q.cp || saved.cp || 'prev', cf: q.cf || '', ct: q.ct || '', site: q.site || saved.site || 'all', r: q.r || '7d', cr: q.cr || '30d', from: q.from || '', to: q.to || '', day: q.day || 'last24', pp: +(q.pp || saved.pp || 50), pg: +(q.pg || 1), f: Array.isArray(f) ? f : [], tab: q.tab || '' };
		if (view === 'summary') { if (q.cr && q.cr !== 'custom') st.r = q.cr; else if (!q.r) st.r = '30d'; } // one range drives the cards, the graph and the tables; cr = the graph's own range in older addresses
		if (!SITES[st.site]) st.site = 'all';
		// addresses saved before 4.0: "real visits" is now the Human switch at the top; two sources have a clearer name
		if (!q.sc && st.f.some(function (f) { return f && f.k === 'real'; })) { if (st.f.some(function (f) { return f.k === 'real' && (f.op === 'not' ? f.v === '0' : f.v === '1'); })) { st.sc = 'human'; st.f = st.f.filter(function (f) { return f.k !== 'real'; }); } else st.sc = 'all'; }
		if (q.gv) q.gv = q.gv.replace(/^Direct(?= ·|$)/, 'Direct / Unknown').replace(/^AI Chatbot(?= ·|$)/, 'AI Referrals');
	}
	function q0(k, v) { return v === pref(k, k === 'cp' ? 'prev' : '') ? '' : v; } // what is this person's usual choice stays out of the address
	function href(view, over) {
		var o = { site: st.site, sc: st.sc, r: st.r, from: st.from, to: st.to, day: st.day, cp: q0('cp', st.cp), cf: st.cp === 'custom' ? st.cf : '', ct: st.cp === 'custom' ? st.ct : '', pp: st.pp, f: st.f.length ? JSON.stringify(st.f) : '' };
		if (view === 'group' && st.q && st.q.gd) { o.gd = st.q.gd; o.gv = st.q.gv; }
		if (view === 'page' && st.q && st.q.pu) o.pu = st.q.pu; // the one-page screen keeps its page through range / filter / paging changes
		for (var k in over) o[k] = over[k];
		if (o.r !== 'custom') { delete o.from; delete o.to; }
		var qs = [];
		for (var k2 in o) if (o[k2] !== '' && o[k2] != null && !(k2 === 'pg' && +o[k2] === 1)) qs.push(encodeURIComponent(k2) + '=' + encodeURIComponent(o[k2]));
		return '#/' + view + (qs.length ? '?' + qs.join('&') : '');
	}
	function go(view, over) { location.hash = href(view, over || {}); }
	function activityHash() { return href('activity', { gd: '', gv: '', pu: '', pg: 1, s: '', sid: '', vid: '', v: '' }); } // Visitor Activity, as the visitor screen's Back button builds it
	function setQ(over) { go(st.view, Object.assign({ tab: st.tab }, over, over.pg ? {} : { pg: 1 })); }

	var NAV = [location.hash], SCR = {}, NAVBACK = false, LASTH = location.hash;
	function onRoute() {
		var h = location.hash;
		if (h === LASTH) return;
		var main = APP && $('.cbv-main', APP);
		if (main && LASTH) SCR[LASTH] = main.scrollTop;
		LASTH = h;
		NAVBACK = NAV.length > 1 && NAV[NAV.length - 2] === h;
		if (NAVBACK) NAV.pop(); else NAV.push(h);
		if (NAV.length > 60) NAV.splice(0, NAV.length - 60);
		render(false);
		syncQuery();
	}
	window.addEventListener('hashchange', onRoute);
	window.addEventListener('popstate', onRoute);

	/* ================= data ================= */
	var cache = {};
	var GOALS = (C.goals && C.goals.length) ? C.goals : [
		{ id: 'donation', n: 'Donation', t: 'event', m: 'donation' }, { id: 'form', n: 'Form sent', t: 'event', m: 'form' },
		{ id: 'download', n: 'Download', t: 'event', m: 'download' }, { id: 'outbound', n: 'Exit link click', t: 'event', m: 'outbound' }
	];
	function rangeDays() {
		var t = today();
		switch (st.r) {
			case 'last24': return [ymdAdd(t, -1), t]; // only from a day screen's row (dayR)
			case 'today': return [t, t];
			case 'yesterday': return [ymdAdd(t, -1), ymdAdd(t, -1)];
			case '30d': return [ymdAdd(t, -29), t];
			case 'month': return [t.slice(0, 8) + '01', t];
			case 'lastmonth': var m = ymdAdd(t.slice(0, 8) + '01', -1); return [m.slice(0, 8) + '01', m];
			case 'custom': return [st.from || ymdAdd(t, -6), st.to || t];
			default: return [ymdAdd(t, -6), t];
		}
	}
	function rangeLabel() { if (st.r === 'last24') return 'Last 24 hours'; var d = rangeDays(); return d[0] === d[1] ? wdLabel(d[0]) : dayLabel(d[0]) + ' – ' + dayLabel(d[1]) + ' ' + d[1].slice(0, 4); }

	var SD = null, sdP = null, bgN = 0, bgNew = false, bgT = null;
	function sdb() {
		if (!sdP) sdP = new Promise(function (ok) {
			try { var r = indexedDB.open('cbv3', 1); r.onupgradeneeded = function () { r.result.createObjectStore('a'); }; r.onsuccess = function () { SD = r.result; ok(SD); }; r.onerror = r.onblocked = function () { ok(null); }; } catch (e) { ok(null); }
		});
		return sdP;
	}
	function sget(k) { return sdb().then(function (d) { return d ? new Promise(function (ok) { try { var q = d.transaction('a').objectStore('a').get(k); q.onsuccess = function () { var r = q.result, j = null; try { j = r && r.s ? JSON.parse(r.s) : null; } catch (e) {} ok(j ? { at: r.at, j: j } : null); }; q.onerror = function () { ok(null); }; } catch (e) { ok(null); } }) : null; }); }
	function sput(k, j) { if (SD) try { SD.transaction('a', 'readwrite').objectStore('a').put({ at: Date.now(), s: JSON.stringify(j) }, k); } catch (e) {} } // kept as text (quick to read back), written out right now, before the app adds its own fields to j
	function dropSaved() { cache = {}; gmem = {}; sdb().then(function (d) { if (d) try { d.transaction('a', 'readwrite').objectStore('a').clear(); } catch (e) {} }); }
	setTimeout(function () { sdb().then(function (d) { // forget answers older than two weeks
		if (d) try { var cut = Date.now() - 14 * 86400000, q = d.transaction('a', 'readwrite').objectStore('a').openCursor(); q.onsuccess = function () { var c = q.result; if (!c) return; if (!c.value || c.value.at < cut) c.delete(); c.continue(); }; } catch (e) {}
	}); }, 8000);
	if (C.signout) document.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('a'); if (a && a.getAttribute('href') === C.signout) try { if (SD) SD.close(); SD = null; sdP = Promise.resolve(null); indexedDB.deleteDatabase('cbv2'); indexedDB.deleteDatabase('cbv'); } catch (x) {} }, true);
	function bgDone(isNew) {
		if (isNew) bgNew = true;
		if (--bgN > 0 || !bgNew) return;
		bgNew = false;
		clearTimeout(bgT);
		bgT = setTimeout(function () { if (!bgN && !popEl && !$('.cbv-dlg-bg')) render(true); }, 30); // an open pop-up or dialog is left alone; the new numbers show on the next screen
	}
	/* key: name of the question. get(): asks the server. same(a, b): is the server's answer what we had. maxAge: a saved answer older than this (ms) is not shown. use(j): takes an answer. */
	function saved(key, get, same, maxAge, use) {
		var net = get(); // the server is asked right away, while we look at what was kept
		if (PULLING) return net.then(function (j) { sput(key, j); return use(j); }); // pull to refresh: wait for the server
		return sget(key).then(function (old) {
			if (!old || !old.j || Date.now() - old.at > maxAge) return net.then(function (j) { sput(key, j); return use(j); });
			bgN++;
			net.then(function (j) { var isNew = !same(old.j, j); sput(key, j); if (isNew) use(j); bgDone(isNew); }, function () { bgDone(false); });
			return use(old.j);
		});
	}
	/* small GET answers (Projects, bot totals): same idea */
	var gmem = {};
	function savedGet(path) {
		var m = gmem[path];
		if (m && !PULLING && Date.now() - m.at < 20000) return Promise.resolve(JSON.parse(m.s));
		var strip = function (j) { var o = {}; for (var k in j) if (k !== 'at') o[k] = j[k]; return JSON.stringify(o); };
		return saved('g|' + path, function () { return api(path); }, function (a, b) { return strip(a) === strip(b); }, 12 * 3600000, function (j) { gmem[path] = { at: Date.now(), s: JSON.stringify(j) }; return j; });
	}
	/* visits: questions asked in the same moment for the same site (Summary asks for today, the range and the chart range) go to the server as one request */
	var vq = [], vqT = null;
	function loadFull(spec) { return new Promise(function (ok, no) { api('visits?full=1&site=' + spec.site + '&from=' + spec.from + '&to=' + spec.to).then(function (j) { ok(prep(j)); }, no); }); }
	function getVisits(site, part) {
		return new Promise(function (ok, no) { vq.push({ site: site, part: part, ok: ok, no: no }); if (!vqT) vqT = setTimeout(flushVisits, 0); });
	}
	function flushVisits() {
		var q = vq, by = {}; vq = []; vqT = null;
		q.forEach(function (x) { (by[x.site] = by[x.site] || []).push(x); });
		Object.keys(by).forEach(function (s) {
			var l = by[s];
			if (l.length === 1) { api('visits?site=' + s + (l[0].part === 'last24' ? '&last24=1' : '&from=' + l[0].part.replace(':', '&to='))).then(l[0].ok, l[0].no); return; }
			api('visits?site=' + s + '&multi=' + l.map(function (x) { return x.part; }).join(',')).then(function (j) { l.forEach(function (x, i) { j && j.multi && j.multi[i] ? x.ok(j.multi[i]) : x.no(new Error('No data')); }); }, function (e) { l.forEach(function (x) { x.no(e); }); });
		});
	}
	var flying = {}, PULLING = false;
	function load(spec) {
		var key = JSON.stringify(spec);
		var c = PULLING ? null : cache[key]; // pull to refresh: always ask the server
		var live = spec.last24 || spec.to === today();
		if (c && (!live || Date.now() - c.at < (spec.force ? 0 : 25000))) return Promise.resolve(c.d);
		if (flying[key] && !PULLING) return c && !spec.force ? Promise.resolve(c.d) : flying[key];
		if (c && !spec.force) {
			var bgp = getVisits(spec.site, spec.last24 ? 'last24' : spec.from + ':' + spec.to).then(function (j) {
				var changed = !c.h || c.h !== j.h; cache[key] = { at: Date.now(), d: prep(j), h: j.h };
				if (changed && !popEl && !$('.cbv-dlg-bg')) render(true);
			});
			flying[key] = bgp;
			bgp.then(function () { delete flying[key]; }, function () { delete flying[key]; });
			return Promise.resolve(c.d);
		}
		var part = spec.last24 ? 'last24' : spec.from + ':' + spec.to;
		var use = function (j) { var h = j.h; var d = prep(j); cache[key] = { at: Date.now(), d: d, h: h }; return d; };
		var get = function () { return getVisits(spec.site, part); };
		// already shown in this sitting (a live refresh): just ask the server. First time: the saved answer first.
		var p = (c || spec.force || PULLING) ? get().then(use) : saved('v|' + spec.site + '|' + part, get, function (a, b) { return !!a.h && a.h === b.h; }, live ? 12 * 3600000 : 14 * 86400000, use);
		flying[key] = p;
		var end = function () { delete flying[key]; };
		p.then(end, end);
		return p;
	}
	function withArea(p) { return st.f.some(function (f) { return f.k === 'area'; }) ? p.then(function (j) { return homeLoad().then(function (h) { return h && h.km ? geoFill(j.visits) : 0; }).then(function () { return j; }); }) : p; } // which visits are local is looked up before they are counted
	function loadRange() { return withArea(loadRange0()); }
	function loadDay() { return withArea(loadDay0()); }
	function loadRange0() { if (st.r === 'last24') return load({ site: st.site, last24: 1 }); var d = rangeDays(); return load({ site: st.site, from: d[0], to: d[1] }); }
	function loadDay0() { return st.day === 'last24' ? load({ site: st.site, last24: 1 }) : load({ site: st.site, from: st.day === 'today' ? today() : st.day, to: st.day === 'today' ? today() : st.day }); }

	/* how a source is known: said by the referring page, by the link's own tags, worked out from tags alone, or not known */
	var HOW = { referral: 'Referring page', campaign: 'Campaign tags on the link', inferred: 'Worked out from the address', unknown: 'No source was passed along' };
	/* traffic sources: the same rules as the server (source.php). The lists come with the start data (C.src), only the way through them is here. */
	var SR = C.src, CH = SR.names, HOWS = { referral: 'The browser named the page they came from', campaign: 'The link carried a campaign or ad id', inferred: 'Worked out from an id in the address, not certain', unknown: 'Nothing was sent: typed address, bookmark, app or a page that hides it' };
	function srcHost(h) { return String(h || '').trim().toLowerCase().replace(/:\d+$/, '').replace(/\.+$/, '').replace(/^www\./, ''); }
	function hostIs(h, rule) {
		if (!h) return false;
		var only = rule.charAt(0) === '='; if (only) rule = rule.slice(1);
		if (rule === 'mail.*' || rule === 'webmail.*') return h.indexOf(rule.slice(0, -1)) === 0;
		if (rule.slice(-2) === '.*') return new RegExp((only ? '^' : '(?:^|\\.)') + rule.slice(0, -2).replace(/\./g, '\\.') + '\\.(?:com|net|[a-z]{2}|co\\.[a-z]{2}|com\\.[a-z]{2})$').test(h);
		return h === rule || (!only && h.slice(-rule.length - 1) === '.' + rule);
	}
	function find(list, h) { for (var k in list) if (hostIs(h, k)) return list[k]; return ''; }
	function classify(v) {
		var q = {}, q0 = v.p.length ? qparse(v.p[0][2]) : {}, k, i;
		for (k in q0) q[k.toLowerCase()] = String(q0[k] == null ? '' : q0[k]).trim();
		var g = function (x) { return q[x] || ''; };
		var d = srcHost(v.r && v.r[0]), med = g('utm_medium').toLowerCase(), us = g('utm_source').toLowerCase(), ush = us ? SR.us[us] || srcHost(us) : '';
		var o = { ch: 'direct', name: CH.direct, how: 'unknown', kw: '', q: q, d: d, camp: g('utm_campaign'), ad: !!(g('gclid') || g('gad_source') || g('gbraid') || g('wbraid')) };
		var set = function (c, n, how) { o.ch = c; o.name = n; o.how = how; return o; };
		var ref = function (list) { var n = find(SR[list], d); if (n) return [n, 'referral']; n = ush ? find(SR[list], ush) : ''; return n ? [n, 'campaign'] : null; };
		var se = find(SR.search, d), rq = v.r ? qparse(v.r[2]) : {}, x, n, so;
		if (se) for (i = 0; i < SR.words.length; i++) if (rq[SR.words[i]]) { o.kw = rq[SR.words[i]]; break; }
		if (!o.kw && g('utm_term') && !/^[\d_-]+$/.test(g('utm_term'))) o.kw = g('utm_term');
		for (k in SR.adid) if (g(k)) { if (!o.camp && g('gad_campaignid')) o.camp = 'Google Ads #' + g('gad_campaignid'); return set('paid', SR.adid[k], 'campaign'); }
		if (/^(cpc|ppc|cpm|cpv|paid|paid[ _-]?(social|search|media|traffic)|display|banner|retargeting|ads?)$/.test(med)) {
			so = ref('social'); x = ref('search');
			return set('paid', so && (so[0] === 'Facebook' || so[0] === 'Instagram') ? 'Meta Ads' : so ? so[0] + ' Ads' : x ? (x[0] === 'Bing' ? 'Microsoft Ads' : x[0] + ' Ads') : us || d || 'Paid', 'campaign');
		}
		if (/^e-?mail$|newsletter/.test(med) || /newsletter|mail/.test(us)) return set('email', us || 'Email', 'campaign');
		if ((n = find(SR.email, d))) return set('email', n, 'referral');
		if ((x = ref('ai'))) return set('ai', x[0], x[1] === 'referral' ? 'referral' : 'inferred');
		if (se) return set('search', se, 'referral');
		if ((n = find(SR.social, d))) return set('social', n, 'referral');
		if (us || med) {
			if ((x = ref('social'))) return set('social', x[0], 'campaign');
			if (/^social|social$/.test(med)) return set('social', us || 'Social', 'campaign');
			if ((x = ref('search'))) return set('search', x[0], 'campaign');
			if (us) return set('referral', us, 'campaign');
		}
		if (d) return set('referral', d, 'referral');
		if (g('fbclid')) return set('social', 'Facebook or Instagram', 'inferred');
		if (g('igshid') || g('igsh')) return set('social', 'Instagram', 'inferred');
		if (med) return set('referral', med, 'campaign');
		return o;
	}

	var SKIP = { cc: ((C.skip || {}).cc || []).map(String), city: ((C.skip || {}).city || []).map(function (x) { return String(x).toLowerCase(); }) };
	var skipTxt = (function () { var L = SKIP.cc.map(function (c) { try { return new Intl.DisplayNames(['en'], { type: 'region' }).of(c); } catch (e) { return c; } }).concat((C.skip || {}).city || []); return L.length > 1 ? L.slice(0, -1).join(', ') + ' and ' + L[L.length - 1] : L[0] || ''; })();

	/* hidden IP addresses (Settings → Alerts, Reports & API): their visits are left out of every list and report here */
	var HIDE = {};
	function setHide(list) { HIDE = {}; (list || []).forEach(function (ip) { HIDE[ip] = 1; }); dropSaved(); }
	(C.hide || []).forEach(function (ip) { HIDE[ip] = 1; });
	/* One journey across our own sites: the server marks a visit that continued from another of our sites (v.from). On All sites those
	   are joined into one session: pages of every site in order, one long recording. Returns {joined visit id: id of the first visit}. */
	function joinSites(j) {
		var by = {}, partOf = {}, kids = {};
		j.visits.forEach(function (v) { by[v.id] = v; });
		var root = function (v) { var n = 0; while (v.from && v.fc !== 'likely' && by[v.from] && n++ < 20) v = by[v.from]; return v; };
		j.visits.forEach(function (v) { var r = root(v); if (r !== v) { (kids[r.id] = kids[r.id] || []).push(v); partOf[v.id] = r.id; } });
		if (!Object.keys(partOf).length) return partOf;
		j.visits = j.visits.filter(function (v) { return !partOf[v.id]; });
		j.visits.forEach(function (v) {
			var ks = kids[v.id]; if (!ks) return;
			ks.sort(function (a, b) { return a.t0 - b.t0; });
			v.parts = [{ s: v.s, id: v.id, rp: v.rp }];
			v.p.forEach(function (p) { p[4] = v.s; });
			ks.forEach(function (u) {
				v.parts.push({ s: u.s, id: u.id, rp: u.rp }); if (u.cl === 'human') v.cl = 'human'; joinM(v, u);
				u.p.forEach(function (p) { p[4] = u.s; v.p.push(p); });
				v.e = v.e.concat(u.e); v.n += u.n; v.rp += u.rp; if (!u.wy) v.wy = ''; // real on one of our sites = real
			
				v.t0 = Math.min(v.t0, u.t0); v.t1 = Math.max(v.t1, u.t1);
			});
			v.p.sort(function (a, b) { return a[0] - b[0]; });
			v.e.sort(function (a, b) { return a[0] - b[0]; });
			v.sites = [];
			v.p.forEach(function (p) { if (v.sites[v.sites.length - 1] !== p[4]) v.sites.push(p[4]); });
		});
		j.visits.sort(function (a, b) { return b.t1 - a.t1; });
		return partOf;
	}
	/* measured time of a joined journey: the two visits follow each other, but may overlap by an open tab, so elapsed time is taken from the clock */
	function joinM(v, u) {
		if (u.m) { if (!v.m) v.m = u.m; else { var a = v.m, b = u.m; v.m = Object.assign({}, a, { en: a.en + b.en, vi: a.vi + b.vi, el: Math.max(v.t1, u.t1) - Math.min(v.t0, u.t0), ac: a.ac + b.ac, dp: Math.max(a.dp, b.dp), tabs: Math.max(a.tabs, b.tabs), pages: (a.pages || []).concat(b.pages || []), at: !a.at || (b.at && b.at[3] > a.at[3]) ? b.at || a.at : a.at }); } }
		if (u.cg) v.cg = (v.cg || []).concat(u.cg.filter(function (x) { return (v.cg || []).indexOf(x) < 0; }));
		['jr'].forEach(function (k) { if (u[k] && u[k].length) v[k] = (v[k] || []).concat(u[k]).sort(function (x, y) { return x.t - y.t; }); });
		var rk = { conv: 4, action: 3, abandon: 2, info: 1, none: 0 };
		if (u.oc && (!v.oc || rk[u.oc.k] > rk[v.oc.k])) v.oc = u.oc;
		if (u.pu && u.pu.length) { var have = {}; v.pu = (v.pu || []).concat(u.pu).filter(function (x) { if (have[x.k]) return false; have[x.k] = 1; return true; }); }
	}
	/* the sites of a visit: a journey across our own sites lists every one, in order (joined on All sites; v.also when one site is shown) */
	function sitesOf(v) { return v.sites && v.sites.length > 1 ? v.sites : v.also && v.also.length > 1 ? v.also : [v.s]; }
	function siteChip(v) { var l = sitesOf(v); return '<span class="cbv-site' + (l.length > 1 ? ' multi' : '') + '"' + (l.length > 1 ? ' title="This visitor went through ' + l.length + ' of your sites in one journey"' : '') + '>' + l.map(function (k) { return esc(shortSite(k)); }).join(' → ') + '</span>'; }
	function showChip(v) { return st.site === 'all' || sitesOf(v).length > 1; }
	function prep(j) {
		var HL = j.labels || {};
		j.visits = j.visits.filter(function (v) { return !(v.x && v.x.ip && HIDE[v.x.ip]) && !(v.lb && HL[v.lb] && HL[v.lb].h); }); // hidden IP addresses and hidden labels
		var partOf = joinSites(j);
		var byVisit = {};
		(j.clicks || []).forEach(function (c) { if (partOf[c.v]) c.v = partOf[c.v]; (byVisit[c.v] = byVisit[c.v] || []).push(c); });
		j.visits.forEach(function (v) {
			v._entry = v.p[0] || null;
			v._exit = v.p[v.p.length - 1] || null;
			v._len = v.t1 - v.t0;
			v._src = classify(v); if (v._src.ch === 'direct') v._src.name = ''; // the words for it are CH.direct
			v._ref = v.r ? 'https://' + v.r[0] + v.r[1] + (v.r[2] ? '?' + v.r[2] : '') : '';
			v._place = place(v);
			v._lbl = v.lb && j.labels[v.lb] ? j.labels[v.lb].n : '';
			v._clicks = (byVisit[v.id] || []).sort(function (a, b) { return a.t - b.t; });
			v._dl = v._clicks.filter(function (c) { return c.ty === 'download'; }).map(function (c) { return c.u; });
			v._ex = v._clicks.filter(function (c) { return c.ty === 'outbound'; }).map(function (c) { return c.u; });
			v._evn = v.e.map(function (e) { return e[1]; });
			if (!v._dl.length && v._evn.indexOf('download') >= 0) v._dl = ['(file)'];
			if (!v._ex.length && v._evn.indexOf('outbound') >= 0) v._ex = ['(link)'];
			v._conv = GOALS.filter(function (g) { return goalHit(g, v); }).map(function (g) { return g.id; });
			v._vkey = v.s + ':' + (v.x && v.x.vid ? v.x.vid : v.sid);
			v._cl = v.cl || (!v.wy ? 'human' : v.wy === 'cloud' || v.wy === 'place' ? 'auto' : 'unclassified');
			v._why = v.clw && v.clw.length ? v.clw.map(function (k) { return CWHY[k] || k; }) : v.wy ? [WHY[v.wy] || v.wy] : [];
			v._en = v.m ? v.m.en : null; // null = not measured; never shown as 0
		});
		var lastOf = {}; j.visits.slice().sort(function (a, b) { return a.t0 - b.t0; }).forEach(function (v) { var k = v._vkey; v._gap = lastOf[k] ? (v.t0 - lastOf[k]) / 86400000 : null; lastOf[k] = v.t0; });
		j.byVisit = byVisit;
		return j;
	}
	function goalHit(g, v) {
		var m = (g.m || '').toLowerCase();
		if (!m) return false;
		if (g.t === 'event') return v._evn.some(function (n) { return (n || '').toLowerCase() === m; });
		return v.p.some(function (p) { return (p[1] + (p[2] ? '?' + p[2] : '')).toLowerCase().indexOf(m) >= 0; });
	}

	/* ================= filters ================= */
	function noOpt() { return []; }
	var FD = [
		{ g: 'Engagement', k: 'len', n: 'Session Length (seconds)', t: 'range', get: function (v) { return v._len / 1000; } },
		{ g: 'Engagement', k: 'pv', n: 'Page Views per Session', t: 'range', get: function (v) { return v.n; } },
		{ g: 'Engagement', k: 'spv', n: 'Sessions per Visitor', t: 'range', get: function (v) { return v.tv; } },
		{ g: 'Engagement', k: 'dl', n: 'Downloads (file name contains)', t: 'text', any: 1, get: function (v) { return v._dl; } },
		{ g: 'Engagement', k: 'ex', n: 'Outbound Link (URL contains)', t: 'text', any: 1, get: function (v) { return v._ex; } },
		{ g: 'Engagement', k: 'goal', n: 'Conversion (goal)', t: 'sel', opts: function () { return [['*', '(any conversion)']].concat(GOALS.map(function (g) { return [g.id, g.n]; })); }, get: function (v) { return v._conv.length ? v._conv.concat(['*']) : []; } },
		{ g: 'Engagement', k: 'ens', n: 'Active Time (seconds)', t: 'range', get: function (v) { return v._en == null ? NaN : v._en / 1000; } },
		{ g: 'Engagement', k: 'rec', n: 'Recording', t: 'sel', opts: function () { return [['1', 'Has a recording'], ['0', 'No recording']]; }, get: function (v) { return [v.rp > 0 ? '1' : '0']; } },
		{ g: 'Engagement', k: 'clk', n: 'Clicked (button, link or file contains)', t: 'text', any: 1, get: function (v) { return v._ex.concat(v._dl, v.e.map(function (e) { return e[3] || ''; }), (v.oc && v.oc.b) || [], (v.jr || []).filter(function (x) { return /click|action|copy|call|phone|mail|direction|download|out/.test(x.k); }).map(function (x) { return x.x; })); } },
		{ g: 'Engagement', k: 'tabs', n: 'Browser Tabs Used', t: 'range', get: function (v) { return v.m && v.m.tabs ? v.m.tabs : NaN; } },
		{ g: 'Engagement', k: 'oc', n: 'Outcome', t: 'sel', opts: function () { return Object.keys(OUT).map(function (k) { return [k, OUT[k]]; }); }, get: function (v) { return v.oc ? [v.oc.k] : []; } },
		{ g: 'Engagement', k: 'pu', n: 'Session Purpose', t: 'sel', opts: function () { var m = {}; CURV.forEach(function (v) { (v.pu || []).forEach(function (p) { m[p.k] = p.n; }); }); return Object.keys(m).map(function (k) { return [k, m[k]]; }); }, get: function (v) { return (v.pu || []).map(function (p) { return p.k; }); } },
		{ g: 'Engagement', k: 'sg', n: 'Signs of Trouble', t: 'sel', opts: function () { return [['*', '(any)']].concat(Object.keys(SIG).map(function (k) { return [k, SIG[k]]; })); }, get: function (v) { var k = v.m && v.m.sg ? Object.keys(v.m.sg).filter(function (x) { return SIG[x] && v.m.sg[x]; }) : []; return k.length ? k.concat(['*']) : []; } },
		{ g: 'Page', k: 'page', n: 'Page URL or Title', t: 'text', get: function (v) { return v.p.map(function (p) { return purl(v, p) + ' ' + p[3]; }); } },
		{ g: 'Page', k: 'entry', n: 'Entry Page', t: 'text', get: function (v) { return v._entry ? [purl(v, v._entry) + ' ' + v._entry[3]] : []; } },
		{ g: 'Page', k: 'exit', n: 'Last Page of Session', t: 'text', get: function (v) { return v._exit ? [purl(v, v._exit) + ' ' + v._exit[3]] : []; } },
		{ g: 'Page', k: 'jn', n: 'Pages in This Order (use > between them)', t: 'text', test: function (f, v) { var w = String(f.v || '').toLowerCase().split('>').map(function (x) { return x.trim(); }).filter(Boolean), i = 0; v.p.forEach(function (p) { if (i < w.length && (purl(v, p) + ' ' + p[3]).toLowerCase().indexOf(w[i]) >= 0) i++; }); return i >= w.length; } },
		{ g: 'Page', k: 'cat', n: 'Content Group', t: 'sel', opts: function () { return CFG.cats.map(function (x) { return [x[0], x[1]]; }).concat([['-', 'Other pages (in no group)']]); }, get: function (v) { return v.cg || []; } },
		{ g: 'Page', k: 'last', n: 'Last Page', t: 'sel', hid: 1, opts: noOpt, get: function (v) { return v._exit ? [(v._exit[4] || v.s) + '|' + v._exit[1]] : []; } },
		{ g: 'Page', k: 'land', n: 'First Page', t: 'sel', hid: 1, opts: noOpt, get: function (v) { return v._entry ? [(v._entry[4] || v.s) + '|' + v._entry[1]] : []; } },
		{ g: 'Page', k: 'path', n: 'Page', t: 'sel', hid: 1, opts: noOpt, get: function (v) { return v.p.map(function (p) { return (p[4] || v.s) + '|' + p[1]; }); } },
		{ g: 'Page', k: 'id', n: 'One Visit', t: 'sel', hid: 1, opts: noOpt, get: function (v) { return [v.id]; } },
		{ g: 'Engagement', k: 'act', n: 'What Was Done', t: 'sel', hid: 1, opts: function () { var m = {}; CURV.forEach(function (v) { if (v.oc && v.oc.a && v.oc.b && v.oc.a.length === 1 && v.oc.b.length === 1) m[v.oc.a[0]] = v.oc.b[0]; }); return Object.keys(m).map(function (k) { return [k, m[k]]; }); }, get: function (v) { return (v.oc && v.oc.a) || []; } },
		{ g: 'Engagement', k: 'pu1', n: 'Main Purpose', t: 'sel', hid: 1, opts: function () { return FDK.pu.opts(); }, get: function (v) { return v.pu && v.pu[0] ? [v.pu[0].k] : []; } },
		{ g: 'Traffic & Referrers', k: 'grp', n: 'Search or AI', t: 'sel', hid: 1, opts: function () { return [['ai', 'AI services'], ['google', 'Google'], ['other', 'Other search engines']]; }, get: function (v) { var c = v._src; return [c.ch === 'ai' ? 'ai' : c.ch !== 'search' ? '' : c.name.indexOf('Google') === 0 ? 'google' : 'other']; } },
		{ g: 'Traffic & Referrers', k: 'srcn', n: 'Source', t: 'sel', hid: 1, opts: noOpt, get: function (v) { return [v._src.name || CH.direct]; } },
		{ g: 'Traffic & Referrers', k: 'src', n: 'Traffic Source', t: 'sel', opts: function () { return Object.keys(CH).map(function (k) { return [k, CH[k]]; }); }, get: function (v) { return [v._src.ch]; } },
		{ g: 'Traffic & Referrers', k: 'ref', n: 'Referring URL', t: 'text', any: 1, get: function (v) { return v._ref ? [v._ref] : []; } },
		{ g: 'Traffic & Referrers', k: 'how', n: 'How the Source Is Known', t: 'sel', opts: function () { return Object.keys(HOW).map(function (k) { return [k, HOW[k]]; }); }, get: function (v) { return [v._src.how]; } },
		{ g: 'Traffic & Referrers', k: 'utmc', n: 'UTM Campaign', t: 'text', any: 1, get: function (v) { var q = v._src.q; return q.utm_campaign || q.gad_campaignid ? [q.utm_campaign || 'Google Ads ' + q.gad_campaignid] : []; } },
		{ g: 'Traffic & Referrers', k: 'utms', n: 'UTM Source', t: 'text', any: 1, get: function (v) { return v._src.q.utm_source ? [v._src.q.utm_source] : []; } },
		{ g: 'Traffic & Referrers', k: 'utmm', n: 'UTM Medium', t: 'text', any: 1, get: function (v) { return v._src.q.utm_medium ? [v._src.q.utm_medium] : []; } },
		{ g: 'Traffic & Referrers', k: 'kw', n: 'Search Keywords', t: 'text', any: 1, get: function (v) { return v._src.kw ? [v._src.kw] : []; } },
		{ g: 'Location', k: 'loc', n: 'Location (country, state or city)', t: 'text', get: function (v) { return [v._place + ' ' + v.cc + ' ' + v.rg]; } },
		{ g: 'Location', k: 'area', n: 'Local or Out of Area', t: 'sel', opts: function () { return C.local && (C.local.km || (C.local.regions || []).length) ? [['local', 'Local' + (C.local.n ? ' (' + C.local.n + ')' : '')], ['away', 'Out of area'], ['none', 'Place not known']] : [['', 'Set your local area in Settings first']]; }, get: function (v) { var x = isLocal(v); return [x == null ? 'none' : x ? 'local' : 'away']; } },
		{ g: 'Location', k: 'lang', n: 'Language', t: 'text', get: function (v) { return [v.lg]; } },
		{ g: 'Location', k: 'ip', n: 'IP Address', t: 'text', get: function (v) { return v.x && v.x.ip ? [v.x.ip] : []; } },
		{ g: 'Location', k: 'isp', n: 'Network (ISP)', t: 'text', get: function (v) { return v.x && v.x.isp ? [v.x.isp] : []; } },
		{ g: 'Browser & Device', k: 'os', n: 'Platform & OS', t: 'text', get: function (v) { return [v.os + ' ' + (v.x ? v.x.osv : '') + ' ' + platform(v.dv)]; } },
		{ g: 'Browser & Device', k: 'browser', n: 'Browser', t: 'text', get: function (v) { return [bname(v.b) + ' ' + (v.x ? v.x.br : '')]; } },
		{ g: 'Browser & Device', k: 'device', n: 'Device', t: 'text', get: function (v) { return [devName(v.dv) + ' ' + sys2(v) + ' ' + v.sc]; } },
		{ g: 'Visitor', k: 'label', n: 'Visitor Label', t: 'sel', opts: function () { var o = [['*', '(any labelled visitor)']]; Object.keys(LABELS).forEach(function (id) { o.push([LABELS[id].n, LABELS[id].n]); }); return o; }, get: function (v) { return v._lbl ? [v._lbl, '*'] : []; } },
		{ g: 'Visitor', k: 'new', n: 'New or Returning', t: 'sel', opts: function () { return [['new', 'New visitor'], ['ret', 'Returning visitor']]; }, get: function (v) { return [v.nw ? 'new' : 'ret']; } },
		{ g: 'Visitor', k: 'rep', n: 'Came Back Within … Days (of a visit in the dates shown)', t: 'range', get: function (v) { return v._gap == null ? NaN : v._gap; } },
		{ g: 'Visitor', k: 'cl', n: 'Kind of Visit', t: 'sel', opts: function () { return Object.keys(CLS).map(function (k) { return [k, CLS[k]]; }); }, get: function (v) { return [v._cl]; } },
		{ g: 'Visitor', k: 'real', n: 'Visits', t: 'sel', opts: function () { return [['1', 'Real visits'], ['0', 'Other visits (likely bots, very short)']]; }, get: function (v) { return [v.wy ? '0' : '1']; } },
		{ g: 'Visitor', k: 'site', n: 'Site', t: 'sel', opts: function () { return C.sites.map(function (s) { return [s.k, s.name]; }); }, get: function (v) { return [v.s]; } }
	];
	var FDK = {};
	FD.forEach(function (d) { FDK[d.k] = d; });
	var LABELS = {};
	function fmatch(f, v) {
		var d = FDK[f.k];
		if (!d) return true;
		if (d.test) return f.op === 'not' ? !d.test(f, v) : d.test(f, v);
		var vals = d.get(v) || [], hit;
		if (d.t === 'range') {
			var x = +vals, lo = f.min === '' || f.min == null ? -Infinity : +f.min, hi = f.max === '' || f.max == null ? Infinity : +f.max;
			hit = x >= lo && x <= hi;
		} else if (d.t === 'sel') hit = vals.indexOf(f.v) >= 0;
		else {
			var needle = String(f.v || '').toLowerCase();
			hit = needle === '' ? vals.length > 0 : vals.some(function (s) { return String(s || '').toLowerCase().indexOf(needle) >= 0; });
		}
		return f.op === 'not' ? !hit : hit;
	}
	/* Which visits a report counts: the switch at the top. Human = likely people, brief visits included; Automated = likely bots; All tracked = everything,
	   the unclassified ones too. One switch for screens, exports and copied tables. */
	var CLS = { human: 'Likely human', brief: 'Brief visit', unclassified: 'Unclassified', auto: 'Likely automated', bot: 'Known bot' };
	var CWHY = { conv: 'Sent a confirmed form or gave', tool: 'Used a calculator on a page', label: 'A visitor you named', contact: 'Clicked a phone, email or directions link', engaged: 'Active on the page, with real input', recorded: 'The recording shows a person (before 4.0)', pages: 'Opened several pages (before 4.0)', input: 'Real input, but only for a short time', visible: 'On screen for a short time, without input', nomeasure: 'Nothing measured: too short, or the browser sent nothing', noshow: 'The page was not on screen long enough to tell', cloud: 'Comes from a cloud computer', place: 'From a place you leave out', driven: 'The browser says a program drives it', bot: 'Gives itself the name of a known bot', norec: 'No recording', short: 'Recording under 5 seconds', still: 'Recording shows no movement' };
	var SCN = { human: 'Human', all: 'All tracked', auto: 'Automated' };
	var OUT = { conv: 'Confirmed conversion', action: 'Meaningful action', info: 'Potentially successful information visit', abandon: 'Possible abandonment', none: 'Unclassified exit' };
	var SIG = { rage: 'Rapid repeated clicks', dead: 'Click with no response', error: 'Script error', broken: 'File that did not load', nf: 'Page not found', formerr: 'Form error', reload: 'Page reloaded' };
	function inScope(v, sc) { return sc === 'all' ? true : sc === 'auto' ? v._cl === 'auto' || v._cl === 'bot' : v._cl === 'human' || v._cl === 'brief'; }
	function scoped(visits, sc) { sc = sc || st.sc; return sc === 'all' ? visits : visits.filter(function (v) { return inScope(v, sc); }); }
	function onlyF(visits) { return st.f.length ? visits.filter(function (v) { return st.f.every(function (f) { return fmatch(f, v); }); }) : visits; }
	function applyF(visits) { return onlyF(scoped(visits)); }
	/* names of the content groups and of the page tools (calculators), from the rules under Settings → Visit Classification; kept on this device so the first screen has them */
	var CFG = { cats: [], tools: [] };
	try { CFG = Object.assign(CFG, JSON.parse(localStorage.getItem('cbv_cfg') || '{}')); } catch (e) {}
	function cfgIn(c) {
		if (!c) return; var was = JSON.stringify(CFG);
		CFG = { cats: (c.cats || []).map(function (x) { return [String(x.k), x.n]; }), tools: (c.tools || []).map(function (x) { return [x.n, String(x.m).toLowerCase().split('|').map(function (y) { return y.trim(); }).filter(Boolean)]; }) };
		if (JSON.stringify(CFG) === was) return; try { localStorage.setItem('cbv_cfg', JSON.stringify(CFG)); } catch (e) {}
		if (st && st.f.some(function (f) { return f.k === 'cat'; })) render(true);
	}
	function cfgLoad() { return api('intel-config').then(function (j) { cfgIn(j.config); }, function () {}); }
	function toolName(raw) { var x = String(raw || '').toLowerCase(), t = CFG.tools.filter(function (y) { return y[1].some(function (m) { return x.indexOf(m) >= 0; }); })[0]; return t ? t[0] : 'Page tool'; }
	function evText(e) { return e[1] === 'tool-use' ? 'Used “' + toolName(e[3]) + '” on the page' : e[1] === 'tool-start' ? 'Began using “' + toolName(e[3]) + '”' : ''; }
	function fText(f) {
		var d = FDK[f.k]; if (!d) return f.k;
		var val;
		if (d.t === 'range') val = (f.min !== '' && f.min != null ? f.min : '…') + ' – ' + (f.max !== '' && f.max != null ? f.max : '…');
		else if (d.t === 'sel') { var o = d.opts().filter(function (x) { return x[0] === f.v; })[0]; val = o ? o[1] : f.v; }
		else val = f.v === '' ? '(any)' : '“' + f.v + '”';
		return d.n.replace(/ \(.*\)$/, '') + (f.op === 'not' ? ' ≠ ' : ' = ') + val;
	}
	function chipsHtml() {
		var pins = SEGS.filter(function (x) { return x.pin; });
		if (!st.f.length && !(pins.length && SCOPED[st.view])) return '';
		return '<div class="cbv-chips">' + pins.map(function (x) { var on = JSON.stringify(st.f) === JSON.stringify(x.f || []); return '<button class="cbv-chip pin' + (on ? ' on' : '') + '" data-seg="' + esc(x.id) + '" title="Saved filter"><span>' + ic('star') + ' ' + esc(x.n) + '</span></button>'; }).join('') + st.f.map(function (f, i) { return '<span class="cbv-chip' + (f.op === 'not' ? ' not' : '') + '"><span>' + esc(fText(f)) + '</span><button data-unf="' + i + '" aria-label="Remove filter">' + ic('x') + '</button></span>'; }).join('') +
			(st.f.length ? '<button class="cbv-btn" data-segsave>Save filters</button>' : '') + (st.f.length > 1 ? '<button class="cbv-btn" data-unf="all">Clear all</button>' : '') + '</div>';
	}
	function filterMenu(btn) {
		closePop();
		var groups = {};
		FD.forEach(function (d) { if (d.hid || (d.k === 'site' && st.site !== 'all')) return; (groups[d.g] = groups[d.g] || []).push(d); });
		var html = (SEGS.length ? '<h4>Saved filters</h4>' + SEGS.map(function (x) { return '<div class="seg"><button class="it" data-seg="' + esc(x.id) + '">' + esc(x.n) + (x.shared ? ' <small class="mut">shared</small>' : '') + '</button><button data-segpin="' + esc(x.id) + '" title="' + (x.pin ? 'Unpin' : 'Pin: show it on every report') + '" class="' + (x.pin ? 'on' : '') + '">' + ic('star') + '</button><button data-segdel="' + esc(x.id) + '" title="Delete this saved filter">' + ic('x') + '</button></div>'; }).join('') : '') +
			(st.f.length ? '<button class="it" data-segsave>＋ Save the filters in use…</button>' : '') + Object.keys(groups).map(function (g) { return '<h4>' + esc(g) + '</h4>' + groups[g].map(function (d) { return '<button class="it" data-fk="' + d.k + '">' + esc(d.n) + '</button>'; }).join(''); }).join('');
		var p = pop(btn, html);
		p.addEventListener('click', function (e) { var b = e.target.closest('[data-fk]'); if (b) { closePop(); filterDialog(FDK[b.dataset.fk]); return; } segClick(e); });
	}
	/* Saved filters (named segments): kept on the server, so they are on every device; "shared" ones show for everyone who signs in. Without that route they stay on this device. */
	var SEGS = [], segLocal = false;
	try { SEGS = JSON.parse(localStorage.getItem('cbv_segs') || '[]') || []; } catch (e) {}
	function segIn(j) { SEGS = ((j && (j.segments || j.rows)) || []).map(function (x) { var pr = x.params || {}; return { id: String(x.id), n: x.name || x.n, f: x.f || (typeof pr.f === 'string' ? JSON.parse(pr.f || '[]') : pr.f) || [], sc: x.sc || pr.sc || '', shared: !!x.shared, mine: x.mine !== false }; }); var pins = pref('pins', []); SEGS.forEach(function (x) { x.pin = pins.indexOf(x.id) >= 0; }); try { localStorage.setItem('cbv_segs', JSON.stringify(SEGS)); } catch (e) {} }
	function segLoad() { return api('segments').then(segIn, function () { segLocal = true; }); }
	function segKeep() { try { localStorage.setItem('cbv_segs', JSON.stringify(SEGS)); } catch (e) {} setPref('pins', SEGS.filter(function (x) { return x.pin; }).map(function (x) { return x.id; })); }
	function segClick(e) {
		var b = e.target.closest('[data-seg],[data-segpin],[data-segdel],[data-segsave]'); if (!b) return false;
		var by = function (id) { return SEGS.filter(function (x) { return x.id === id; })[0]; };
		if (b.dataset.seg) { var x = by(b.dataset.seg); closePop(); if (x) { var same = JSON.stringify(st.f) === JSON.stringify(x.f || []); setQ(Object.assign({ f: same || !x.f.length ? '' : JSON.stringify(x.f) }, x.sc && !same ? { sc: x.sc } : {})); } }
		else if (b.dataset.segpin) { var y = by(b.dataset.segpin); if (y) { y.pin = !y.pin; segKeep(); closePop(); render(true); } }
		else if (b.dataset.segdel) { var z = by(b.dataset.segdel); if (z && confirm('Delete the saved filter “' + z.n + '”?')) { SEGS = SEGS.filter(function (q) { return q !== z; }); segKeep(); closePop(); if (!segLocal) api('segments', { method: 'POST', body: { op: 'delete', id: z.id } }).then(segIn, function () {}); render(true); } }
		else { closePop(); segSave(); }
		return true;
	}
	function segSave() {
		dialog('<h3>Save these filters</h3><p class="mut" style="margin:0">' + esc(st.f.map(fText).join(' · ')) + '</p><label for="sg-n">Name</label><input class="cbv-in" id="sg-n" maxlength="60" placeholder="e.g. Local visitors who used a form"><label class="chk"><input type="checkbox" id="sg-p" checked> Pin it: show it on every report</label>' + (segLocal ? '<p class="mut">Kept on this device.</p>' : '<label class="chk"><input type="checkbox" id="sg-s"> Share it with everyone who signs in here</label>') +
			'<div class="acts"><button class="cbv-btn" data-close>Cancel</button><button class="cbv-btn pri" id="sg-ok">Save</button></div>', function (box, close) {
			var n = box.querySelector('#sg-n'); n.focus();
			function ok() {
				var nm = n.value.trim(); if (!nm) { n.focus(); return; }
				var pin = box.querySelector('#sg-p').checked, sh = box.querySelector('#sg-s'), one = { id: 'l' + Date.now().toString(36), n: nm, f: st.f.slice(), sc: st.sc, shared: !!(sh && sh.checked), pin: pin };
				var fin = function () { segKeep(); close(); toast('Saved'); render(true); };
				if (segLocal) { SEGS.push(one); return fin(); }
				api('segments', { method: 'POST', body: { op: 'save', name: nm, view: st.view, params: { f: st.f, sc: st.sc }, shared: one.shared } }).then(function (j) { segIn(j); if (pin) SEGS.forEach(function (x) { if (x.n === nm) x.pin = true; }); fin(); }, function () { segLocal = true; SEGS.push(one); fin(); });
			}
			box.querySelector('#sg-ok').addEventListener('click', ok);
			n.addEventListener('keydown', function (e) { if (e.key === 'Enter') ok(); });
		});
	}
	function filterDialog(d, cur) {
		var f = cur || { k: d.k, op: 'is', v: '', min: '', max: '' };
		var inp;
		if (d.t === 'range') inp = '<div class="row"><div style="flex:1"><label>At least</label><input class="cbv-in" id="ff-min" inputmode="numeric" value="' + esc(f.min) + '"></div><div style="flex:1"><label>At most</label><input class="cbv-in" id="ff-max" inputmode="numeric" value="' + esc(f.max) + '"></div></div>';
		else if (d.t === 'sel') inp = '<label>Value</label><select class="cbv-sel" id="ff-v" style="width:100%;height:40px">' + d.opts().map(function (o) { return '<option value="' + esc(o[0]) + '"' + (o[0] === f.v ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>';
		else inp = '<label>Contains</label><input class="cbv-in" id="ff-v" value="' + esc(f.v) + '" placeholder="' + (d.any ? 'leave empty = any' : '') + '" autocapitalize="none">';
		dialog('<h3>' + esc(d.n) + '</h3><div class="cbv-seg" id="ff-op"><button data-op="is" class="' + (f.op !== 'not' ? 'on' : '') + '">= Include</button><button data-op="not" class="' + (f.op === 'not' ? 'on' : '') + '">≠ Exclude</button></div>' + inp +
			'<div class="acts"><button class="cbv-btn" data-close>Cancel</button><button class="cbv-btn pri" id="ff-ok">Apply filter</button></div>', function (box, close) {
			var op = f.op || 'is';
			box.querySelector('#ff-op').addEventListener('click', function (e) { var b = e.target.closest('[data-op]'); if (!b) return; op = b.dataset.op; $$('#ff-op button', box).forEach(function (x) { x.classList.toggle('on', x === b); }); });
			var first = box.querySelector('input,select'); if (first) first.focus();
			function ok() {
				var nf2 = { k: d.k, op: op };
				if (d.t === 'range') { nf2.min = box.querySelector('#ff-min').value.trim(); nf2.max = box.querySelector('#ff-max').value.trim(); }
				else nf2.v = box.querySelector('#ff-v').value.trim();
				close();
				setQ({ f: JSON.stringify(st.f.concat([nf2])) });
			}
			box.querySelector('#ff-ok').addEventListener('click', ok);
			box.addEventListener('keydown', function (e) { if (e.key === 'Enter') ok(); });
		});
	}

	/* ================= UI bits ================= */
	var popEl = null;
	function closePop() { if (popEl) { popEl.remove(); popEl = null; } }
	function pop(btn, html) {
		var p = document.createElement('div');
		p.className = 'cbv-pop';
		p.innerHTML = html;
		var main = $('.cbv-main', APP) || APP;
		main.appendChild(p);
		var r = btn.getBoundingClientRect(), m = main.getBoundingClientRect();
		var left = Math.max(8, Math.min(r.left - m.left, m.width - 280));
		p.style.left = left + 'px';
		p.style.top = (r.bottom - m.top + main.scrollTop + 6) + 'px';
		popEl = p;
		setTimeout(function () { document.addEventListener('click', function h(e) { if (popEl && !popEl.contains(e.target)) { closePop(); } document.removeEventListener('click', h, true); }, true); }, 0);
		return p;
	}
	function dialog(html, init) {
		var bg = document.createElement('div');
		bg.className = 'cbv-dlg-bg';
		bg.innerHTML = '<div class="cbv-dlg" role="dialog" aria-modal="true">' + html + '</div>';
		document.body.appendChild(bg);
		function close() { bg.remove(); document.removeEventListener('keydown', esck); }
		function esck(e) { if (e.key === 'Escape') close(); }
		document.addEventListener('keydown', esck);
		bg.addEventListener('click', function (e) { if (e.target === bg || e.target.closest('[data-close]')) close(); });
		if (init) init(bg.querySelector('.cbv-dlg'), close);
	}

	/* ================= frame ================= */
	/* 4.0: new names and order. The ids are the addresses people saved, so they stay. */
	var MENU = [
		{ v: 'projects', n: 'Projects', i: 'home' },
		{ v: 'summary', n: 'Overview', i: 'sum' },
		{ v: 'activity', n: 'Visitor Activity', i: 'act' },
		{ v: 'realtime', n: 'Live Visitors', i: 'live' },
		{ v: 'boards', n: 'Custom Dashboards', i: 'board' },
		{ g: 'Pages', i: 'page', items: [['pages-top', 'Top Pages'], ['landing', 'Landing Page Performance'], ['pages-entry', 'Entry Pages'], ['pages-exit', 'Exit Pages'], ['pages-titles', 'Page Titles'], ['content', 'Content Groups'], ['engagement', 'Content Engagement'], ['terms', 'Site Search'], ['speed', 'Page Speed'], ['issues', 'Website Issues']] },
		{ g: 'Traffic Sources', i: 'src', items: [['tr-sources', 'Sources'], ['tr-referrers', 'Referrers'], ['tr-search', 'Search Engines'], ['tr-keywords', 'Keywords'], ['tr-social', 'Social'], ['tr-ai', 'AI Referrals'], ['ai-search', 'AI & Search Compared'], ['tr-utm', 'UTM Campaigns'], ['paid', 'Paid Traffic']] },
		{ g: 'Conversions', i: 'goal', items: [['goals', 'Conversions'], ['funnels', 'Funnels'], ['okexits', 'Successful Exits'], ['purposes', 'Session Purposes'], ['journeys', 'Visitor Journeys'], ['goalset', 'Goals & Actions']] },
		{ v: 'replays', n: 'Session Replays', i: 'play' },
		{ v: 'heatmaps', n: 'Heatmaps', i: 'heat' },
		{ g: 'Activity Reports', i: 'clock', items: [['paths', 'Visitor Paths'], ['pageviews', 'Page View Activity'], ['kwactivity', 'Keyword Activity'], ['camefrom', 'Referral Activity'], ['downloads', 'Download Activity'], ['exits', 'Outbound Links'], ['other', 'Unclassified Visits'], ['map', 'Visitor Map'], ['compare', 'Compare Periods'], ['ip', 'Look Up an IP Address']] },
		{ v: 'bots', n: 'Bots', i: 'bot' },
		{ g: 'Tracking Tools', i: 'tools', items: [['links', 'Tracking Links'], ['pixels', 'Tracking Pixels'], ['shared', 'Shared Reports']] },
		{ v: 'labels', n: 'Visitor Labels', i: 'tag' },
		{ g: 'Settings', i: 'gear', items: [['settings', 'Alerts, Reports & API'], ['display', 'Display & Shortcuts'], ['rules', 'Visit Classification'], ['health', 'Tracking Health'], ['ai', 'AI Analysis']].concat(window.CBDEV ? [['devices', 'Signed-In Devices']] : [], [['help', 'Help']]) }
	];
	/* screens whose numbers follow the Human / All tracked / Automated switch */
	var SCOPED = {}; ('summary activity realtime boards pages-top landing pages-entry pages-exit pages-titles content engagement terms speed issues tr-sources tr-referrers tr-search tr-social tr-ai ai-search tr-utm tr-keywords paid goals funnels okexits purposes journeys replays paths pageviews kwactivity camefrom downloads exits map compare page group').split(' ').forEach(function (k) { SCOPED[k] = 1; });
	function frame() {
		if ($('.cbv-main', APP)) return;
		var HAS = C.has || {}, off = (C.noviews || []).concat(C.has && !HAS.games ? ['games'] : [], C.has && !HAS.logs ? ['bots'] : []); MENU = MENU.filter(function (m) { return !m.v || off.indexOf(m.v) < 0; }); MENU.forEach(function (m) { if (m.items) m.items = m.items.filter(function (x) { return off.indexOf(x[0]) < 0; }); });
		var opts = '<option value="all">All sites</option>' + C.sites.map(function (s) { return '<option value="' + s.k + '">' + esc(s.name) + '</option>'; }).join('');
		var nav = MENU.map(function (m) {
			if (!m.g) return '<a class="cbv-nav" data-v="' + m.v + '" href="#/' + m.v + '">' + ic(m.i) + '<span>' + esc(m.n) + '</span></a>';
			return '<div class="cbv-g"><button class="cbv-nav cbv-gh" data-gh aria-expanded="false">' + ic(m.i) + '<span>' + esc(m.g) + '</span><i></i></button><div class="cbv-sub">' +
				m.items.map(function (x) { return '<a class="cbv-nav sub" data-v="' + x[0] + '" href="#/' + x[0] + '"><span>' + esc(x[1]) + '</span></a>'; }).join('') +
				(m.g === 'Settings' && C.signout ? '<a class="cbv-nav sub cbv-so" href="' + esc(C.signout) + '"><span>Sign out</span></a>' : '') + '</div></div>'; // phones: Sign out lives here, not in the top bar
		}).join('');
		APP.innerHTML = '<nav class="cbv-rail"><a class="cbv-logo" href="#/projects"><img src="' + esc((C.asset || '') + 'icon.svg?v=3') + '" alt=""><b>Chabad Stats</b></a>' + nav +
			'<button class="cbv-nav cbv-install" data-install hidden>' + ic('dl') + '<span>Install app</span></button><p class="cbv-note">Recorded on your own server. Times are ' + esc(String(TZ).split('/').pop().replace(/_/g, ' ')) + ' time.</p></nav>' +
			'<header class="cbv-top"><button class="cbv-menu" aria-label="Menu">' + ic('menu') + '</button>' +
			'<select class="cbv-sitepick" aria-label="Site">' + opts + '</select><div class="cbv-sp"></div>' +
			'<select class="cbv-sel cbv-scope" aria-label="Which visits are counted" title="Which visits every report on this screen counts"><option value="human">Human</option><option value="all">All tracked</option><option value="auto">Automated</option></select>' +
			'<button class="cbv-tb" data-find title="Search pages, reports and labels ( / )" aria-label="Search">' + ic('ip') + '</button><div class="cbv-toplinks"><a class="hide-p" href="#/projects">Projects</a>' +
			(C.admin ? '<a class="hide-p" href="' + esc(C.admin) + '">' + (C.alone ? 'Setup' : 'Dashboard') + '</a>' : '') + (C.signout ? '<a class="so-top" href="' + esc(C.signout) + '">Sign out</a>' : '') + '</div></header>' +
			'<div class="cbv-scrim"></div><main class="cbv-main"></main>';
		var ib = $('[data-install]', APP);
		if (window.cbvInstall) ib.hidden = false;
		window.addEventListener('beforeinstallprompt', function () { setTimeout(function () { ib.hidden = !window.cbvInstall; }, 0); });
		window.addEventListener('appinstalled', function () { ib.hidden = true; });
		$('.cbv-menu', APP).addEventListener('click', function () { APP.classList.toggle('drawer'); });
		$('.cbv-scrim', APP).addEventListener('click', function () { APP.classList.remove('drawer'); });
		$('.cbv-rail', APP).addEventListener('click', function (e) {
			var a = e.target.closest('.cbv-nav');
			if (!a) return;
			e.preventDefault();
			if (a.hasAttribute('data-install')) { var ev = window.cbvInstall; if (ev) { ev.prompt(); ev.userChoice.then(function () { window.cbvInstall = null; a.hidden = true; }); } return; }
			if (a.hasAttribute('data-gh')) { var g = a.parentNode, on = !g.classList.contains('open');
				if (!APP.classList.contains('drawer') && window.matchMedia('(max-width: 900px)').matches) { APP.classList.add('drawer'); on = true; } g.classList.toggle('open', on); a.setAttribute('aria-expanded', on); return; }
			APP.classList.remove('drawer');
			var mf = st.f;
			if (a.dataset.fav) { location.hash = a.dataset.fav; return; }
			go(a.dataset.v, { tab: '', f: mf.length ? JSON.stringify(mf) : '' });
		});
		$('.cbv-sitepick', APP).addEventListener('change', function () {
			try { var p = JSON.parse(localStorage.getItem('cbv_prefs') || '{}'); p.site = this.value; localStorage.setItem('cbv_prefs', JSON.stringify(p)); } catch (e) {}
			var v = st.view === 'projects' ? 'summary' : st.view === 'visitor' ? 'activity' : st.view === 'page' ? 'pages-top' : st.view;
			go(v, { site: this.value, pg: 1, f: '' });
		});
		$('.cbv-scope', APP).addEventListener('change', function () { setPref('sc', this.value); setQ({ sc: this.value }); });
		$('[data-find]', APP).addEventListener('click', function () { finder(); });
		favRail();
		APP.addEventListener('click', function (e) {
			var t = e.target;
			if (segClick(e)) return;
			var cp = t.closest('[data-copyt]'); if (cp) { e.preventDefault(); e.stopPropagation(); copyText(cp.dataset.copyt); return; }
			var fv = t.closest('[data-fav]'); if (fv && !t.closest('.cbv-rail')) { favToggle(fv); return; }
			var jb = t.closest('[data-open]'); if (jb) { e.preventDefault(); e.stopPropagation(); cardPart(jb); return; }
			var tq = t.closest('[data-setq]'); if (tq) { e.preventDefault(); try { setQ(JSON.parse(tq.dataset.setq)); } catch (x) {} return; }
			var u = t.closest('[data-unf]');
			if (u) { var f = u.dataset.unf === 'all' ? [] : st.f.filter(function (x, i) { return i !== +u.dataset.unf; }); setQ({ f: f.length ? JSON.stringify(f) : '' }); return; }
			if (t.closest('[data-addf]')) { filterMenu(t.closest('[data-addf]')); return; }
			var rf = t.closest('[data-rowf]');
			if (rf) { var nfl = rf.dataset.rowf; try { JSON.parse(nfl); } catch (x) { return; }
				if (!st.f.some(function (x) { return JSON.stringify(x) === nfl; })) setQ({ f: JSON.stringify(st.f.concat([JSON.parse(nfl)])) }); return; }
			var tb = t.closest('.cbv-tabs [data-tab]');
			if (tb) {
				var card = tb.closest('.cbv-card');
				$$('.cbv-tabs [data-tab]', card).forEach(function (b) { b.classList.toggle('on', b === tb); });
				$$('[data-pane]', card).forEach(function (p) { p.hidden = p.dataset.pane !== tb.dataset.tab; });
				var full = card.querySelector('[data-full]');
				if (full && tb.dataset.full) full.href = tb.dataset.full;
				if (tb.dataset.tab === 'map' && card.querySelector('[data-mapbox]')) drawMap(card.querySelector('[data-mapbox]'), CURV);
				return;
			}
			if (t.closest('[data-back]')) { e.preventDefault(); if (NAV.length > 1) history.back(); else go(st.view === 'visitor' ? 'activity' : 'summary', { gd: '', gv: '', pg: 1, s: '', sid: '', vid: '', v: '' }); return; }
			var rpb = t.closest('[data-replay]');
			if (rpb) { e.preventDefault(); e.stopPropagation(); watch(rpb.dataset.replay, +rpb.dataset.at || 0); return; }
			var im = t.closest('[data-isthem]'); if (im) { e.preventDefault(); return isThem(im); }
			var lb = t.closest('[data-label]');
			if (lb) { e.preventDefault(); e.stopPropagation(); labelDialog(VIS[lb.dataset.label]); return; }
			var mo = t.closest('[data-more]');
			if (mo) { OPENSTEPS[mo.dataset.more] = 1; mo.previousElementSibling.classList.add('all'); mo.remove(); return; }
			var ad = t.closest('[data-ad]');
			if (ad) { e.preventDefault(); e.stopPropagation(); var box = ad.parentNode.querySelector('.cbv-ad'); if (box) box.classList.toggle('open'); return; }
			var vc = t.closest('[data-mag]');
			if (vc && !t.closest('a,button,select,input,label,textarea,.xp') && !String(window.getSelection ? getSelection() : '')) { var v = VIS[vc.dataset.mag]; if (v) magnify(v); }
		});
	}
	var VIS = {}; // visit id → visit (for clicks)
	var CURV = [];
	function magnify(v, sel) { go('visitor', { s: v.s, sid: v.sid, vid: v.x && v.x.vid ? v.x.vid : '', v: sel || v.id }); }
	var HTITLE = '';
	/* Favorites and what was opened last, on this device */
	function favs() { try { return JSON.parse(localStorage.getItem('cbv_fav') || '[]') || []; } catch (e) { return []; } }
	function recents() { try { return JSON.parse(localStorage.getItem('cbv_rec') || '[]') || []; } catch (e) { return []; } }
	function favToggle(btn) {
		var L = favs(), h = location.hash, on = L.some(function (x) { return x.h === h; });
		if (on) L = L.filter(function (x) { return x.h !== h; }); else { var n = prompt('Name for this favorite', HTITLE + (st.site === 'all' ? '' : ' · ' + shortSite(st.site))); if (!n) return; L.push({ h: h, n: n.slice(0, 80) }); }
		try { localStorage.setItem('cbv_fav', JSON.stringify(L.slice(-20))); } catch (e) {}
		btn.classList.toggle('on', !on); favRail();
	}
	function favRail() {
		var old = $('.cbv-favs', APP), L = favs(); if (old) old.remove(); if (!L.length) return;
		var d = document.createElement('div'); d.className = 'cbv-g cbv-favs open';
		d.innerHTML = '<button class="cbv-nav cbv-gh" data-gh aria-expanded="true">' + ic('star') + '<span>Favorites</span><i></i></button><div class="cbv-sub">' + L.map(function (x) { return '<a class="cbv-nav sub" data-fav="' + esc(x.h) + '" href="' + esc(x.h) + '"><span>' + esc(x.n) + '</span></a>'; }).join('') + '</div>';
		var at = $('.cbv-rail .cbv-install', APP); at.parentNode.insertBefore(d, at);
	}
	function head(title, sub, tools, help) {
		var fav = title && title !== 'Projects' ? '<button class="cbv-star' + (favs().some(function (x) { return x.h === location.hash; }) ? ' on' : '') + '" data-fav title="Keep this report, with its filters and dates, under Favorites" aria-label="Favorite">' + ic('star') + '</button>' : '';
		if (title) HTITLE = title;
		return '<div class="cbv-head">' + (title ? '<h1>' + esc(title) + '</h1>' + fav : '') + '<div class="sub">' + (sub || '') + '</div><div class="cbv-tools">' + (tools || '') +
			(help ? '<details class="cbv-help"><summary title="About this report">' + ic('help') + '<span>About</span></summary><p>' + help + '</p></details>' : '') + '</div>' + chipsHtml() + '</div>';
	}
	var RANGES = [['today', 'Today'], ['yesterday', 'Yesterday'], ['7d', 'Last 7 Days'], ['30d', 'Last 30 Days'], ['month', 'This Month'], ['lastmonth', 'Last Month'], ['custom', 'Custom…']];
	function rangeSel(foot) {
		if (foot) return '<label class="cbv-fsel">' + ic('cal') + '<select data-range aria-label="Date range">' + RANGES.map(function (x) { return '<option value="' + x[0] + '"' + (st.r === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select></label>';
		var o = [['today', 'Today'], ['yesterday', 'Yesterday'], ['7d', 'Last 7 Days'], ['30d', 'Last 30 Days'], ['month', 'This Month'], ['lastmonth', 'Last Month'], ['custom', 'Custom…']];
		var d = rangeDays();
		if (st.r === 'last24') o = [['last24', 'Last 24 Hours']].concat(o);
		return '<select class="cbv-sel" data-range>' + o.map(function (x) { return '<option value="' + x[0] + '"' + (st.r === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select>' +
			(st.r === 'custom' ? '<input type="date" class="cbv-in" data-from value="' + d[0] + '" min="' + FIRST + '" max="' + today() + '"><input type="date" class="cbv-in" data-to value="' + d[1] + '" min="' + FIRST + '" max="' + today() + '">' : '');
	}
	function ppSel() { return '<select class="cbv-sel" data-pp>' + [25, 50, 100].map(function (n) { return '<option value="' + n + '"' + (st.pp === n ? ' selected' : '') + '>' + n + ' Per Page</option>'; }).join('') + '</select>'; }
	function liveBtn() { var on = liveOn(); return '<span class="cbv-live' + (on ? ' on' : '') + '" data-live role="switch" aria-checked="' + on + '"><i></i><b>Live</b></span>'; }
	function liveOn() { try { return localStorage.getItem('cbv_live') !== '0'; } catch (e) { return true; } }
	function bindTools(main) {
		$$('[data-crange]', main).forEach(function (r) { r.addEventListener('change', function () { setQ({ r: this.value }); }); });
		$$('[data-range]', main).forEach(function (r) { r.addEventListener('change', function () { setQ({ r: this.value, from: this.value === 'custom' ? rangeDays()[0] : '', to: this.value === 'custom' ? rangeDays()[1] : '' }); }); });
		$$('[data-from],[data-to]', main).forEach(function (x) { x.addEventListener('change', function () { setQ({ r: 'custom', from: $('[data-from]', main).value, to: $('[data-to]', main).value }); }); });
		$$('[data-day]', main).forEach(function (d) { d.addEventListener('change', function () { if (this.value) setQ({ day: this.value }); }); });
		$$('[data-dayb]', main).forEach(function (b) { b.addEventListener('click', function () { setQ({ day: b.dataset.dayb }); }); });
		var pp = $('[data-pp]', main);
		if (pp) pp.addEventListener('change', function () { try { var p = JSON.parse(localStorage.getItem('cbv_prefs') || '{}'); p.pp = +this.value; localStorage.setItem('cbv_prefs', JSON.stringify(p)); } catch (e) {} setQ({ pp: this.value }); });
		var lv = $('[data-live]', main);
		if (lv) lv.addEventListener('click', function () { var on = !liveOn(); try { localStorage.setItem('cbv_live', on ? '1' : '0'); } catch (e) {} lv.classList.toggle('on', on); lv.setAttribute('aria-checked', on); schedule(); });
		$$('[data-pg]', main).forEach(function (b) { b.addEventListener('click', function () { setQ({ pg: +b.dataset.pg }); }); });
	}
	var PGTOTAL = null; // set by the list views, drawn by actBar()
	function pager(total) { PGTOTAL = total; return ''; }
	function actBar(paged) {
		var t = today(), days = [['last24', 'Last 24 Hours'], ['today', 'Today']], older = [];
		for (var i = 1; i <= 30; i++) { var d = ymdAdd(t, -i); if (d < FIRST) break; (i <= 6 ? days : older).push([d, dayLabel(d)]); }
		var h = '<div class="cbv-actbar">';
		if (paged && PGTOTAL != null) {
			var pages = Math.max(1, Math.ceil(PGTOTAL / st.pp)), pg = Math.min(st.pg, pages);
			h += '<span class="pg"><button data-pg="' + (pg - 1) + '"' + (pg <= 1 ? ' disabled' : '') + ' aria-label="Newer">‹</button><i><span class="w">Page </span><b>' + pg + '</b> <span class="w">of</span><span class="s">/</span> <b>' + pages + '</b></i><button data-pg="' + (pg + 1) + '"' + (pg >= pages ? ' disabled' : '') + ' aria-label="Older">›</button></span>';
		}
		h += '<select class="cbv-sel on days-p" data-day aria-label="Day">' + days.concat(older).map(function (o) { return '<option value="' + o[0] + '"' + (st.day === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>';
		h += days.map(function (d) { return '<button class="d' + (st.day === d[0] ? ' on' : '') + '" data-dayb="' + d[0] + '">' + d[1] + '</button>'; }).join('');
		if (older.length) h += '<select class="cbv-sel days-w' + (older.some(function (o) { return o[0] === st.day; }) ? ' on' : '') + '" data-day aria-label="Older days"><option value="">Older…</option>' + older.map(function (o) { return '<option value="' + o[0] + '"' + (st.day === o[0] ? ' selected' : '') + '>' + wdLabel(o[0]) + '</option>'; }).join('') + '</select>';
		return h + '<span class="sp"></span>' + (paged ? ppSel() : '') + '</div>';
	}
	function pageSlice(list) { var pages = Math.max(1, Math.ceil(list.length / st.pp)); var pg = Math.min(st.pg, pages); return list.slice((pg - 1) * st.pp, pg * st.pp); }

	/* live refresh */
	var timer = null, renderSeq = 0;
	var LIVE_VIEWS = { realtime: 1, activity: 1, other: 1, paths: 1, pageviews: 1, camefrom: 1, kwactivity: 1, downloads: 1, exits: 1 };
	var seen = null; // visit id → t1 shown last time
	function schedule() {
		clearTimeout(timer);
		if (LIVE_VIEWS[st.view] && liveOn() && (st.day === 'last24' || st.day === 'today') && !document.hidden) timer = setTimeout(function () { render(true); }, st.view === 'realtime' ? 15000 : 30000);
	}
	document.addEventListener('visibilitychange', function () { if (!document.hidden && LIVE_VIEWS[st.view]) render(true); else clearTimeout(timer); });

	/* ================= render ================= */
	function render(isLive) {
		closePop();
		var prevView = st.view, prevKey = JSON.stringify([st.site, st.day, st.f]);
		parseHash();
		frame();
		if (!isLive && (prevView !== st.view || prevKey !== JSON.stringify([st.site, st.day, st.f]))) seen = null;
		$('.cbv-sitepick', APP).value = st.site;
		var sce = $('.cbv-scope', APP); sce.value = st.sc; sce.hidden = !SCOPED[st.view];
		$$('.cbv-nav[data-v]', APP).forEach(function (a) { a.classList.toggle('on', a.dataset.v === st.view || (st.view === 'visitor' && a.dataset.v === 'activity') || (st.view === 'page' && a.dataset.v === 'pages-top')); });
		$$('.cbv-g', APP).forEach(function (g) { var has = !!g.querySelector('.cbv-nav.on'); g.classList.toggle('has', has); if (has) { g.classList.add('open'); g.firstChild.setAttribute('aria-expanded', 'true'); } });
		var main = $('.cbv-main', APP);
		var fn = VIEWS[st.view] || VIEWS.projects;
		var seq = ++renderSeq;
		clearInterval(kpiTimer);
		if (!isLive) main.innerHTML = '<div class="cbv-head"><h1>Loading…</h1></div><div class="cbv-body-in mut">Loading visitors…</div>';
		var sc = main.scrollTop;
		return Promise.resolve(fn(main, isLive)).then(function (html) {
			if (seq !== renderSeq || html == null) return;
			// a fresh <main> for every drawing: the click handlers of the drawing before go away with the old one (they piled up: two popups per click)
			var next = main.cloneNode(false);
			next.innerHTML = html;
			main.replaceWith(next);
			main = next;
			if (isLive) main.scrollTop = sc; else { main.scrollTop = NAVBACK && SCR[location.hash] != null ? SCR[location.hash] : 0; NAVBACK = false; }
			bindTools(main); bigTables(main);
			if (!isLive) remember();
			if (AFTER) { var a = AFTER; AFTER = null; a(main); }
			schedule();
		}).catch(function (e) {
			if (seq !== renderSeq) return;
			main.innerHTML = '<div class="cbv-head"><h1>Something went wrong</h1></div><div class="cbv-body-in"><p>' + esc(e.message || e) + '</p><p><button class="cbv-btn" onclick="location.reload()">Reload</button></p></div>';
		});
	}
	function remember() { // recently viewed
		if (/^(visitor|projects)$/.test(st.view) && !HTITLE) return;
		var h = location.hash || '#/summary', n = st.view === 'summary' ? 'Overview' : st.view === 'projects' ? 'Projects' : HTITLE; if (!n) return;
		var L = recents().filter(function (x) { return x.n !== n || x.s !== st.site; }); L.unshift({ h: h, n: n, s: st.site });
		try { localStorage.setItem('cbv_rec', JSON.stringify(L.slice(0, 12))); } catch (e) {}
	}
	/* long tables: 100 rows at a time; every column can be sorted by its heading */
	function cellVal(td) {
		var x = td ? td.getAttribute('data-v') : ''; if (x != null && x !== '') return +x;
		var s = (td ? td.textContent : '').trim(), m = /^(?:(\d+)h )?(?:(\d+)m )?(\d+)([smh])$/.exec(s);
		if (m) return (+(m[1] || 0)) * 3600 + (+(m[2] || 0)) * 60 + (+m[3]) * (m[4] === 'm' && m[1] ? 60 : 1);
		var n = s.replace(/[,%$\s+]/g, ''); return /^-?\d+(\.\d+)?$/.test(n) ? +n : s === '–' ? -Infinity : null;
	}
	function bigTables(root) {
		$$('table.cbv-tbl:not(.cbv-proj):not(.nosort)', root).forEach(function (t) {
			var body = t.tBodies[0], ths = t.tHead ? $$('th', t.tHead) : []; if (!body || t.dataset.big) return; t.dataset.big = 1;
			var rows = $$('tr', body), at = 0, N = 100, bar = null;
			function show() {
				rows.forEach(function (r, i) { r.hidden = i < at || i >= at + N; });
				if (rows.length <= N) return;
				if (!bar) { bar = document.createElement('div'); bar.className = 'cbv-tpg'; (t.closest('.cbv-scroll') || t).insertAdjacentElement('afterend', bar); bar.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; at = Math.max(0, Math.min(Math.floor((rows.length - 1) / N) * N, at + (b.dataset.d === 'n' ? N : -N))); show(); t.scrollIntoView({ block: 'nearest' }); }); }
				bar.innerHTML = '<button data-d="p"' + (at ? '' : ' disabled') + '>‹</button><span>' + nf(at + 1) + '–' + nf(Math.min(rows.length, at + N)) + ' of ' + nf(rows.length) + '</span><button data-d="n"' + (at + N < rows.length ? '' : ' disabled') + '>›</button>';
			}
			if (rows.length > 1) ths.forEach(function (th, i) {
				if (!th.textContent.trim()) return;
				th.classList.add('srt'); th.tabIndex = 0;
				var f = function () {
					var dir = th.classList.contains('dn') ? 1 : -1;
					ths.forEach(function (x) { x.classList.remove('up', 'dn'); }); th.classList.add(dir < 0 ? 'dn' : 'up');
					rows.sort(function (a, b) { var x = cellVal(a.cells[i]), y = cellVal(b.cells[i]); if (x == null || y == null) return -dir * String(a.cells[i] ? a.cells[i].textContent : '').localeCompare(String(b.cells[i] ? b.cells[i].textContent : '')); return dir * (x - y); });
					rows.forEach(function (r) { body.appendChild(r); }); at = 0; show();
				};
				th.addEventListener('click', f); th.addEventListener('keydown', function (e) { if (e.key === 'Enter') f(); });
			});
			show();
		});
	}
	var AFTER = null;
	function after(f) { AFTER = f; }
	function siteName() { return st.site === 'all' ? 'All sites' : SITES[st.site].name; }

	/* ---------- aggregation helpers ---------- */
	function count(list, keyFn, w) {
		var m = {}, out = [];
		list.forEach(function (x) { var ks = keyFn(x); if (ks == null || ks === '') return; (Array.isArray(ks) ? ks : [ks]).forEach(function (k) { if (k == null || k === '') return; m[k] = (m[k] || 0) + (w ? w(x) : 1); }); });
		for (var k in m) out.push([k, m[k]]);
		out.sort(function (a, b) { return b[1] - a[1]; });
		return out;
	}
	function topTable(rows, total, opt) {
		opt = opt || {};
		if (!rows.length) return '<div class="cbv-empty">' + (opt.empty || 'Nothing in this range yet.') + '</div>';
		var lim = opt.limit ? rows.slice(0, opt.limit) : rows;
		var max = Math.max.apply(null, rows.map(function (r) { return r[1]; }).concat([1])); // rows are not always sorted by count (e.g. by day)
		return '<div class="cbv-scroll"><table class="cbv-tbl"><thead><tr><th>' + esc(opt.h || 'Name') + '</th><th class="n">' + esc(opt.c || 'Count') + '</th><th class="n">%</th></tr></thead><tbody>' +
			lim.map(function (r) { var cell = opt.fmt ? opt.fmt(r[0]) : esc(r[0]), f = opt.rf ? opt.rf(r[0]) : null;
				if (f) cell = '<button class="cbv-rowf" data-rowf="' + esc(JSON.stringify(f)) + '" title="Show only these visitors">' + cell + '</button>';
					else if (opt.gd) cell = glink(opt.gd, opt.gk ? opt.gk(r[0]) : r[0], cell, opt.go) + (opt.out && safeUrl(r[0]) ? ' <a class="cbv-out" target="_blank" rel="noopener noreferrer" href="' + esc(safeUrl(r[0])) + '" title="Open the link itself" aria-label="Open the link itself">' + ic('out') + '</a>' : '');
				return '<tr><td class="cbv-bar" style="--w:' + Math.max(1, r[1] / max * 100).toFixed(1) + '%">' + cell + '</td><td class="n">' + nf(r[1]) + '</td><td class="n">' + pct(r[1], total) + '</td></tr>'; }).join('') + '</tbody></table></div>';
	}

	var RF = {
		src: function (k) { for (var c in CH) if (CH[c] === k) return { k: 'src', op: 'is', v: c }; return null; },
		ref: function (k) { return { k: 'ref', op: 'is', v: k }; },
		cc: function (k) { return { k: 'loc', op: 'is', v: cname(k) }; },
		first: function (k) { return { k: 'loc', op: 'is', v: k.split(', ')[0] }; }
	};

	var DIM = {
		src: { n: 'Traffic source', get: function (v) { return CH[v._src.ch]; } },
		via: { n: 'Came from', get: function (v) { return CH[v._src.ch] + ' · ' + (v._src.name || '(none)'); } },
		dom: { n: 'Referring site', get: function (v) { return v._src.d || null; } },
		ref: { n: 'Referring link', get: function (v) { return v._ref || null; }, fmt: function (k) { return k.replace(/^https?:\/\/(www\.)?/, ''); } },
		kw: { n: 'Search keyword', get: function (v) { return v._src.kw || null; } },
		camp: { n: 'Campaign', get: function (v) { var q = v._src.q; return q.utm_campaign || (q.gad_campaignid ? 'Google Ads #' + q.gad_campaignid : null); } },
		pcamp: { n: 'Paid campaign', get: function (v) { var q = v._src.q; return v._src.ch === 'paid' ? q.utm_campaign || (q.gad_campaignid ? 'Google Ads #' + q.gad_campaignid : v._src.name) : null; } },
		sm: { n: 'UTM source / medium', get: function (v) { var q = v._src.q; return q.utm_source || q.utm_medium ? (q.utm_source || '(none)') + ' / ' + (q.utm_medium || '(none)') : null; } },
		utm3: { n: 'UTM source / medium / campaign', get: function (v) { var q = v._src.q; return q.utm_source || q.utm_campaign ? [q.utm_source || '(none)', q.utm_medium || '(none)', q.utm_campaign || '(none)'].join(' / ') : null; } },
		cont: { n: 'utm_content', get: function (v) { return v._src.q.utm_content || null; } },
		term: { n: 'Ad keyword (utm_term)', get: function (v) { return v._src.q.utm_term || null; } },
		cc: { n: 'Country', get: function (v) { return v.cc || null; }, fmt: function (k) { return cname(k); } },
		rg: { n: 'State / region', get: function (v) { return v.rg ? rname(v.rg) + ', ' + v.cc : null; } },
		ct: { n: 'City', get: function (v) { return v.ct ? v.ct + (v.rg ? ', ' + rname(v.rg) : '') + ', ' + v.cc : null; } },
		place: { n: 'Place', get: function (v) { return v._place || cname(v.cc) || null; } },
		isp: { n: 'Network (ISP)', get: function (v) { return v.x && v.x.isp ? v.x.isp : null; } },
		br: { n: 'Browser', get: function (v) { return v.x && v.x.br ? v.x.br.replace(/ [\d.]+$/, '') : bname(v.b); } },
		pf: { n: 'Platform', get: function (v) { return platform(v.dv); } },
		sc: { n: 'Screen resolution', get: function (v) { return v.sc; } },
		os: { n: 'Operating system', get: function (v) { return v.x && v.x.osv ? v.x.osv : v.os; } },
		dv: { n: 'Device', get: function (v) { return sys2(v); } },
		title: { n: 'Page title', get: function (v) { return v.p.map(function (p) { return p[3] || '(no title)'; }); } },
		goal: { n: 'Goal reached', get: function (v) { return v._conv; }, fmt: function (k) { var g = GOALS.filter(function (x) { return x.id === k; })[0]; return g ? g.n : k; } },
		ex: { n: 'Outbound link clicked', get: function (v) { return v._ex; }, fmt: function (k) { return k.replace(/^https?:\/\/(www\.)?/, ''); } },
		dl: { n: 'File downloaded', get: function (v) { return v._dl; }, fmt: function (k) { return k.replace(/^https?:\/\/(www\.)?/, ''); } }
	};
	/* the day picked on a day screen, as the range of the screen its rows open */
	function dayR() { return st.day === 'last24' || st.day === 'today' ? { r: st.day } : { r: 'custom', from: st.day, to: st.day }; }
	function glink(gd, gv, html, over) { return '<a class="cbv-rowg" href="' + esc(href('group', Object.assign({ gd: gd, gv: gv, pg: 1, tab: '' }, over))) + '" title="See everyone in this row">' + html + '</a>'; }
	/* a page inside a list: its name opens the page's own screen, the small arrow opens the page itself */
	function pageA(v, p, txt) { return '<a class="url" href="' + esc(href('page', { pu: pkey(v, p), pg: 1, tab: '' })) + '" title="See this page: its numbers and everyone who went on it">' + esc(txt) + '</a> <a class="cbv-out" target="_blank" rel="noopener noreferrer" href="' + esc(purl(v, p)) + '" title="Open the page itself" aria-label="Open the page itself">' + ic('out') + '</a>'; }
	var PT = {}; // page address → its latest title
	function pageFmt(u) {
		var t = PT[u] || '', s = u.replace(/^https:\/\/(www\.)?/, ''), su = safeUrl(u);
		return '<a class="url" href="' + esc(href('page', { pu: u, pg: 1, tab: '' })) + '" title="See this page: its numbers and everyone who went on it">' + esc(s.length > 110 ? s.slice(0, 108) + '…' : s) + '</a>' +
			(su ? ' <a class="cbv-out" target="_blank" rel="noopener noreferrer" href="' + esc(su) + '" title="Open the page itself" aria-label="Open the page itself">' + ic('out') + '</a>' : '') + (t ? ' <span class="pt">' + esc(t) + '</span>' : '');
	}
	/* report rows group by page: ad / campaign tags (fbclid, gclid, utm_…) are dropped from the address so one page is one row */
	var TRK = /^(fbclid|gclid|gad_[a-z_]*|gbraid|wbraid|msclkid|dclid|utm_[a-z_]*|mc_cid|mc_eid|igshid|srsltid)$/i;
	function cleanQ(q) { return q ? q.split('&').filter(function (kv) { return kv && !TRK.test(kv.split('=')[0]); }).join('&') : ''; }
	function pkey(v, p) { var q = cleanQ(p[2]); var u = 'https://' + host(p[4] || v.s) + p[1] + (q ? '?' + q : ''); if (p[3]) PT[u] = p[3]; return u; }
	function tabsCard(title, tabs, opt) {
		opt = opt || {};
		return '<section class="cbv-card"><header><h3>' + esc(title) + '</h3>' + (opt.right || '') + '</header><div class="cbv-tabs">' + tabs.map(function (t, i) { return '<button data-tab="' + t.k + '"' + (t.full ? ' data-full="' + esc(t.full) + '"' : '') + ' class="' + (i ? '' : 'on') + '">' + esc(t.n) + '</button>'; }).join('') + '</div>' +
			tabs.map(function (t, i) { return '<div class="inner" data-pane="' + t.k + '"' + (i ? ' hidden' : '') + '>' + t.html + '</div>'; }).join('') +
			'<footer>' + rangeSel(1) + (tabs[0].full ? '<a data-full href="' + esc(tabs[0].full) + '">' + ic('rep') + 'Full Report</a>' : '') + '</footer></section>';
	}
	function visitorsOf(vs) { var m = {}; vs.forEach(function (v) { m[v._vkey] = 1; }); return Object.keys(m).length; }
	function newOf(vs) { var m = {}; vs.forEach(function (v) { if (v.nw) m[v._vkey] = 1; }); return Object.keys(m).length; }
	function retOf(vs) { var m = {}; vs.forEach(function (v) { if (!v.nw) m[v._vkey] = 1; }); return Object.keys(m).length; } // somebody new in the range who came back in it is counted in both
	var RETTIP = 'Visitors with at least one visit that was not their first. Somebody who was new in this range and came back counts as new and as returning, so the two can add up to more than all visitors.';
	function pvOf(vs) { return vs.reduce(function (a, v) { return a + v.n; }, 0); }
	function filtersBtn() { return '<button class="cbv-btn pri" data-addf>' + ic('filt') + 'Add Filter</button>'; }
	function exportBtn(id) { return '<button class="cbv-btn" data-export="' + (id || 'x') + '">' + ic('csv') + 'Export CSV</button><button class="cbv-btn cbv-cpt" data-copytbl title="Copy the same rows, to paste into a spreadsheet">' + ic('copy') + 'Copy</button>'; }
	function onExport(main, fn) { $$('[data-export]', main).forEach(function (b) { b.addEventListener('click', fn); }); $$('[data-copytbl]', main).forEach(function (b) { b.addEventListener('click', function () { COPYING = true; try { fn(); } finally { COPYING = false; } }); }); }
	function visitorCell(v) {
		return '<a href="' + esc(href('visitor', { s: v.s, sid: v.sid, vid: v.x && v.x.vid ? v.x.vid : '', v: v.id })) + '">' + (v._lbl ? '<b>' + esc(v._lbl) + '</b> · ' : '') + '<span class="cbv-flag">' + flag(v.cc) + '</span>' + esc(v._place || 'Unknown') + '</a> <span class="mut">· ' + esc(sys2(v)) + (v.x && v.x.isp ? ' · ' + esc(v.x.isp) : '') + '</span>';
	}

	/* ================= views ================= */
	var VIEWS = {};

	VIEWS.projects = function () {
		return savedGet('projects').then(function (j) {
			var t = { today: 0, yest: 0, month: 0, total: 0 };
			var rows = j.rows.map(function (r) {
				['today', 'yest', 'month', 'total'].forEach(function (k) { t[k] += r[k]; });
				var mx = Math.max.apply(null, r.spark.concat([1]));
				var pts = r.spark.map(function (y, i) { return (i * (260 / Math.max(1, r.spark.length - 1))).toFixed(1) + ',' + (40 - y / mx * 36).toFixed(1); }).join(' ');
				return '<tr><td class="pn"><a title="' + esc(r.name) + '" href="' + esc(href('summary', { site: r.k, f: '' })) + '">' + esc(r.name) + '</a></td>' +
					'<td class="sp"><svg class="cbv-spark" viewBox="0 0 260 42" preserveAspectRatio="none"><polygon class="a" points="0,41 ' + pts + ' 260,41"/><polyline points="' + pts + '"/></svg></td>' +
					'<td class="n" data-l="Today">' + nf(r.today) + '</td><td class="n" data-l="Yesterday">' + nf(r.yest) + '</td><td class="n" data-l="This month">' + nf(r.month) + '</td><td class="n" data-l="Total">' + nf(r.total) + '</td>' +
					'<td class="act"><button class="cbv-btn" data-rename="' + esc(r.k) + '" data-n="' + esc(r.name) + '">Rename</button> <a class="cbv-btn open" href="' + esc(href('summary', { site: r.k, f: '' })) + '">Open →</a></td></tr>';
			});
			after(function (main) {
				main.addEventListener('click', function (e) {
					var b = e.target.closest('[data-rename]'); if (!b) return;
					var n = prompt('Name for this site', b.dataset.n); if (!n || n.trim() === b.dataset.n) return;
					api('site', { method: 'POST', body: { site: b.dataset.rename, name: n.trim() } }).then(function () { location.reload(); }).catch(function (x) { toast(x.message || 'Could not rename'); });
				});
			});
			return head('Projects', 'Page views · updated ' + esc(fdm(j.at * 1000))) +
				'<div class="cbv-body-in"><div class="cbv-panel"><div class="cbv-scroll"><table class="cbv-tbl cbv-proj"><thead><tr><th>Project</th><th>Traffic <span class="mut">· ' + (j.rows[0] && j.rows[0].spark.length < 30 ? 'since ' + esc(dayLabel(j.first)) : '30 days') + '</span></th><th class="n">Today</th><th class="n">Yesterday</th><th class="n">This Month</th><th class="n" title="Since ' + esc(dayLabel(j.first)) + '">Total</th><th></th></tr></thead><tbody>' + rows.join('') +
				'<tr class="tot"><td class="pn">All sites</td><td class="sp"></td><td class="n" data-l="Today">' + nf(t.today) + '</td><td class="n" data-l="Yesterday">' + nf(t.yest) + '</td><td class="n" data-l="This month">' + nf(t.month) + '</td><td class="n" data-l="Total">' + nf(t.total) + '</td><td class="act"><a class="cbv-btn open" href="' + esc(href('summary', { site: 'all', f: '' })) + '">All sites →</a></td></tr></tbody></table></div></div>' +
				'<p class="mut cbv-foot">Total = since ' + esc(dayLabel(j.first)) + ', the day Chabad Stats was installed.' + (C.setup ? ' <a href="' + esc(C.setup) + '">Add or remove a site</a>' : '') + '</p></div>';
		});
	};

	function chartData(vs, d0, d1) {
		var hourly = d0 === d1, keys = [], idx = {};
		if (hourly) for (var h = 0; h < 24; h++) { keys.push(h); idx[h] = h; }
		else { for (var d = d0, i = 0; d <= d1 && i < 400; d = ymdAdd(d, 1), i++) { idx[d] = keys.length; keys.push(d); } }
		var pv = keys.map(function () { return 0; }), se = pv.slice(), vi = keys.map(function () { return {}; }), nv = keys.map(function () { return {}; }), rt = keys.map(function () { return {}; });
		vs.forEach(function (v) {
			v.p.forEach(function (p) { var k = hourly ? hourOf(p[0]) : ymd(p[0]); if (idx[k] != null) pv[idx[k]]++; });
			var k = hourly ? hourOf(v.t0) : ymd(v.t0);
			if (idx[k] != null) { se[idx[k]]++; vi[idx[k]][v._vkey] = 1; (v.nw ? nv : rt)[idx[k]][v._vkey] = 1; }
		});
		var n = function (m) { return Object.keys(m).length; };
		return { hourly: hourly, labels: keys.map(function (k) { return hourly ? (k % 12 || 12) + (k < 12 ? 'am' : 'pm') : (keys.length > 10 ? String(+k.slice(8)) : wdLabel(k)); }), keys: keys, pv: pv, se: se, vi: vi.map(n), nv: nv.map(n), rt: rt.map(n), open: !hourly && d1 === today() && keys.length > 1 };
	}
	var SERIES = [['pv', 'Page Views', '#bccf35'], ['se', 'Sessions', '#55c0e4'], ['vi', 'Visitors', '#c2569a'], ['nv', 'New Visitors', '#f2b32c']];
	function fmtK(n) { return n >= 10000 ? Math.round(n / 1000) + 'K' : n >= 1000 ? (Math.round(n / 100) / 10) + 'K' : String(n); }
	function drawChart(canvas, cd) {
		chartjs().then(function () {
			if (!window.Chart || !canvas.isConnected) return;
			var dark = window.matchMedia && document.documentElement.classList.contains('cbv-dark') && document.body.classList.contains('cbv-front');
			var grid = dark ? '#3a3b3f' : '#d5dbe3', tick = dark ? '#a8abaf' : '#555', hole = dark ? '#232427' : '#fff';
			var labels = { id: 'cbvLabels', afterDatasetsDraw: function (ch) { // the numbers above the points (page views, and sessions where there is room)
				if (cd.keys.length > 31) return;
				var c = ch.ctx; c.save(); c.font = '11px sans-serif'; c.fillStyle = tick; c.textAlign = 'center';
				[0, 1].forEach(function (di) {
					if (!ch.isDatasetVisible(di)) return;
					ch.getDatasetMeta(di).data.forEach(function (pt, i) {
						var val = ch.data.datasets[di].data[i];
						if (!val || (di === 1 && ch.isDatasetVisible(0) && Math.abs(pt.y - ch.getDatasetMeta(0).data[i].y) < 15)) return;
						c.fillText(val, pt.x, pt.y - 8);
					});
				});
				c.restore();
			} };
			var ch = new window.Chart(canvas, {
				type: 'line',
				data: { labels: cd.labels, datasets: SERIES.map(function (s) { return { label: s[1], data: cd[s[0]], borderColor: s[2], backgroundColor: s[2], pointBackgroundColor: hole, pointBorderColor: s[2], pointBorderWidth: 2, pointRadius: cd.keys.length > 45 ? 0 : 3.5, pointHoverRadius: 5, borderWidth: 2, cubicInterpolationMode: 'monotone',
					segment: { borderDash: function (c) { return cd.open && c.p1DataIndex === cd.keys.length - 1 ? [5, 4] : undefined; } } }; }) },
				options: { maintainAspectRatio: false, layout: { padding: { top: 18, right: 8 } }, interaction: { mode: 'index', intersect: false }, plugins: { legend: { display: false }, tooltip: { backgroundColor: 'rgba(22,40,72,.94)', padding: 10, cornerRadius: 8, boxPadding: 4, usePointStyle: true,
						callbacks: { title: function (it) { var i = it[0].dataIndex; return cd.hourly ? it[0].label : wdLabel(cd.keys[i]) + (cd.open && i === cd.keys.length - 1 ? ' (so far)' : ''); } } } },
					scales: { x: { grid: { display: false }, ticks: { color: tick, maxRotation: 0, autoSkip: true } }, y: { beginAtZero: true, border: { display: false, dash: [4, 4] }, grid: { color: grid }, ticks: { color: tick, precision: 0, maxTicksLimit: 5 } } } },
				plugins: [labels]
			});
			$$('[data-ser]', canvas.closest('.cbv-card')).forEach(function (cb) { cb.addEventListener('change', function () { ch.setDatasetVisibility(+cb.dataset.ser, cb.checked); ch.update(); }); });
		}).catch(function () { canvas.parentNode.innerHTML = '<div class="cbv-empty">Chart could not load.</div>'; });
	}

	/* Length of a visit: the time from arriving to the last activity. A one-page visit counts only when it was measured (4.0); before that nobody knew how long it was. */
	function lenOf(v) { return v.m && v.m.el ? v.m.el : v.n > 1 ? v._len : null; }
	function mean(list) { var a = list.filter(function (x) { return x != null; }); return a.length ? a.reduce(function (x, y) { return x + y; }, 0) / a.length : null; }
	/* a confirmed conversion: as the server says (the emailed report counts the same); without its answer a gift, a confirmed form or a goal page */
	function sureConv(v) { return v.oc ? v.oc.k === 'conv' : v._conv.some(function (id) { var g = GOALS.filter(function (x) { return x.id === id; })[0]; return g && !(g.t === 'event' && /^(download|outbound)$/.test(g.m)); }); }
	function kpiHtml(tv, raw) { // tv = the visits the switch at the top counts; raw = every visit of today, for the last tile
		var av = onlyF(raw), now = Date.now(), on = tv.filter(function (v) { return now - v.t1 < 5 * 60000; }).length;
		var avg = mean(tv.map(lenOf)), ms = tv.filter(function (v) { return v._en != null; }), act = mean(ms.map(function (v) { return v._en; })), ownF = st.f.length ? JSON.stringify(st.f) : '';
		var tile = function (to, lab, val, sub, tip, over) { return '<a class="cbv-kpi" href="' + esc(href(to, Object.assign(to === 'landing' ? { r: 'today' } : { day: 'today' }, over || {}))) + '" title="' + esc(tip) + '"><small>' + lab + '</small><b>' + val + '</b>' + (sub ? '<em class="cbv-dl">' + sub + '</em>' : '') + '</a>'; }; // every tile opens its list for today
		return '<div class="cbv-kpis"><a class="cbv-kpi now' + (on ? ' live' : '') + '" href="' + esc(href('realtime', {})) + '" title="Sessions active in the last 5 minutes. Click for Live Visitors."><small><i></i>Online now</small><b>' + nf(on) + '</b><em class="cbv-dl">last 5 min</em></a>' +
			tile('pageviews', 'Page views', fmtK(pvOf(tv)), 'today', nf(pvOf(tv)) + ' page views today. Click to see each one.') + tile('paths', 'Sessions', fmtK(tv.length), 'today', 'Click for each session and the pages it saw.') + tile('activity', 'Visitors', fmtK(visitorsOf(tv)), nf(newOf(tv)) + ' new', 'Click for Visitor Activity.') +
			(ms.length ? tile('engagement', 'Avg. active time', sdur(act), 'in ' + nf(ms.length) + ' of ' + nf(tv.length) + ' sessions', 'The time a page was in front and in use, on average, in the ' + nf(ms.length) + ' sessions of today where it was measured.', { r: 'today' }) : tile('landing', 'Avg. visit', avg ? sdur(avg) : '–', 'first to last sign', 'From arriving to the last activity, pauses included. One-page visits count when their time was measured.')) +
			tile('paths', 'All visitors', fmtK(visitorsOf(av)), 'with bots', nf(visitorsOf(av)) + ' visitors today, likely bots and very short visits included. Click for every session.', { sc: 'all', f: ownF }) + '</div>';
	}
	var kpiTimer = null;
	/* What a period is compared with */
	var CPS = [['prev', 'the period before'], ['week', 'the same days last week'], ['month', 'the same days last month'], ['year', 'the same days last year'], ['custom', 'other dates…'], ['none', 'nothing']];
	function monthsBack(d, n) { var y = +d.slice(0, 4), m = +d.slice(5, 7) - n; while (m < 1) { m += 12; y--; } var dd = Math.min(+d.slice(8), new Date(Date.UTC(y, m, 0)).getUTCDate()); return y + '-' + ('0' + m).slice(-2) + '-' + ('0' + dd).slice(-2); }
	function daysN(a, b) { return Math.round((new Date(b + 'T12:00:00Z') - new Date(a + 'T12:00:00Z')) / 86400000) + 1; }
	function compareDays(d) {
		var n = daysN(d[0], d[1]), k = st.cp;
		if (k === 'none') return null;
		if (k === 'week') { var w = Math.ceil(n / 7) * 7; return [ymdAdd(d[0], -w), ymdAdd(d[1], -w)]; }
		if (k === 'month') return [monthsBack(d[0], 1), monthsBack(d[1], 1)];
		if (k === 'year') return [monthsBack(d[0], 12), monthsBack(d[1], 12)];
		if (k === 'custom') return st.cf && st.ct ? (st.cf <= st.ct ? [st.cf, st.ct] : [st.ct, st.cf]) : [ymdAdd(d[0], -n), ymdAdd(d[0], -1)];
		return [ymdAdd(d[0], -n), ymdAdd(d[0], -1)];
	}
	/* The visits to compare with. A period that is not over yet is compared with the same part of the other one. */
	function loadCompare(d) {
		var p = compareDays(d); if (!p) return Promise.resolve(null);
		if (p[1] < FIRST) return Promise.resolve({ d: p, none: 1 });
		return load({ site: st.site, from: p[0] < FIRST ? FIRST : p[0], to: p[1] }).then(function (j) {
			var vs = j.visits, cutT = '';
			if (d[1] === today()) { cutT = ftm(Date.now()); var now = parts(Date.now()), mins = +now.hour * 60 + +now.minute; vs = vs.filter(function (v) { if (ymd(v.t0) !== p[1]) return true; var x = parts(v.t0); return +x.hour * 60 + +x.minute <= mins; }); }
			return { d: p, visits: vs, clicks: j.clicks, part: p[0] < FIRST ? 1 : 0, cut: cutT };
		});
	}
	function numbers(vs) {
		var m = vs.filter(function (v) { return v._en != null; }), vi = visitorsOf(vs), nv = newOf(vs), con = vs.filter(sureConv).length;
		return { pv: pvOf(vs), se: vs.length, vi: vi, nv: nv, rv: retOf(vs), en: mean(m.map(function (v) { return v._en; })), mn: m.length, len: mean(vs.map(lenOf)),
			es: m.length ? m.filter(function (v) { return v.n === 1 && v._en >= 10000; }).length : null, cv: con, cr: vs.length ? con / vs.length * 100 : null, mob: vs.length ? vs.filter(function (v) { return v.dv === 'mobile' || v.dv === 'tablet'; }).length / vs.length * 100 : null };
	}
	function delta(a, b, unit) { // unit: '' = percent change, 'pt' = points between two percentages
		if (a == null || b == null) return '';
		if (unit === 'pt') { var x = Math.round((a - b) * 10) / 10; return '<em class="cbv-dl ' + (x > 0 ? 'up' : x < 0 ? 'down' : '') + '">' + (x > 0 ? '▲ ' : x < 0 ? '▼ ' : '') + Math.abs(x) + ' pts</em>'; }
		if (!b) return a ? '<em class="cbv-dl up">▲ from 0</em>' : '<em class="cbv-dl">same</em>';
		var p = Math.round((a - b) / b * 100); return '<em class="cbv-dl ' + (p > 0 ? 'up' : p < 0 ? 'down' : '') + '">' + (p > 0 ? '▲ ' : p < 0 ? '▼ ' : '') + (p ? Math.abs(p) + '%' : 'same') + '</em>';
	}
	var OVC = [['today', 'Today so far'], ['period', 'This period, compared'], ['chart', 'Graph'], ['pages', 'Pages'], ['src', 'Traffic Sources'], ['sys', 'Browser & Device'], ['loc', 'Locations'], ['who', 'New, returning, local'], ['move', 'Largest increases and decreases'], ['top', 'Pages that bring conversions'], ['conv', 'Goals Reached'], ['ex', 'Outbound Links'], ['dl', 'Downloads']];
	function ovLayout() { var p = pref('ov', {}), o = (p.o || []).filter(function (k) { return OVC.some(function (x) { return x[0] === k; }); }); OVC.forEach(function (x, i) { if (o.indexOf(x[0]) < 0) o.splice(Math.min(i, o.length), 0, x[0]); }); return { o: o, h: p.h || [] }; }
	function ovDialog() {
		var L = ovLayout(), nm = {}; OVC.forEach(function (x) { nm[x[0]] = x[1]; });
		dialog('<h3>Arrange the Overview</h3><p class="mut" style="margin:0 0 6px">Switch cards on or off and move them. This is kept on this device.</p><div class="cbv-ovl"></div><div class="acts"><button class="cbv-btn" id="ov-reset" style="margin-right:auto">Restore the usual layout</button><button class="cbv-btn pri" data-close>Done</button></div>', function (box, close) {
			var list = box.querySelector('.cbv-ovl');
			function draw() { list.innerHTML = L.o.map(function (k, i) { return '<div><label class="chk"><input type="checkbox" data-k="' + k + '"' + (L.h.indexOf(k) < 0 ? ' checked' : '') + '> ' + esc(nm[k]) + '</label><button class="cbv-btn" data-mv="-1" data-k="' + k + '" aria-label="Move ' + esc(nm[k]) + ' up"' + (i ? '' : ' disabled') + '>↑</button><button class="cbv-btn" data-mv="1" data-k="' + k + '" aria-label="Move ' + esc(nm[k]) + ' down"' + (i < L.o.length - 1 ? '' : ' disabled') + '>↓</button></div>'; }).join(''); }
			function keep() { setPref('ov', L); render(true); }
			draw();
			list.addEventListener('change', function (e) { var k = e.target.dataset.k; L.h = L.h.filter(function (x) { return x !== k; }); if (!e.target.checked) L.h.push(k); keep(); });
			list.addEventListener('click', function (e) { var b = e.target.closest('[data-mv]'); if (!b) return; var i = L.o.indexOf(b.dataset.k), j = i + +b.dataset.mv; L.o.splice(i, 1); L.o.splice(j, 0, b.dataset.k); draw(); keep(); });
			box.querySelector('#ov-reset').addEventListener('click', function () { setPref('ov', null); close(); render(true); });
		});
	}
	/* Local = the regions and the distance set under Settings (cbv_is_local in calendar.php); nothing set = nothing is called local */
	var HOME = null, homeP = null;
	function homeLoad() { return homeP || (homeP = api('quiet').then(function (j) { var p = (j && j.place) || {}, d = p.set && p.km > 0; HOME = (p.regions || []).length || d ? { reg: p.regions || [], km: d ? +p.km : 0, lat: +p.lat, lng: +p.lon, n: j.local || '' } : null; return HOME; }, function () { homeP = null; return null; })); }
	function placeKey(v) { return v.cc + '|' + (v.rg || '') + '|' + (v.ct || ''); }
	function geoFill(vs) {
		var need = {}; vs.forEach(function (v) { if (v.cc && v.ct && !(placeKey(v) in geoCache)) need[placeKey(v)] = 1; });
		need = Object.keys(need); if (!need.length) return Promise.resolve();
		return api('geo', { method: 'POST', body: { places: need } }).then(function (j) { need.forEach(function (k) { geoCache[k] = j.pos[k] || null; }); });
	}
	function isLocal(v) {
		if (!HOME || !v.cc) return null; var R = Math.PI / 180, H = HOME;
		if (H.reg.indexOf(v.cc) >= 0 || (v.rg && H.reg.indexOf(v.rg) >= 0)) return true;
		if (!H.km) return v.rg || !H.reg.some(function (x) { return x.indexOf(v.cc + '-') === 0; }) ? false : null;
		var p = v.ct ? geoCache[placeKey(v)] : null; if (!p) return null;
		var a = Math.pow(Math.sin((p[0] - H.lat) * R / 2), 2) + Math.cos(H.lat * R) * Math.cos(p[0] * R) * Math.pow(Math.sin((p[1] - H.lng) * R / 2), 2);
		return 12742 * Math.asin(Math.min(1, Math.sqrt(a))) <= H.km;
	}
	function splitTable(rows, total, h) { return topTable(rows.filter(function (x) { return x[1]; }), total, { h: h, c: 'Sessions' }); }
	VIEWS.summary = function () {
		var d = rangeDays();
		var cdays = d.slice();
		if (cdays[0] < FIRST && cdays[1] >= FIRST) cdays[0] = FIRST; // no empty days before our data starts
		var LY = ovLayout(), show = function (k) { return LY.h.indexOf(k) < 0; };
		if (show('chart')) chartjs().catch(function () {}); // fetch the chart library while the numbers load
		return Promise.all([loadRange(), load({ site: st.site, from: today(), to: today() }), load({ site: st.site, from: cdays[0], to: cdays[1] }), savedGet('bots?site=' + st.site + '&from=' + d[0] + '&to=' + d[1]).catch(function () { return null; }), show('period') || show('move') ? loadCompare(cdays).catch(function () { return null; }) : null]).then(function (r) {
			var all = r[0], vs = applyF(all.visits), tv = applyF(r[1].visits), cvs = applyF(r[2].visits), bots = r[3], cmp = r[4], pvs = cmp && cmp.visits ? applyF(cmp.visits) : null;
			CURV = vs; vs.forEach(function (v) { VIS[v.id] = v; });
			var cd = chartData(cvs, cdays[0], cdays[1]), perLab = wdLabel(cdays[0]) + (cdays[0] === cdays[1] ? '' : ' – ' + wdLabel(cdays[1]));
			var pv = pvOf(vs), se = vs.length, K = {};
			var tot = [pvOf(cvs), cvs.length, visitorsOf(cvs), newOf(cvs)];
			var totals = '<div class="cbv-totals">' + SERIES.map(function (s, i) { return '<label><span><input type="checkbox" data-ser="' + i + '" checked style="--c:' + s[2] + '"> ' + s[1] + '</span><b title="' + nf(tot[i]) + '">' + fmtK(tot[i]) + '</b></label>'; }).join('') + '</div>';
			var okv = {}; vs.forEach(function (v) { okv[v.id] = 1; });
			var clicks = all.clicks.filter(function (c) { return okv[c.v]; });
			var A = numbers(cvs), P = pvs && !(cmp && cmp.part) ? numbers(pvs) : null, over = { r: st.r, from: cdays[0], to: cdays[1] };
			var pt = function (to, lab, val, dl, tip, o2) { return '<a class="cbv-kpi" href="' + esc(href(to, Object.assign({}, over, o2 || {}))) + '" title="' + esc(tip) + '"><small>' + lab + '</small><b>' + val + '</b>' + (dl || '') + '</a>'; };
			var NM = '<em class="cbv-dl">not measured yet</em>', conf = st.f.length ? st.f : [], wf = function (f) { return { f: JSON.stringify(conf.concat([f])) }; };
			K.today = kpiHtml(tv, r[1].visits);
			K.today = '<h2 class="cbv-ovh">Today so far</h2>' + K.today;
			var cpsel = '<label class="cbv-cps">compared with <select class="cbv-sel" data-cp aria-label="Compare with">' + CPS.map(function (x) { return '<option value="' + x[0] + '"' + (st.cp === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select>' + (st.cp === 'custom' ? ' <input type="date" class="cbv-in" data-cf aria-label="Compare from" value="' + esc(cmp ? cmp.d[0] : '') + '" min="' + FIRST + '"> <input type="date" class="cbv-in" data-ct aria-label="Compare to" value="' + esc(cmp ? cmp.d[1] : '') + '">' : '') + '</label>';
			var cnote = !cmp ? '' : cmp.none ? 'There are no numbers from before ' + dayLabel(FIRST) + ' to compare with.' : (wdLabel(cmp.d[0]) + (cmp.d[0] === cmp.d[1] ? '' : ' – ' + wdLabel(cmp.d[1])) + (cmp.cut ? ', up to the same time of day' : '') + (cmp.part ? '. Our numbers start ' + dayLabel(FIRST) + ', so that period is not complete and no change is worked out' : '') + '.');
			K.period = '<h2 class="cbv-ovh">' + esc(perLab) + ' ' + cpsel + '</h2><div class="cbv-kpis cbv-per">' +
				pt('pages-top', 'Page views', fmtK(A.pv), P && delta(A.pv, P.pv), nf(A.pv) + (P ? ', before ' + nf(P.pv) : '')) +
				pt('landing', 'Sessions', fmtK(A.se), P && delta(A.se, P.se), nf(A.se) + (P ? ', before ' + nf(P.se) : '')) +
				pt('landing', 'New visitors', fmtK(A.nv), P && delta(A.nv, P.nv), nf(A.nv) + (P ? ', before ' + nf(P.nv) : ''), wf({ k: 'new', op: 'is', v: 'new' })) +
				pt('landing', 'Returning visitors', fmtK(A.rv), P && delta(A.rv, P.rv), nf(A.rv) + (P ? ', before ' + nf(P.rv) : '') + '. ' + RETTIP, wf({ k: 'new', op: 'is', v: 'ret' })) +
				pt('engagement', 'Avg. active time', A.en == null ? '–' : sdur(A.en), A.en == null ? NM : (P && P.en != null ? delta(A.en, P.en) + ' ' : '') + '<em class="cbv-dl">in ' + nf(A.mn) + ' of ' + nf(A.se) + ' sessions</em>', 'Time the page was in front and in use. Measured in ' + nf(A.mn) + ' of ' + nf(A.se) + ' sessions.') +
				pt('landing', 'Engaged one-page visits', A.es == null ? '–' : fmtK(A.es), A.es == null ? NM : P && P.es != null ? delta(A.es, P.es) : '', 'One page, in use for 10 seconds or more. They are not “bounces”.', Object.assign({}, { f: JSON.stringify(conf.concat([{ k: 'pv', op: 'is', min: '1', max: '1' }, { k: 'ens', op: 'is', min: '10', max: '' }])) })) +
				pt('goals', 'Conversion rate', A.cr == null ? '–' : Math.round(A.cr * 10) / 10 + '%', P && delta(A.cr, P.cr, 'pt'), nf(A.cv) + ' of ' + nf(A.se) + ' sessions with a confirmed conversion: a gift or a form after its own confirmation. Goals Reached are counted apart.') +
				pt('landing', 'On a phone or tablet', A.mob == null ? '–' : Math.round(A.mob) + '%', P && delta(A.mob, P.mob, 'pt'), 'Share of sessions') + '</div>' + (cnote ? '<p class="mut cbv-cnote">' + (cmp.none ? '' : 'Compared with ') + esc(cnote) + '</p>' : '');
			if (cmp && cmp.none) K.period = K.period.replace('Compared with There', 'There');
			K.pages = tabsCard('Pages', [
				{ k: 'entry', n: 'Entry Pages', full: href('pages-entry'), html: topTable(count(vs, function (v) { return v._entry ? pkey(v, v._entry) : null; }), se, { h: 'Page', c: 'Sessions', limit: 10, fmt: pageFmt }) },
				{ k: 'top', n: 'Top Pages', full: href('pages-top'), html: topTable(count([].concat.apply([], vs.map(function (v) { return v.p.map(function (p) { return pkey(v, p); }); })), function (k) { return k; }), pv, { h: 'Page', c: 'Views', limit: 10, fmt: pageFmt }) },
				{ k: 'exit', n: 'Exit Pages', full: href('pages-exit'), html: topTable(count(vs, function (v) { return v._exit ? pkey(v, v._exit) : null; }), se, { h: 'Page', c: 'Sessions', limit: 10, fmt: pageFmt }) }]);
			K.sys = tabsCard('Browser & Device', [
				{ k: 'pf', n: 'Platforms', html: topTable(count(vs, function (v) { return platform(v.dv); }), se, { h: 'Platform', c: 'Sessions', limit: 5, gd: 'pf' }) },
				{ k: 'br', n: 'Browsers', html: topTable(count(vs, function (v) { return v.x && v.x.br ? v.x.br.replace(/ [\d.]+$/, '') : bname(v.b); }), se, { h: 'Browser', c: 'Sessions', limit: 5, gd: 'br' }) },
				{ k: 'os', n: 'OS', html: topTable(count(vs, function (v) { return v.x && v.x.osv ? v.x.osv : v.os; }), se, { h: 'Operating system', c: 'Sessions', limit: 5, gd: 'os' }) },
				{ k: 'dv', n: 'Devices', html: topTable(count(vs, function (v) { return sys2(v); }), se, { h: 'Device', c: 'Sessions', limit: 5, gd: 'dv' }) },
				{ k: 'sc', n: 'Screens', html: topTable(count(vs, function (v) { return v.sc; }), se, { h: 'Screen resolution', c: 'Sessions', limit: 5, gd: 'sc' }) }]);
			K.src = tabsCard('Traffic Sources', [
				{ k: 'src', n: 'Sources', full: href('tr-sources'), html: topTable(count(vs, function (v) { return CH[v._src.ch]; }), se, { h: 'Source', c: 'Sessions', gd: 'src' }) },
				{ k: 'utm', n: 'UTM', full: href('tr-utm'), html: topTable(count(vs, function (v) { var q = v._src.q; return q.utm_source || q.utm_campaign ? [q.utm_source || '(none)', q.utm_medium || '(none)', q.utm_campaign || '(none)'].join(' / ') : null; }), se, { h: 'Source / Medium / Campaign', c: 'Sessions', limit: 10, gd: 'utm3' }) },
				{ k: 'ref', n: 'Referrers', full: href('tr-referrers'), html: topTable(count(vs, function (v) { return v._src.ch !== 'direct' && v._src.d ? v._src.d : null; }), se, { h: 'Referrer', c: 'Sessions', limit: 10, gd: 'dom' }) },
				{ k: 'kw', n: 'Keywords', full: href('tr-keywords'), html: '<div data-gsc><div class="cbv-empty">Loading Google searches…</div></div>' }]);
			K.loc = tabsCard('Locations', [
				{ k: 'map', n: 'Map', full: href('map'), html: '<div class="cbv-mapbox" data-mapbox></div>' },
				{ k: 'cc', n: 'Countries', html: topTable(count(vs, function (v) { return v.cc || null; }), se, { h: 'Country', c: 'Sessions', limit: 10, gd: 'cc', fmt: function (k) { return '<span class="cbv-flag">' + flag(k) + '</span>' + esc(cname(k)); } }) },
				{ k: 'rg', n: 'States / Regions', html: topTable(count(vs, function (v) { return v.rg ? rname(v.rg) + ', ' + v.cc : null; }), se, { h: 'Region', c: 'Sessions', limit: 10, gd: 'rg' }) },
				{ k: 'ct', n: 'Cities', html: topTable(count(vs, function (v) { return v.ct ? v.ct + (v.rg ? ', ' + rname(v.rg) : '') + ', ' + v.cc : null; }), se, { h: 'City', c: 'Sessions', limit: 10, gd: 'ct' }) },
				{ k: 'isp', n: 'Networks', html: topTable(count(vs, function (v) { return v.x && v.x.isp ? v.x.isp : null; }), se, { h: 'Network (ISP)', c: 'Sessions', limit: 10, gd: 'isp', empty: 'No networks known for these visits.' }) }]);
			var plain = function (title, inner, right) { return '<section class="cbv-card"><header><h3>' + title + '</h3>' + (right || '') + '</header><div class="inner">' + inner + '</div><footer><span class="mut">' + esc(rangeLabel()) + '</span></footer></section>'; };
			var exits = count(clicks.filter(function (c) { return c.ty === 'outbound'; }), function (c) { return c.u; });
			var dls = count(clicks.filter(function (c) { return c.ty === 'download'; }), function (c) { return c.u; });
			var ufmt = function (k) { return esc(k.replace(/^https?:\/\/(www\.)?/, '').replace(/^mailto:/, '✉ ').replace(/^tel:/, '☎ ')); };
			K.ex = plain('Outbound Links', topTable(exits, exits.reduce(function (a, x) { return a + x[1]; }, 0), { h: 'Link', c: 'Clicks', limit: 8, fmt: ufmt, gd: 'ex', out: 1, empty: 'No clicks on links to other sites in this range.' }), '<a href="' + esc(href('exits')) + '">Activity ›</a>');
			K.dl = plain('Downloads', topTable(dls, dls.reduce(function (a, x) { return a + x[1]; }, 0), { h: 'File', c: 'Clicks', limit: 8, fmt: ufmt, gd: 'dl', out: 1, empty: 'No clicks on PDFs, images or other files in this range.' }), '<a href="' + esc(href('downloads')) + '">Activity ›</a>');
			var conv = GOALS.map(function (g) { return [g, vs.filter(function (v) { return v._conv.indexOf(g.id) >= 0; }).length]; });
			K.conv = plain('Goals Reached', '<table class="cbv-tbl"><thead><tr><th>Goal</th><th class="n">Sessions</th><th class="n">Rate</th></tr></thead><tbody>' + conv.map(function (c) { return '<tr><td>' + (c[1] ? glink('goal', c[0].id, esc(c[0].n)) : esc(c[0].n)) + '</td><td class="n">' + nf(c[1]) + '</td><td class="n">' + pct(c[1], se) + '</td></tr>'; }).join('') + '</tbody></table>', '<a href="' + esc(href('goals')) + '">Goals ›</a>');
			K.who = plain('Who came', '<div data-who>' + fullTable(['New or returning', 'Visitors', 'Sessions', '%'], [['New visitors', newOf(vs), vs.filter(function (v) { return v.nw; }).length], ['<span title="' + esc(RETTIP) + '">Returning visitors</span>', retOf(vs), vs.filter(function (v) { return !v.nw; }).length]].map(function (x) { return [x[0], nf(x[1]), nf(x[2]), pct(x[2], se)]; })) + '<p class="mut" style="margin:4px 0 8px;font-size:12px">Somebody new who came back in this range is in both rows.</p>' + '<div data-local class="mut">Working out how many are local…</div></div>');
			var landed = {}; vs.forEach(function (v) { if (!v._entry) return; var k = pkey(v, v._entry), o = landed[k] = landed[k] || [0, 0]; o[0]++; if (sureConv(v)) o[1]++; });
			var tops = Object.keys(landed).filter(function (k) { return landed[k][1]; }).sort(function (a, b) { return landed[b][1] - landed[a][1]; }).slice(0, 8);
			K.top = plain('Pages that bring conversions', tops.length ? '<div class="cbv-scroll"><table class="cbv-tbl"><thead><tr><th>Visits that started on</th><th class="n">Conversions</th><th class="n">Rate</th></tr></thead><tbody>' + tops.map(function (k) { return '<tr><td>' + pageFmt(k) + '</td><td class="n">' + nf(landed[k][1]) + '</td><td class="n">' + pct(landed[k][1], landed[k][0]) + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<div class="cbv-empty">No gifts, confirmed forms or goal pages in this range.</div>', '<a href="' + esc(href('landing')) + '">Landing pages ›</a>');
			var move = function (get) { var a = {}, b = {}; count(cvs, get).forEach(function (x) { a[x[0]] = x[1]; }); count(pvs || [], get).forEach(function (x) { b[x[0]] = x[1]; }); var L = Object.keys(Object.assign({}, a, b)).map(function (k) { return [k, a[k] || 0, b[k] || 0, (a[k] || 0) - (b[k] || 0)]; }).filter(function (x) { return x[3]; }); L.sort(function (x, y) { return y[3] - x[3]; }); return L.filter(function (x) { return x[3] > 0; }).slice(0, 5).concat(L.filter(function (x) { return x[3] < 0; }).slice(-5)); };
			var mtab = function (L, h, f) { return L.length ? '<div class="cbv-scroll"><table class="cbv-tbl"><thead><tr><th>' + h + '</th><th class="n">Now</th><th class="n">Before</th><th class="n">Change</th></tr></thead><tbody>' + L.map(function (x) { return '<tr><td>' + f(x[0]) + '</td><td class="n">' + nf(x[1]) + '</td><td class="n">' + nf(x[2]) + '</td><td class="n" data-v="' + x[3] + '"><em class="cbv-dl ' + (x[3] > 0 ? 'up' : 'down') + '">' + (x[3] > 0 ? '▲ +' : '▼ −') + nf(Math.abs(x[3])) + '</em></td></tr>'; }).join('') + '</tbody></table></div>' : '<div class="cbv-empty">' + (pvs ? 'No changes.' : 'Nothing to compare with.') + '</div>'; };
			K.move = tabsCard('Largest increases and decreases', [
				{ k: 'mp', n: 'Pages', html: mtab(move(function (v) { return v.p.map(function (p) { return pkey(v, p); }); }), 'Page (views)', pageFmt) },
				{ k: 'ms', n: 'Sources', html: mtab(move(function (v) { return v._src.ch === 'direct' ? CH.direct : v._src.name || CH[v._src.ch]; }), 'Source (sessions)', esc) }]).replace(/<footer>.*<\/footer>/, '<footer><span class="mut">' + esc(perLab) + (cmp && !cmp.none ? ' against ' + esc(wdLabel(cmp.d[0]) + ' – ' + wdLabel(cmp.d[1])) : '') + '</span></footer>');
			var botLine = bots && bots.total ? '<p class="mut cbv-foot">' + ic('bot') + ' ' + nf(bots.total) + ' bot hits in this range (counted by WordPress). <a href="' + esc(href('bots')) + '">Bots ›</a></p>' : '';
			after(function (main) {
				var cv = $('#cbv-chart', main); if (cv) drawChart(cv, cd);
				onExport(main, function () { csv('overview-' + st.site + '-' + cdays[0] + '-' + cdays[1], [[cd.hourly ? 'Hour' : 'Date', 'Page Views', 'Sessions', 'Visitors', 'New Visitors', 'Returning Visitors']].concat(cd.keys.map(function (k, i) { return [cd.hourly ? k + ':00' : k, cd.pv[i], cd.se[i], cd.vi[i], cd.nv[i], cd.rt[i]]; }))); });
				var mb = $('[data-mapbox]', main);
				if (mb && !mb.closest('[hidden]')) drawMap(mb, vs);
				if (X.askBox) X.askBox($('[data-ask]', main)); var ov = $('[data-ov]', main); if (ov) ov.addEventListener('click', ovDialog);
				var cps = $('[data-cp]', main); if (cps) cps.addEventListener('change', function () { if (this.value !== 'custom') setPref('cp', this.value === 'prev' ? null : this.value); setQ({ cp: this.value, cf: this.value === 'custom' && cmp ? cmp.d[0] : '', ct: this.value === 'custom' && cmp ? cmp.d[1] : '' }); });
				$$('[data-cf],[data-ct]', main).forEach(function (x) { x.addEventListener('change', function () { setQ({ cp: 'custom', cf: $('[data-cf]', main).value, ct: $('[data-ct]', main).value }); }); });
				var gb = $('[data-gsc]', main); // Keywords tab: the real Google searches (Search Console)
				if (gb) gscLoad().then(function (g) { if (gb.isConnected) gb.innerHTML = g.ok ? gscTable(g.q, 'Google search', null, 10) : topTable(count(vs, function (v) { return v._src.kw || null; }), se, { h: 'Keyword', c: 'Sessions', limit: 10, empty: esc(g.why || 'No search words in this range.') }); });
				var lo = $('[data-local]', main);
				if (lo) homeLoad().then(function (h) { if (!h) { lo.className = ''; lo.innerHTML = '<div class="cbv-empty"><a href="' + esc(href('settings')) + '">Set your local area</a> to see how many visits are local.</div>'; return Promise.reject(0); } return geoFill(vs); }).then(function () { if (!lo.isConnected) return; var n = [0, 0, 0]; vs.forEach(function (v) { var x = isLocal(v); n[x == null ? 2 : x ? 0 : 1]++; }); lo.className = ''; lo.innerHTML = splitTable([['Local' + (HOME.n ? ' (' + HOME.n + ')' : ''), n[0]], ['Out of area', n[1]], ['Place not known', n[2]]], se, 'Local or not (place of the network, approximate)'); }).catch(function (e) { if (e !== 0) lo.textContent = 'Places could not be looked up.'; });
				clearInterval(kpiTimer); // the tiles alone refresh every minute; the rest of the page stays still
				kpiTimer = setInterval(function () {
					var box = $('.cbv-kpis:not(.cbv-per)', main), site = st.site;
					if (st.view !== 'summary' || !box || !box.isConnected) { clearInterval(kpiTimer); return; }
					if (document.hidden) return;
					load({ site: site, from: today(), to: today() }).then(function (t2) { if (box.isConnected && st.site === site) box.outerHTML = kpiHtml(applyF(t2.visits), t2.visits); }).catch(function () {});
				}, 60000);
			});
			K.chart = '<section class="cbv-card cbv-chartcard"><div class="inner"><div class="cbv-chartbox"><canvas id="cbv-chart" role="img" aria-label="Page views, sessions and visitors per ' + (cd.hourly ? 'hour' : 'day') + '; Export CSV has the numbers"></canvas></div>' + totals + '</div><footer><span class="mut">' + esc(perLab) + '</span><span class="auto">' + ic('filt') + '<b>Auto</b> (' + (cd.hourly ? 'Hourly' : 'Daily') + ')</span><button class="cbv-flink" data-export="x">' + ic('csv') + 'CSV</button><button class="cbv-flink" data-copytbl>' + ic('copy') + 'Copy</button></footer></section>';
			var out = '', grid = '', flush = function () { if (grid) out += '<div class="cbv-grid2">' + grid + '</div>'; grid = ''; };
			LY.o.forEach(function (k) { if (!show(k) || !K[k]) return; if (k === 'today' || k === 'period' || k === 'chart') { flush(); out += K[k]; } else grid += K[k]; });
			flush();
			return head('Overview', esc(siteName()) + ' · ' + (st.sc === 'human' ? 'visits by people' : st.sc === 'all' ? 'all tracked visits, bots too' : 'automated traffic'), rangeSel() + filtersBtn() + '<button class="cbv-btn" data-ov>' + ic('tune') + 'Arrange</button>') +
				'<div class="cbv-body-in">' + (out || '<div class="cbv-empty">Every card is switched off. Press Arrange to bring them back.</div>') + botLine + '<div data-ask></div></div>';
		});
	};

	/* ---------- map ---------- */
	var geoCache = {};
	function drawMap(box, vs) {
		if (!box || box.dataset.done) return;
		box.dataset.done = 1;
		var counts = {};
		vs.forEach(function (v) { if (!v.cc) return; var k = v.cc + '|' + (v.rg || '') + '|' + (v.ct || ''); counts[k] = (counts[k] || 0) + 1; });
		var keys = Object.keys(counts);
		var need = keys.filter(function (k) { return !(k in geoCache); });
		var p = need.length ? api('geo', { method: 'POST', body: { places: need } }).then(function (j) { need.forEach(function (k) { geoCache[k] = j.pos[k] || null; }); }) : Promise.resolve();
		Promise.all([p, leaflet()]).then(function () {
			if (!box.isConnected || !window.L) return;
			var L = window.L;
			var map = L.map(box, { scrollWheelZoom: false, worldCopyJump: true }).setView([30, -40], 2);
			L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '&copy; OpenStreetMap contributors' }).addTo(map);
			var pts = [];
			keys.forEach(function (k) {
				var pos = geoCache[k];
				if (!pos) return;
				var n = counts[k], s = k.split('|');
				L.circleMarker(pos, { radius: Math.min(26, 5 + Math.sqrt(n) * 3), color: '#2e6fd0', weight: 1.5, fillColor: '#2e6fd0', fillOpacity: .35 }).addTo(map)
					.bindPopup('<b>' + esc([s[2], rname(s[1]), cname(s[0])].filter(Boolean).join(', ')) + '</b><br>' + n + ' session' + (n > 1 ? 's' : ''));
				pts.push(pos);
			});
			if (pts.length === 1) map.setView(pts[0], 9);
			else if (pts.length) map.fitBounds(pts, { padding: [24, 24], maxZoom: 9 });
			setTimeout(function () { map.invalidateSize(); }, 200);
		}).catch(function () { box.innerHTML = '<div class="cbv-empty">The map could not load.</div>'; });
	}

	/* ---------- Pages group ---------- */
	function rangeView(title, help, build) {
		return function () {
			return loadRange().then(function (all) {
				var vs = applyF(all.visits);
				CURV = vs;
				vs.forEach(function (v) { VIS[v.id] = v; });
				var r = build(vs, all);
				after(function (main) { onExport(main, function () { csv(st.view + '-' + st.site + '-' + rangeDays().join('-'), r.csv); }); if (r.after) r.after(main); });
				return head(title, esc(rangeLabel()) + ' · ' + nf(vs.length) + ' sessions', rangeSel() + filtersBtn() + exportBtn(), help) +
					'<div class="cbv-body-in"><div class="cbv-panel pad">' + r.html + '</div></div>';
			});
		};
	}
	/* a column is a number column when every value in it is one (with its unit); everything else is text: left, and it wraps */
	var NWORD = { from: 1, same: 1, not: 1, measured: 1, yet: 1, active: 1, verified: 1, of: 1, sec: 1, secs: 1, min: 1, mins: 1, hour: 1, hours: 1, day: 1, days: 1, never: 1, unknown: 1, USD: 1, pts: 1 };
	function numCol(rows, i) {
		var seen = 0; for (var k = 0; k < rows.length && k < 80; k++) {
			var t = String(rows[k][i] == null ? '' : rows[k][i]).replace(/<[^>]*>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').trim(); if (!t) continue; if (t === '–') { seen = seen || 1; continue; }
			var w = t.split(/[\s,()·\/]+/); for (var j = 0; j < w.length; j++) { if (/^[▲▼+−\-–~$€£<>×]*[\d.:]*(%|K|M|ms|s|m|h|d|×|x)?$/.test(w[j])) { if (/\d/.test(w[j])) seen = 2; } else if (!NWORD[w[j]]) return false; }
		}
		return seen > 0;
	}
	function fullTable(heads, rows, opt) {
		opt = opt || {};
		if (!rows.length) return '<div class="cbv-empty">' + (opt.empty || 'Nothing in this range.') + '</div>';
		var N = heads.map(function (h, i) { return i && opt.num !== false && numCol(rows, i) ? ' class="n"' : ''; });
		return '<div class="cbv-scroll"><table class="cbv-tbl' + (opt.resp ? ' resp' : '') + '"><thead><tr>' + heads.map(function (h, i) { return '<th' + N[i] + '>' + esc(h) + '</th>'; }).join('') + '</tr></thead><tbody>' +
			rows.map(function (r) { return '<tr>' + r.map(function (c, i) { return '<td' + (N[i] || '') + ' data-l="' + esc(heads[i]) + '">' + c + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
	}
	VIEWS['pages-top'] = rangeView('Top Pages', 'Every page view in the range. Click a page to see its numbers and everyone who went on it. <b>Avg. time</b> = time until the next page in the same session (the last page of a session has no time).', function (vs) {
		var m = {};
		vs.forEach(function (v) { v.p.forEach(function (p, i) { var k = pkey(v, p); var o = m[k] = m[k] || { n: 0, t: 0, tn: 0, vis: {} }; o.n++; o.vis[v._vkey] = 1; if (v.p[i + 1]) { o.t += v.p[i + 1][0] - p[0]; o.tn++; } }); });
		var rows = Object.keys(m).map(function (k) { return [k, m[k]]; }).sort(function (a, b) { return b[1].n - a[1].n; });
		var tot = pvOf(vs);
		return { html: fullTable(['Page', 'Views', '%', 'Visitors', 'Avg. time'], rows.map(function (r) { return [pageFmt(r[0]), nf(r[1].n), pct(r[1].n, tot), nf(Object.keys(r[1].vis).length), r[1].tn ? sdur(r[1].t / r[1].tn) : '–']; })),
			csv: [['Title', 'URL', 'Views', 'Visitors', 'Avg seconds']].concat(rows.map(function (r) { var s = [r[0], PT[r[0]] || '']; return [s[1], s[0], r[1].n, Object.keys(r[1].vis).length, r[1].tn ? Math.round(r[1].t / r[1].tn / 1000) : '']; })) };
	});
	function entryExit(which) {
		return function (vs) {
			var m = {};
			vs.forEach(function (v) { var p = which === 'entry' ? v._entry : v._exit; if (!p) return; var k = pkey(v, p); var o = m[k] = m[k] || { n: 0, b: 0 }; o.n++; if (v.n === 1) o.b++; });
			var rows = Object.keys(m).map(function (k) { return [k, m[k]]; }).sort(function (a, b) { return b[1].n - a[1].n; });
			return { html: fullTable(['Page', 'Sessions', '%', which === 'entry' ? 'One-page visits' : 'Single-page'], rows.map(function (r) { return [pageFmt(r[0]), nf(r[1].n), pct(r[1].n, vs.length), pct(r[1].b, r[1].n)]; })),
				csv: [['Title', 'URL', 'Sessions', which === 'entry' ? 'One-page visits' : 'Single page sessions']].concat(rows.map(function (r) { var s = [r[0], PT[r[0]] || '']; return [s[1], s[0], r[1].n, r[1].b]; })) };
		};
	}
	VIEWS['pages-entry'] = rangeView('Entry Pages', 'How many sessions started on each page. For how those sessions went (time, sources, conversions), see Landing Page Performance.', entryExit('entry'));
	VIEWS['pages-exit'] = rangeView('Exit Pages', 'The last page of each session. Leaving is not failure: see Successful Exits.', entryExit('exit'));
	VIEWS['pages-titles'] = rangeView('Page Titles', '', function (vs) {
		var rows = count([].concat.apply([], vs.map(function (v) { return v.p.map(function (p) { return p[3] || '(no title)'; }); })), function (k) { return k; });
		return { html: '<div class="cbv-narrow">' + topTable(rows, pvOf(vs), { h: 'Title', c: 'Views', gd: 'title' }) + '</div>', csv: [['Title', 'Views']].concat(rows) };
	});
	VIEWS.landing = rangeView('Landing Page Performance', 'For each page people arrived on: how many sessions, how many saw only that page, how long they stayed (one-page visits count when their time was measured), the active time, and how many converted (see Goals).', function (vs) {
		var m = {};
		vs.forEach(function (v) {
			if (!v._entry) return;
			var k = pkey(v, v._entry); var o = m[k] = m[k] || { n: 0, b: 0, len: 0, ln: 0, en: 0, em: 0, eb: 0, pv: 0, src: {}, conv: 0 };
			o.n++; if (v.n === 1) o.b++; var ln = lenOf(v); if (ln != null) { o.len += ln; o.ln++; } if (v._en != null) { o.en += v._en; o.em++; if (v.n === 1 && v._en >= 10000) o.eb++; } o.pv += v.n; o.src[CH[v._src.ch]] = (o.src[CH[v._src.ch]] || 0) + 1; if (v._conv.length) o.conv++;
		});
		var rows = Object.keys(m).map(function (k) { var o = m[k]; var top = Object.keys(o.src).sort(function (a, b) { return o.src[b] - o.src[a]; }).slice(0, 2); return [k, o, top]; }).sort(function (a, b) { return b[1].n - a[1].n; });
		return { html: fullTable(['Landing page', 'Sessions', 'One page only', 'Avg. visit', 'Avg. active', 'Pages / session', 'Top sources', 'Conversions', 'Conv. rate'], rows.map(function (r) { var o = r[1]; return [pageFmt(r[0]), nf(o.n), pct(o.b, o.n) + (o.eb ? ' <span class="mut">(' + nf(o.eb) + ' engaged)</span>' : ''), o.ln ? sdur(o.len / o.ln) : '–', o.em ? sdur(o.en / o.em) : '–', (o.pv / o.n).toFixed(1), esc(r[2].join(', ')), nf(o.conv), pct(o.conv, o.n)]; })),
			csv: [['Title', 'URL', 'Sessions', 'One-page visits', 'Avg seconds', 'Pages per session', 'Top sources', 'Conversions', 'Engaged one-page visits', 'Avg active seconds']].concat(rows.map(function (r) { var s = [r[0], PT[r[0]] || ''], o = r[1]; return [s[1], s[0], o.n, o.b, o.ln ? Math.round(o.len / o.ln / 1000) : '', (o.pv / o.n).toFixed(2), r[2].join('; '), o.conv, o.em ? o.eb : 'not measured', o.em ? Math.round(o.en / o.em / 1000) : 'not measured']; })) };
	});

	function pgBar() {
		var pages = Math.max(1, Math.ceil((PGTOTAL || 0) / st.pp)), pg = Math.min(st.pg, pages);
		return '<div class="cbv-actbar"><span class="pg"><button data-pg="' + (pg - 1) + '"' + (pg <= 1 ? ' disabled' : '') + ' aria-label="Newer">‹</button><i><span class="w">Page </span><b>' + pg + '</b> <span class="w">of</span><span class="s">/</span> <b>' + pages + '</b></i><button data-pg="' + (pg + 1) + '"' + (pg >= pages ? ' disabled' : '') + ' aria-label="Older">›</button></span><span class="sp"></span>' + ppSel() + '</div>';
	}
	function dTile(lab, val, sub, tip) { return '<div class="cbv-kpi"' + (tip ? ' title="' + esc(tip) + '"' : '') + '><small>' + lab + '</small><b>' + val + '</b>' + (sub ? '<em class="cbv-dl">' + sub + '</em>' : '') + '</div>'; }
	function dCard(title, html) { return '<section class="cbv-card"><header><h3>' + esc(title) + '</h3></header><div class="inner">' + html + '</div></section>'; }
	function dFrom(title, hits, more) { // rows here narrow the screen (a filter), they do not leave it
		var se = hits.length;
		return tabsCard(title, [
			{ k: 'src', n: 'Sources', html: topTable(count(hits, function (v) { return CH[v._src.ch]; }), se, { h: 'Source', c: 'Sessions', limit: 10, rf: RF.src }) },
			{ k: 'ref', n: 'Referring sites', html: topTable(count(hits, function (v) { return v._src.d || null; }), se, { h: 'Domain', c: 'Sessions', limit: 10, rf: RF.ref, empty: 'No referring sites in this range.' }) }].concat(more || []));
	}
	function dWho(hits) {
		var se = hits.length;
		return tabsCard('Who', [
			{ k: 'cc', n: 'Countries', html: topTable(count(hits, function (v) { return v.cc || null; }), se, { h: 'Country', c: 'Sessions', limit: 10, rf: RF.cc, fmt: function (k) { return '<span class="cbv-flag">' + flag(k) + '</span>' + esc(cname(k)); } }) },
			{ k: 'ct', n: 'Cities', html: topTable(count(hits, function (v) { return v.ct ? v.ct + (v.rg ? ', ' + rname(v.rg) : '') + ', ' + v.cc : null; }), se, { h: 'City', c: 'Sessions', limit: 10, rf: RF.first }) },
			{ k: 'dv', n: 'Devices', html: topTable(count(hits, function (v) { return platform(v.dv); }), se, { h: 'Device', c: 'Sessions', limit: 5 }) },
			{ k: 'nw', n: 'New / Returning', html: topTable(count(hits, function (v) { return v.nw ? 'First visit' : 'Later visit of a returning visitor'; }), se, { h: 'Visit', c: 'Sessions' }) }]);
	}
	function dDays(title, days, total, c) { return dCard(title, topTable(Object.keys(days).sort().reverse().map(function (d) { return [d, days[d]]; }), total, { h: 'Day', c: c, limit: 31, fmt: function (d) { return esc(wdLabel(d)); } })); }
	function dList(title, hits, extra) {
		PGTOTAL = hits.length;
		return '<div class="cbv-panel cbv-pgwho"><h3 class="cbv-h">' + title + ' <span class="mut">· ' + nf(hits.length) + ' session' + (hits.length === 1 ? '' : 's') + ' · newest first · click one for all of that visitor’s visits</span></h3>' +
			'<div class="cbv-vlist">' + pageSlice(hits).map(function (v) { return vcard(v, extra ? extra(v) : ''); }).join('') + '</div></div>';
	}
	var DCSV = ['Site', 'Label', 'Pages in session', 'Exit Time', 'Session Length (s)', 'Browser / OS', 'Device', 'Total Sessions', 'Location', 'ISP', 'IP', 'Referrer', 'Source', 'Entry Page', 'Exit Page', 'New'];
	function dCsv(v) { return [v.s, v._lbl, v.n, fdt(v.t1), v.n > 1 ? Math.round(v._len / 1000) : '', sys1(v), sys2(v), v.tv, v._place, v.x ? v.x.isp : '', v.x ? v.x.ip : '', v._ref, CH[v._src.ch], v._entry ? purl(v, v._entry) : '', v._exit ? purl(v, v._exit) : '', v.nw ? 'yes' : '']; }
	function dHead(title, sub, tools) { return head(title, sub, tools).replace('<h1>', '<h1 class="cbv-pgt">'); }
	function dOut(u, short) { return link(u, short.length > 90 ? short.slice(0, 88) + '…' : short); }
	function sesN(n) { return nf(n) + ' session' + (n === 1 ? '' : 's'); }

	VIEWS.page = function () {
		var pu = st.q.pu || '';
		return loadRange().then(function (all) {
			LABELS = all.labels || {};
			var vs = applyF(all.visits), hits = [], m = { n: 0, t: 0, tn: 0, ent: 0, ex: 0 }, before = {}, next = {}, days = {};
			vs.forEach(function (v) {
				var mine = null;
				v.p.forEach(function (p, i) {
					if (pkey(v, p) !== pu) return;
					mine = mine || { n: 0, t: 0, tn: 0, at: p[0] };
					mine.n++; m.n++;
					var nx = v.p[i + 1], pv = v.p[i - 1], nk = nx ? pkey(v, nx) : '-', pk = pv ? pkey(v, pv) : '-';
					if (nx) { mine.t += nx[0] - p[0]; mine.tn++; m.t += nx[0] - p[0]; m.tn++; }
					if (nk !== pu) next[nk] = (next[nk] || 0) + 1; // the same page again (a reload) is not "next"
					if (pk !== pu) before[pk] = (before[pk] || 0) + 1;
					var d = ymd(p[0]); days[d] = (days[d] || 0) + 1;
				});
				if (!mine) return;
				v._pg = mine; hits.push(v); VIS[v.id] = v;
				if (v._entry && pkey(v, v._entry) === pu) m.ent++;
				if (v._exit && pkey(v, v._exit) === pu) m.ex++;
			});
			CURV = hits;
			var short = pu.replace(/^https:\/\/(www\.)?/, ''), title = PT[pu] || short || 'Page';
			var back = '<a href="' + esc(href('pages-top', { pu: '', pg: 1 })) + '">‹ Top Pages</a>';
			var sk = '', path = '';
			try { var U = new URL(pu); path = U.pathname; C.sites.forEach(function (x) { if (x.host === U.host) sk = x.k; }); } catch (e) {}
			var heat = sk ? '<a class="cbv-btn" href="' + esc(href('heatmaps', { site: sk, hp: path, pg: 1, f: '' })) + '">' + ic('heat') + 'Heatmap</a>' : '';
			var hd = function (sub, tools) { return dHead(title, back + ' · ' + dOut(pu, short) + ' · ' + sub, tools); };
			if (!pu || !hits.length) return hd(esc(rangeLabel()), rangeSel() + filtersBtn()) + '<div class="cbv-body-in"><div class="cbv-empty">' + (pu ? 'Nobody went on this page in this range' + (st.f.length ? ' with these filters' : '') + '. Try a longer range.' : 'Pick a page from Top Pages.') + '</div></div>';
			var tiles = '<div class="cbv-kpis">' + dTile('Views', fmtK(m.n), '', nf(m.n) + ' views of this page') + dTile('Visitors', fmtK(visitorsOf(hits)), nf(newOf(hits)) + ' new') + dTile('Sessions', fmtK(hits.length)) +
				dTile('Started here', fmtK(m.ent), pct(m.ent, hits.length), 'Sessions whose first page was this one') + dTile('Left from here', fmtK(m.ex), pct(m.ex, hits.length), 'Sessions whose last page was this one') +
				dTile('Avg. time on it', m.tn ? sdur(m.t / m.tn) : '–', '', 'Time until the next page in the same session (the last page of a session has no time)') + '</div>';
			var rowsOf = function (o) { return Object.keys(o).map(function (k) { return [k, o[k]]; }).sort(function (a, b) { return b[1] - a[1]; }); };
			var pf = function (none) { return function (k) { return k === '-' ? '<span class="mut">' + none + '</span>' : pageFmt(k); }; };
			var fromCard = dFrom('How they got to it', hits, [{ k: 'bef', n: 'Page before', html: topTable(rowsOf(before), m.n, { h: 'Page before this one', c: 'Views', limit: 10, fmt: pf('(none – the visit started here)') }) }]);
			var nextCard = dCard('Where they went next', topTable(rowsOf(next), m.n, { h: 'Next page', c: 'Views', limit: 10, fmt: pf('(none – the visit ended here)') }));
			var extra = function (v) { var g = v._pg; return '<dt>This page:</dt><dd><b>' + esc(fds(g.at)) + '</b>' + (g.n > 1 ? ' · ' + g.n + ' views' : '') + (g.tn ? ' · ' + esc(sdur(g.t / g.tn)) + ' on it' : '') + '</dd>'; };
			after(function (main) {
				onExport(main, function () {
					csv('page-' + st.site + '-' + rangeDays().join('-'), [['Page', pu], [], ['Saw this page at', 'Views of this page', 'Avg seconds on this page'].concat(DCSV)].concat(hits.map(function (v) { var g = v._pg; return [fdt(g.at), g.n, g.tn ? Math.round(g.t / g.tn / 1000) : ''].concat(dCsv(v)); })));
				});
			});
			return hd(esc(rangeLabel()) + ' · ' + sesN(hits.length), rangeSel() + filtersBtn() + heat + exportBtn()) +
				'<div class="cbv-body-in">' + tiles + '<div class="cbv-grid2 cbv-pgcards">' + fromCard + nextCard + dWho(hits) + dDays('Views by day', days, m.n, 'Views') + '</div>' +
				dList('Everyone who went on this page', hits, extra) + '</div>' + pgBar();
		});
	};

	/* one row of a report (a source, a referring site, a country, a campaign, a browser…): everyone in it */
	VIEWS.group = function () {
		var gd = st.q.gd || '', gv = st.q.gv || '', D = DIM[gd];
		return loadRange().then(function (all) {
			LABELS = all.labels || {};
			var vs = applyF(all.visits);
			var hits = D ? vs.filter(function (v) { var x = D.get(v); return Array.isArray(x) ? x.indexOf(gv) >= 0 : x === gv; }) : [];
			hits.forEach(function (v) { VIS[v.id] = v; });
			CURV = hits;
			var title = D ? (D.fmt ? D.fmt(gv) : gv) : 'Visitors', se = hits.length;
			var sub = '<a href="#" data-back>‹ Back</a> · ' + (D ? esc(D.n) : '') + (safeUrl(gv) ? ' · ' + dOut(gv, 'open the link') : '') + ' · ' + esc(rangeLabel());
			if (!se) return dHead(title, sub, rangeSel() + filtersBtn()) + '<div class="cbv-body-in"><div class="cbv-empty">' + (D ? 'Nobody here in this range' + (st.f.length ? ' with these filters' : '') + '. Try a longer range.' : 'Pick a row from one of the reports.') + '</div></div>';
			var pv = pvOf(hits), multi = hits.filter(function (v) { return v.n > 1; }), avg = multi.length ? multi.reduce(function (a, v) { return a + v._len; }, 0) / multi.length : 0, days = {};
			hits.forEach(function (v) { var d = ymd(v.t0); days[d] = (days[d] || 0) + 1; });
			var tiles = '<div class="cbv-kpis">' + dTile('Sessions', fmtK(se)) + dTile('Visitors', fmtK(visitorsOf(hits)), nf(newOf(hits)) + ' new') + dTile('Page views', fmtK(pv), '', nf(pv) + ' page views') +
				dTile('Pages / session', (pv / se).toFixed(1)) + dTile('One-page visits', Math.round(hits.filter(function (v) { return v.n <= 1; }).length / se * 100) + '%', '', 'Sessions that saw one page only') +
				dTile('Avg. visit', avg ? sdur(avg) : '–', '', 'Average length of sessions with more than one page') + '</div>';
			var pagesCard = tabsCard('Pages they saw', [
				{ k: 'top', n: 'All pages', html: topTable(count([].concat.apply([], hits.map(function (v) { return v.p.map(function (p) { return pkey(v, p); }); })), function (k) { return k; }), pv, { h: 'Page', c: 'Views', limit: 10, fmt: pageFmt }) },
				{ k: 'entry', n: 'Entry pages', html: topTable(count(hits, function (v) { return v._entry ? pkey(v, v._entry) : null; }), se, { h: 'Page', c: 'Sessions', limit: 10, fmt: pageFmt }) },
				{ k: 'exit', n: 'Exit pages', html: topTable(count(hits, function (v) { return v._exit ? pkey(v, v._exit) : null; }), se, { h: 'Page', c: 'Sessions', limit: 10, fmt: pageFmt }) }]);
			// a row that is itself a source: "how they came" would be one line, so show what they used instead
			var sysCard = tabsCard('What they used', [
				{ k: 'br', n: 'Browsers', html: topTable(count(hits, DIM.br.get), se, { h: 'Browser', c: 'Sessions', limit: 10 }) },
				{ k: 'os', n: 'OS', html: topTable(count(hits, DIM.os.get), se, { h: 'Operating system', c: 'Sessions', limit: 10 }) },
				{ k: 'sc', n: 'Screens', html: topTable(count(hits, DIM.sc.get), se, { h: 'Screen resolution', c: 'Sessions', limit: 10 }) },
				{ k: 'isp', n: 'Networks', html: topTable(count(hits, DIM.isp.get), se, { h: 'Network (ISP)', c: 'Sessions', limit: 10, empty: 'No networks known for these visits.' }) }]);
			after(function (main) { onExport(main, function () { csv('visitors-' + st.site + '-' + rangeDays().join('-'), [[D.n, gv], [], DCSV].concat(hits.map(dCsv))); }); });
			return dHead(title, sub + ' · ' + sesN(se), rangeSel() + filtersBtn() + exportBtn()) +
				'<div class="cbv-body-in">' + tiles + '<div class="cbv-grid2 cbv-pgcards">' + pagesCard + (/^(src|via|dom|ref)$/.test(gd) ? sysCard : dFrom('How they came', hits)) + dWho(hits) + dDays('Sessions by day', days, se, 'Sessions') + '</div>' +
				dList('Everyone in it', hits) + '</div>' + pgBar();
		});
	};

	/* ---------- Traffic Sources ---------- */
	function srcView(title, help, keyFn, h, empty, gd, gk) {
		return rangeView(title, help, function (vs) {
			var rows = count(vs, keyFn);
			return { html: '<div class="cbv-narrow">' + topTable(rows, vs.length, { h: h, c: 'Sessions', empty: empty, gd: gd, gk: gk }) + '</div>', csv: [[h, 'Sessions']].concat(rows) };
		});
	}
	VIEWS['tr-sources'] = rangeView('Traffic Sources', '<b>Direct / Unknown</b> = no source was passed along: typed in, a bookmark, an app, or a site that hides it. <b>Organic Search</b> = Google, Bing… <b>AI Referrals</b> = ChatGPT, Perplexity, Claude, Gemini, Copilot. <b>Organic Social</b> = Facebook, Instagram… (incl. Facebook links with fbclid but no ad tags). <b>Paid</b> = Google Ads (gclid / gad_source), Microsoft Ads, utm_medium cpc/paid. A Facebook click id (fbclid) alone is not proof of an ad, so it counts as social. <b>Email</b> = utm_medium=email or a webmail referrer (Chabad Mail links pass no marker, so they count as Direct / Unknown).', function (vs) {
		var rows = count(vs, function (v) { return CH[v._src.ch]; });
		var by = {};
		vs.forEach(function (v) { var k = CH[v._src.ch]; by[k] = by[k] || {}; var n = v._src.name || '(none)'; by[k][n] = (by[k][n] || 0) + 1; });
		var html = '<div class="cbv-cols"><section>' + topTable(rows, vs.length, { h: 'Source', c: 'Sessions', gd: 'src' }) + '</section>' + rows.map(function (r) {
			var sub = Object.keys(by[r[0]]).map(function (k) { return [k, by[r[0]][k]]; }).sort(function (a, b) { return b[1] - a[1]; });
			return r[0] === CH.direct ? '' : '<section><h3 class="cbv-h">' + esc(r[0]) + '</h3>' + topTable(sub, r[1], { h: 'Name', c: 'Sessions', limit: 15, gd: 'via', gk: function (k) { return r[0] + ' · ' + k; } }) + '</section>';
		}).join('') + '</div>';
		return { html: html, csv: [['Source', 'Name', 'Sessions']].concat([].concat.apply([], rows.map(function (r) { return Object.keys(by[r[0]]).map(function (k) { return [r[0], k, by[r[0]][k]]; }); }))) };
	});
	VIEWS['tr-referrers'] = rangeView('Referrers', 'Websites that sent visitors (first referrer of each session).', function (vs) {
		var rows = count(vs, function (v) { return v._ref || null; });
		var doms = count(vs, function (v) { return v._src.d || null; });
		return { html: '<div class="cbv-cols"><section><h3 class="cbv-h">By site</h3>' + topTable(doms, vs.length, { h: 'Domain', c: 'Sessions', gd: 'dom' }) + '</section><section><h3 class="cbv-h">Full referring URLs</h3>' + topTable(rows, vs.length, { h: 'Referring URL', c: 'Sessions', gd: 'ref', out: 1, fmt: function (k) { return esc(k.replace(/^https?:\/\/(www\.)?/, '')); } }) + '</section></div>',
			csv: [['Referring URL', 'Sessions']].concat(rows) };
	});
	VIEWS['tr-search'] = srcView('Search Engines', '', function (v) { return v._src.ch === 'search' ? v._src.name : null; }, 'Search engine', 'No search-engine visits in this range.', 'via', function (k) { return CH.search + ' · ' + k; });
	VIEWS['tr-social'] = srcView('Social', '', function (v) { return v._src.ch === 'social' ? v._src.name : null; }, 'Network', 'No social visits in this range.', 'via', function (k) { return CH.social + ' · ' + k; });
	VIEWS['tr-ai'] = srcView('AI Referrals', 'Visits that came from a link in an AI assistant (ChatGPT, Perplexity, Claude, Gemini, Copilot…). What was asked is not passed along, so it is not shown. Traffic Sources → AI &amp; Search Compared sets them beside Google.', function (v) { return v._src.ch === 'ai' ? v._src.name : null; }, 'Assistant', 'No visits from AI assistants in this range.', 'via', function (k) { return CH.ai + ' · ' + k; });
	VIEWS['tr-keywords'] = srcView('Keywords', 'Google and most engines no longer pass search words. What shows here comes from Bing/DuckDuckGo/Yahoo referrers that still pass them, or utm_term on ad links.', function (v) { return v._src.kw || null; }, 'Keyword', 'No search words in this range — that is normal (Google hides them).', 'kw');
	VIEWS['tr-utm'] = rangeView('UTM Campaigns', 'Links tagged with utm_source / utm_medium / utm_campaign, and Google Ads campaigns (gad_campaignid).', function (vs) {
		var camp = count(vs, function (v) { var q = v._src.q; return q.utm_campaign || (q.gad_campaignid ? 'Google Ads #' + q.gad_campaignid : null); });
		var srcm = count(vs, function (v) { var q = v._src.q; return q.utm_source || q.utm_medium ? (q.utm_source || '(none)') + ' / ' + (q.utm_medium || '(none)') : null; });
		var cont = count(vs, function (v) { return v._src.q.utm_content || null; });
		return { html: '<div class="cbv-cols"><section><h3 class="cbv-h">Campaigns</h3>' + topTable(camp, vs.length, { h: 'Campaign', c: 'Sessions', gd: 'camp' }) + '</section><section><h3 class="cbv-h">Source / Medium</h3>' + topTable(srcm, vs.length, { h: 'Source / Medium', c: 'Sessions', gd: 'sm' }) + '</section><section><h3 class="cbv-h">Content</h3>' + topTable(cont, vs.length, { h: 'utm_content', c: 'Sessions', gd: 'cont' }) + '</section></div>',
			csv: [['Campaign', 'Sessions']].concat(camp) };
	});
	VIEWS.paid = rangeView('Paid Traffic', 'Sessions from ads: Google Ads (gclid / gad_source / gbraid / wbraid), Microsoft Ads (msclkid), and links whose utm_medium says cpc, ppc or paid.', function (vs) {
		var paid = vs.filter(function (v) { return v._src.ch === 'paid'; });
		var conv = paid.filter(function (v) { return v._conv.length; }).length;
		var camp = function (v) { var q = v._src.q; return q.utm_campaign || (q.gad_campaignid ? 'Google Ads #' + q.gad_campaignid : v._src.name); };
		var sec = function (t, rows) { return '<section><h3 class="cbv-h">' + t + '</h3>' + rows + '</section>'; };
		var byC = {};
		paid.forEach(function (v) { var k = camp(v); var o = byC[k] = byC[k] || { n: 0, c: 0, b: 0 }; o.n++; if (v._conv.length) o.c++; if (v.n === 1) o.b++; });
		var crow = Object.keys(byC).map(function (k) { return [k, byC[k]]; }).sort(function (a, b) { return b[1].n - a[1].n; });
		return { html: '<div class="cbv-tiles">' + [['Paid sessions', nf(paid.length)], ['Share of all', pct(paid.length, vs.length)], ['Conversions', nf(conv)], ['Conv. rate', pct(conv, paid.length)]].map(function (x) { return '<div class="cbv-tile"><small>' + x[0] + '</small><b>' + x[1] + '</b></div>'; }).join('') + '</div><div class="cbv-cols" style="margin-top:12px">' +
			sec('By campaign', fullTable(['Campaign', 'Sessions', 'One-page visits', 'Conversions'], crow.map(function (r) { return [glink('pcamp', r[0], esc(r[0])), nf(r[1].n), pct(r[1].b, r[1].n), nf(r[1].c)]; }), { empty: 'No ad clicks in this range.' })) +
			sec('By network', topTable(count(paid, function (v) { return v._src.name; }), paid.length, { h: 'Network', c: 'Sessions', gd: 'via', gk: function (k) { return CH.paid + ' · ' + k; } })) +
			sec('By keyword (utm_term)', topTable(count(paid, function (v) { return v._src.q.utm_term || null; }), paid.length, { h: 'Keyword', c: 'Sessions', gd: 'term', empty: 'Google Ads does not pass the keyword unless the ad link has utm_term={keyword}.' })) +
			sec('By landing page', topTable(count(paid, function (v) { return v._entry ? pkey(v, v._entry) : null; }), paid.length, { h: 'Page', c: 'Sessions', fmt: pageFmt })) +
			sec('By device', topTable(count(paid, function (v) { return platform(v.dv); }), paid.length, { h: 'Device', c: 'Sessions' })) + '</div>',
			csv: [['Campaign', 'Sessions', 'One-page visits', 'Conversions']].concat(crow.map(function (r) { return [r[0], r[1].n, r[1].b, r[1].c]; })) };
	});

	/* ---------- Goals ---------- */
	VIEWS.goals = rangeView('Conversions', 'On top: confirmed conversions, a gift the server saw completed or a form after its own confirmation. Under it, Goals Reached: sessions that came to one of your goals, a page whose address contains a text, or an event (donation, form, download, outbound). Edit goals under Conversions → Goals & Actions. ' + (C.alone ? 'Donations count when your donation system reports them to the server (see the setup guide).' : 'Donations are recorded by the server when GiveWP completes a gift, or when another donation system reports one (see the setup guide).'), function (vs) {
		var rows = GOALS.map(function (g) { var hit = vs.filter(function (v) { return v._conv.indexOf(g.id) >= 0; }); return [g, hit]; });
		var html = fullTable(['Goal', 'Matches', 'Sessions', 'Rate'], rows.map(function (r) { return [r[1].length ? glink('goal', r[0].id, esc(r[0].n)) : esc(r[0].n), esc((r[0].t === 'event' ? 'event = ' : 'page contains ') + r[0].m), nf(r[1].length), pct(r[1].length, vs.length)]; }), { num: true });
		rows.forEach(function (r) {
			if (!r[1].length) return;
			var src = {}, lp = {}, day = {};
			r[1].forEach(function (v) { var s = CH[v._src.ch]; src[s] = (src[s] || 0) + 1; var k = v._entry ? pkey(v, v._entry) : ''; if (k) lp[k] = (lp[k] || 0) + 1; var d = ymd(v.t0); day[d] = (day[d] || 0) + 1; });
			var allBy = count(vs, function (v) { return CH[v._src.ch]; }), allM = {};
			allBy.forEach(function (x) { allM[x[0]] = x[1]; });
			html += '<h3 class="cbv-h">' + esc(r[0].n) + '</h3><div class="cbv-grid2" style="margin-top:0">' +
				'<div>' + fullTable(['Source', 'Sessions', 'Rate'], Object.keys(src).sort(function (a, b) { return src[b] - src[a]; }).map(function (k) { return [esc(k), nf(src[k]), pct(src[k], allM[k])]; })) + '</div>' +
				'<div>' + fullTable(['Landing page', 'Sessions'], Object.keys(lp).sort(function (a, b) { return lp[b] - lp[a]; }).slice(0, 10).map(function (k) { return [pageFmt(k), nf(lp[k])]; })) + '</div></div>' +
				fullTable(['Day', 'Sessions'], Object.keys(day).sort().map(function (k) { return [esc(wdLabel(k)), nf(day[k])]; }));
		});
		return { html: (X.convTop ? X.convTop(vs) : '') + html, after: X.convAfter, csv: [['Goal reached', 'Sessions that reached it', 'All sessions']].concat(rows.map(function (r) { return [r[0].n, r[1].length, vs.length]; })) };
	});

	/* ---------- Heatmaps ---------- */
	/* ---------- heatmaps, drawn here (the page itself in a frame, clicks or scroll depth painted over it) ---------- */
	function med(a) { if (!a.length) return 0; a = a.slice().sort(function (x, y) { return x - y; }); return a[Math.floor(a.length / 2)]; }
	function devOf(w) { return w < 700 ? 'mobile' : w < 1100 ? 'tablet' : 'desktop'; } // by the width of the window: phones, tablets, computers
	var DVN = { mobile: 'phones', tablet: 'tablets', desktop: 'computers' };
	function heatForce() { return Math.max(.3, Math.min(2.5, +pref('heat', 1) || 1)); }
	function segBtns(attr, cur, opts) { return '<span class="cbv-seg">' + opts.map(function (o) { return '<button data-' + attr + '="' + o[0] + '"' + (cur === o[0] ? ' class="on"' : '') + '>' + o[1] + '</button>'; }).join('') + '</span>'; }
	var HM = [['click', 'Clicks'], ['scroll', 'Scroll depth'], ['attention', 'Attention']], HDV = [['desktop', 'Desktop'], ['tablet', 'Tablet'], ['mobile', 'Mobile']];
	VIEWS.heatmaps = function () {
		if (st.site === 'all') {
			return Promise.resolve(head('Heatmaps', 'Pick a site') + '<div class="cbv-body-in"><div class="cbv-panel pad">' + C.sites.map(function (x) { return '<a class="cbv-btn open" style="margin:4px 6px 4px 0" href="' + esc(href('heatmaps', { site: x.k })) + '">' + esc(x.name) + ' →</a>'; }).join('') + '</div></div>');
		}
		var d = rangeDays(), mode = st.q.hm === 'scroll' ? 'scroll' : st.q.hm === 'attention' ? 'attention' : 'click', dev = /^(mobile|tablet)$/.test(st.q.hd) ? st.q.hd : 'desktop', want = st.q.hp || '';
		if (mode === 'attention') return X.attention ? X.attention(d, dev, want) : Promise.resolve(head('Heatmaps', '') + '<div class="cbv-body-in"><div class="cbv-empty">Attention is not measured yet.</div></div>');
		var keep = function (o) { return Object.assign({ hp: want, hm: mode, hd: dev }, o); };
		return api('heatmap?site=' + st.site + '&from=' + d[0] + '&to=' + d[1] + '&mode=' + mode + '&path=' + encodeURIComponent(want) + '&scope=' + st.sc).then(function (j) {
			var mine = function (p) { return devOf(p.viewportW || 0) === dev; };
			var pts = (j.points || []).filter(mine), bk = ((j.scroll && j.scroll.buckets) || []).filter(mine), src = mode === 'click' ? pts : bk;
			var W = Math.round(med(src.map(function (p) { return p.viewportW; }))) || (dev === 'mobile' ? 400 : dev === 'tablet' ? 820 : 1440);
			W = dev === 'mobile' ? Math.max(340, Math.min(480, W)) : dev === 'tablet' ? Math.max(700, Math.min(1080, W)) : Math.max(1100, Math.min(1700, W));
			var H = Math.max(600, Math.min(16000, Math.round(med(src.map(function (p) { return p.pageH; }))) || (dev === 'mobile' ? 5000 : 3500)));
			var clicks = pts.reduce(function (a, p) { return a + (p.count || 1); }, 0), sess = bk.reduce(function (a, b) { return a + (b.sessions || 0); }, 0);
			var url = 'https://' + j.host + j.path;
			after(function (main) {
				main.addEventListener('click', function (e) {
					var a = e.target.closest('[data-hp],[data-hm],[data-hd]'); if (!a) return;
					e.preventDefault();
					setQ(keep(a.dataset.hp != null ? { hp: a.dataset.hp } : a.dataset.hm ? { hm: a.dataset.hm } : { hd: a.dataset.hd }));
				});
				var fo = $('[data-force]', main); if (fo) fo.addEventListener('change', function () { setPref('heat', +fo.value); render(true); });
				if (X.heatMore) X.heatMore(main, j, pts, mode, dev, d);
				var box = $('.cbv-hstage', main); if (!box) return;
				var sc = Math.min(1, (box.clientWidth || W) / W), inner = $('.cbv-hpage', box), cv = $('canvas', box);
				box.style.height = Math.round(H * sc) + 'px';
				inner.style.cssText = 'width:' + W + 'px;height:' + H + 'px;transform:scale(' + sc + ')';
				var k = Math.min(sc, Math.sqrt(12e6 / (W * H))), cw = Math.max(1, Math.round(W * k)), ch = Math.max(1, Math.round(H * k));
				cv.width = cw; cv.height = ch;
				var c = cv.getContext('2d');
				c.fillStyle = 'rgba(16,28,56,.30)'; c.fillRect(0, 0, cw, ch);
				if (mode === 'click') {
					var R = Math.max(10, (dev === 'mobile' ? 26 : 34) * k);
					pts.forEach(function (p) {
						if (!p.pageW || !p.pageH) return;
						var x = p.pageX / p.pageW * cw, y = p.pageY / p.pageH * ch, a = Math.min(.95, (.38 + .16 * (p.count || 1)) * heatForce());
						var g = c.createRadialGradient(x, y, 0, x, y, R);
						g.addColorStop(0, 'rgba(255,40,0,' + a + ')'); g.addColorStop(.45, 'rgba(255,170,0,' + (a * .55) + ')'); g.addColorStop(1, 'rgba(255,230,0,0)');
						c.fillStyle = g; c.beginPath(); c.arc(x, y, R, 0, 6.2832); c.fill();
					});
				} else if (sess) {
					c.clearRect(0, 0, cw, ch);
					c.font = '700 ' + Math.max(6, Math.round(13 * k / sc)) + 'px sans-serif'; c.textBaseline = 'top';
					for (var i = 0; i < 10; i++) {
						var reach = bk.reduce(function (a, b) { return a + (b.depth >= i * 10 ? b.sessions : 0); }, 0) / sess; // sessions that scrolled at least this far
						c.fillStyle = 'hsla(' + Math.round(reach * 120) + ',85%,45%,' + Math.min(.8, .36 * heatForce()) + ')'; c.fillRect(0, ch * i / 10, cw, ch / 10 + 1);
						c.fillStyle = 'rgba(16,28,56,.88)'; c.fillRect(0, ch * i / 10, 150 * k / sc, 22 * k / sc);
						c.fillStyle = '#fff'; c.fillText(Math.round(reach * 100) + '% got this far', 6 * k / sc, ch * i / 10 + 4 * k / sc);
					}
				}
			});
			var seg = segBtns, force = '<label class="cbv-force" title="How strong the colors are">Strength <input type="range" min="0.3" max="2.5" step="0.1" value="' + heatForce() + '" data-force aria-label="Strength of the colors"></label>';
			var pages = (j.pages || []);
			return head('Heatmaps', esc(rangeLabel()), rangeSel() + seg('hm', mode, HM) + seg('hd', dev, HDV) + force,
				'Where people click, and how far down they scroll, on one page. The page is drawn as it is today, without its scripts, so pop-ups and things that load late may be missing. Positions are approximate when a page looked different on the visitor’s screen.') +
				'<div class="cbv-body-in">' + kept(d[0], 90, 'Clicks and scrolls are kept 90 days, so this shows them from # on.') + '<div class="cbv-heat"><div class="cbv-panel cbv-hlist">' +
				(pages.length ? '<table class="cbv-tbl"><thead><tr><th>Page</th><th class="n">' + (mode === 'click' ? 'Clicks' : 'Scrolls') + '</th><th class="n">Sessions</th></tr></thead><tbody>' + pages.map(function (p) {
					return '<tr class="' + (p.urlPath === j.path ? 'on' : '') + '"><td><a href="#" data-hp="' + esc(p.urlPath) + '">' + esc(p.urlPath) + '</a></td><td class="n">' + nf(p.count) + '</td><td class="n">' + nf(p.sessions) + '</td></tr>'; }).join('') + '</tbody></table>' : '<div class="cbv-empty">Nothing recorded in this range.</div>') + '</div>' +
				'<div><div class="cbv-panel pad cbv-hinfo"><b>' + esc(j.path || '–') + '</b> <span class="mut">· ' + (mode === 'click' ? nf(clicks) + ' clicks from ' + DVN[dev] : nf(sess) + ' sessions from ' + DVN[dev]) + '</span> ' + (j.path ? link(url, 'Open page ↗') : '') + '</div>' +
				(j.path ? '<div class="cbv-hstage' + (dev === 'mobile' ? ' m' : '') + '"' + (dev === 'mobile' ? ' style="max-width:' + W + 'px"' : '') + '><div class="cbv-hpage"><iframe src="' + esc(url) + '" sandbox="allow-same-origin" credentialless loading="eager" referrerpolicy="no-referrer" tabindex="-1" title="Page preview" scrolling="no"></iframe></div><canvas></canvas></div>' : '') +
				'<div data-hmore></div></div></div></div>';
		});
	};
	/* Visitor Activity and Session Replays leave out visits from some places (bots and data centres): C.skip, set on the server */
	function skipLoc(v) { return SKIP.cc.indexOf(v.cc) >= 0 || (!!v.ct && SKIP.city.indexOf(v.ct.toLowerCase()) >= 0); }
	VIEWS.replays = activityView('Session Replays', 'Sessions that have a recording. Press the round play button to watch it here. ' + (skipTxt ? 'Visits from ' + skipTxt + ' are left out. ' : '') + 'Next and Previous in the player go through this list.', function (vs0) {
		var vs = vs0.filter(function (v) { return v.rp > 0 && !skipLoc(v); }), list = pageSlice(vs);
		vs.sort(function (a, b) { return b.t0 - a.t0; });
		return { sub: nf(vs.length) + ' recorded sessions · newest first' + (st.day === 'last24' ? ' · last 24 hours' : ''),
			html: (/^\d{4}-/.test(st.day) ? kept(st.day, 30, 'Recordings are kept 30 days: there are none from before #.') : '') + (list.length ? '<div class="cbv-vlist">' + list.map(vcard).join('') + '</div>' : '<div class="cbv-empty">No recorded sessions for this day.</div>') + pager(vs.length),
			csv: function () { return [['Time', 'Site', 'Location', 'Pages', 'Replay seconds']].concat(vs.map(function (v) { return [fdt(v.t0), v.s, v._place, v.n, Math.round(v.rp / 1000)]; })); } };
	});
	/* ---------- our own replay player (rrweb-player 2.1.7) ---------- */
	var RRP = { js: 'https://unpkg.com/rrweb-player@2.1.7/dist/rrweb-player.umd.min.cjs', css: 'https://unpkg.com/rrweb-player@2.1.7/dist/style.min.css' }, rrP = null;
	function rrweb() {
		if (!rrP) { var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = RRP.css; document.head.appendChild(l); rrP = loadScript(RRP.js); }
		return rrP;
	}
	/* the recorder splits a very large event into "cbs:part" pieces; put them back together */
	function unfrag(ev) {
		var parts = {}, out = [], any = false;
		ev.forEach(function (e) {
			if (e && e.type === 'cbs:part' && e.data) {
				any = true;
				var d = e.data, key = (e.tb || '') + '|' + d.id, p = parts[key] = parts[key] || { n: 0, a: [] };
				if (p.a[d.index] == null) { p.a[d.index] = d.value; p.n++; }
				if (p.n === d.total) { try { var one = JSON.parse(p.a.join('')); if (e.tb) one.tb = e.tb; out.push(one); } catch (x) {} delete parts[key]; } // the whole event belongs to the tab of its pieces
			} else if (e) out.push(e);
		});
		if (any) out.sort(function (x, y) { return x.timestamp - y.timestamp; });
		return out;
	}

	/* a shared link's count: "Opened 3 times · last 21 Dec 14:02 · who opened it" (Shared links screen) */
	function opensLine(o, dark) {
		if (!o) return '';
		return ' <span class="cbv-opens">' + (o.n ? 'Opened ' + nf(o.n) + ' time' + (o.n === 1 ? '' : 's') + ' · last ' + esc(fdm(o.last)) : 'Not opened yet') + ' · <a href="' + esc(href('shared', { l: o.id })) + '" data-opens' + (dark ? ' style="color:#8ab4f8"' : '') + '>who opened it</a></span>';
	}
	function shareBox(bg, v, recs, isGone) {
		var box = bg.querySelector('.rpshare'), btn = bg.querySelector('.rpsh'), S = { tok: '', url: '', vid: '', pct: 0, msg: '', blob: null, busy: '' }, timer = null;
		var body = { recs: recs.map(function (p) { return { s: p.s, id: p.id }; }), t0: v.t0, n: v.n, len: v._len || 0, pages: v.p.slice(0, 80).map(function (p) { return [p[0], (v.parts ? host(p[4]).replace(/^www\./, '') : '') + p[1]]; }) };
		var fname = 'replay-' + sitesOf(v).join('-') + '-' + new Date(v.t0).toISOString().slice(0, 10) + '.mp4';
		var canFiles = false; try { canFiles = !!(navigator.canShare && navigator.canShare({ files: [new File([''], 'a.mp4', { type: 'video/mp4' })] })); } catch (e) {}
		function b(k, t) { return '<button class="rpb" data-sh="' + k + '"' + (S.busy ? ' disabled' : '') + '>' + t + '</button>'; }
		function draw() {
			var h = '<div class="row"><b>Link</b>' + (S.url
				? '<input readonly value="' + esc(S.url) + '" aria-label="Link to this replay">' + b('copy', 'Copy link') + (navigator.share ? b('send', 'Share…') : '') + b('stop', 'Stop sharing') + '<small>Anyone with this link can watch this recording without signing in. It works while the recording is kept (30 days from the visit).' + opensLine(S.op, 1) + '</small>'
				: b('link', 'Make a link') + '<small>Makes a private link that plays this recording for anyone you send it to. The page does not show the visitor’s place, IP address or device.</small>') + '</div>';
			if (C.video) h += '<div class="row"><b>Video</b>' + (
				S.vid === 'done' ? (S.blob ? b('save', 'Save video') + (canFiles ? b('sendv', 'Send video…') : '') + '<small>MP4, ' + (S.blob.size / 1048576).toFixed(1) + ' MB' + (S.msg ? ' · ' + esc(S.msg) : '') + '</small>' : '<small>Getting the video…</small>')
				: S.vid === 'queued' || S.vid === 'making' ? '<span class="rpbar"><i style="width:' + (S.vid === 'queued' ? 0 : S.pct) + '%"></i></span><small>' + (S.vid === 'queued' ? 'Waiting for its turn…' : 'Making the video… ' + S.pct + '%') + ' It takes about as long as the recording; you can keep watching.</small>'
				: b('video', S.vid === 'failed' ? 'Try again' : 'Make a video file') + '<small>' + (S.vid === 'failed' ? esc(S.msg || 'The video could not be made.') : 'An MP4 of this recording to download and send (WhatsApp, email…).') + '</small>') + '</div>';
			box.innerHTML = h;
		}
		function take(r) {
			S.tok = r.token || S.tok; S.url = r.url || ''; S.op = r.opens || null;
			var vd = r.video || {}; S.vid = vd.state || ''; S.pct = vd.pct || 0; S.msg = vd.msg || '';
			watch();
		}
		function watch() {
			clearTimeout(timer);
			if (isGone()) return;
			if (S.vid === 'done' && !S.blob) return getFile();
			if (S.vid !== 'queued' && S.vid !== 'making') return;
			timer = setTimeout(function () {
				if (isGone()) return;
				api('video?t=' + S.tok).then(function (vd) { S.vid = vd.state || ''; S.pct = vd.pct || 0; S.msg = vd.msg || ''; draw(); watch(); }).catch(function () { watch(); });
			}, 3000);
		}
		function getFile() {
			var h = {}; if (C.nonce) h['X-WP-Nonce'] = C.nonce; if (C.token) h['X-CBM-Token'] = C.token; if (C.own) h['X-CBV-Token'] = C.own;
			fetch(C.root + 'video-file?t=' + S.tok, { headers: h, credentials: 'same-origin', cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error('Error ' + r.status); return r.blob(); })
				.then(function (bl) { S.blob = bl; if (!isGone()) draw(); })
				.catch(function (e) { S.vid = 'failed'; S.msg = 'The video could not be fetched (' + (e.message || e) + ').'; if (!isGone()) draw(); });
		}
		function ask(want) {
			S.busy = want; draw();
			return api('share', { method: 'POST', body: Object.assign({ want: want }, body) }).then(function (r) { S.busy = ''; take(r); draw(); return r; })
				.catch(function (e) { S.busy = ''; draw(); toast(e.message || 'That did not work.'); });
		}
		function copy() { try { navigator.clipboard.writeText(S.url).then(function () { toast('Link copied'); }, sel); } catch (e) { sel(); } }
		function sel() { var i = box.querySelector('input'); if (i) { i.focus(); i.select(); } toast('Press and hold the link to copy it'); }
		btn.addEventListener('click', function () {
			box.hidden = !box.hidden; btn.classList.toggle('on', !box.hidden);
			if (!box.hidden && !S.tok) { draw(); ask('peek'); }
		});
		box.addEventListener('click', function (e) {
			var t = e.target.closest('[data-sh]'), k = t && t.dataset.sh;
			if (!k) { if (e.target.tagName === 'INPUT') e.target.select(); if (e.target.closest('[data-opens]')) bg.querySelector('.rpx').click(); return; }
			if (k === 'link') ask('link').then(function (r) { if (r && r.url) copy(); });
			else if (k === 'video') ask('video');
			else if (k === 'copy') copy();
			else if (k === 'send') navigator.share({ title: 'Session replay', url: S.url }).catch(function () {});
			else if (k === 'stop') { S.busy = 'stop'; draw(); api('unshare', { method: 'POST', body: { token: S.tok } }).then(function () { S.busy = ''; S.url = ''; if (!S.vid) S.tok = ''; draw(); toast('The link no longer works'); }).catch(function (e) { S.busy = ''; draw(); toast(e.message); }); }
			else if (k === 'save' && S.blob) { var a = document.createElement('a'), u = URL.createObjectURL(S.blob); a.href = u; a.download = fname; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 60000); }
			else if (k === 'sendv' && S.blob) navigator.share({ files: [new File([S.blob], fname, { type: 'video/mp4' })], title: 'Session replay' }).catch(function (e) { if (e && e.name !== 'AbortError') toast('This device could not share the file. Use Save video.'); });
		});
	}
	/* drag the scrub bar, by finger or mouse. The library only takes a click on its thin line, and not even that while it fast-forwards
	   over a quiet stretch; so the whole strip around the line is ours, and its own click is stopped. */
	function scrub(player, box) {
		var bar = box.querySelector('.rr-progress');
		if (!bar) return;
		var step = bar.querySelector('.rr-progress__step'), dot = bar.querySelector('.rr-progress__handler');
		var on = false, was = false, to = 0, total = 0, timer = 0;
		function at(e) {
			var r = bar.getBoundingClientRect(), f = r.width ? Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) : 0;
			to = f * total; paint();
		}
		function paint() { var p = (total ? to / total * 100 : 0) + '%'; if (step) step.style.width = p; if (dot) dot.style.left = p; }
		function show() { timer = 0; if (!on) return; try { player.goto(to, false); } catch (x) {} paint(); } // the picture follows the drag
		function end(e) {
			if (!on) return;
			on = false; clearTimeout(timer); timer = 0; bar.classList.remove('rpdrag');
			if (e.type === 'pointerup') at(e);
			player.goto(to, was && to < total - 50); // goes on playing if it was playing
		}
		bar.addEventListener('pointerdown', function (e) {
			if (e.button || on) return;
			e.preventDefault();
			var r = player.getReplayer(); total = player.getMetaData().totalTime;
			was = r.service.state.matches('playing');
			try { if (r.speedService.state.matches('skipping')) { r.nextUserInteractionEvent = null; r.speedService.send({ type: 'BACK_TO_NORMAL' }); } } catch (x) {}
			on = true; bar.classList.add('rpdrag');
			try { bar.setPointerCapture(e.pointerId); } catch (x) {}
			player.pause(); at(e); show();
		});
		bar.addEventListener('pointermove', function (e) { if (!on) return; at(e); if (!timer) timer = setTimeout(show, 120); });
		bar.addEventListener('pointerup', end);
		bar.addEventListener('pointercancel', end);
		bar.addEventListener('click', function (e) { e.stopImmediatePropagation(); e.preventDefault(); }, true);
	}
	/* back 5 / forward 5 seconds, one on each side of the times and the scrub bar */
	function skip5(player, box) {
		var line = box.querySelector('.rr-timeline');
		if (!line) return;
		function go(by) {
			var r = player.getReplayer(), total = player.getMetaData().totalTime, now = Math.min(total, Math.max(0, r.getCurrentTime())), ended = now >= total - 50;
			// in the middle of fast-forwarding over a quiet stretch: back to normal speed first, or the 5 seconds would fly by
			try { if (r.speedService.state.matches('skipping')) { r.nextUserInteractionEvent = null; r.speedService.send({ type: 'BACK_TO_NORMAL' }); } } catch (x) {}
			var to = Math.min(total, Math.max(0, now + by));
			if (ended && by < 0) player.goto(to, true); else player.goto(to); // keeps playing, or stays paused, as it was
		}
		function btn(by, label, arc) {
			var b = document.createElement('button');
			b.type = 'button'; b.className = 'rp5' + (by < 0 ? ' bk' : ''); b.title = label; b.setAttribute('aria-label', label);
			b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + arc + '"/><text x="12" y="15.7" text-anchor="middle">5</text></svg>';
			b.addEventListener('click', function () { go(by); });
			return b;
		}
		line.insertBefore(btn(-5000, 'Back 5 seconds', 'M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8M3 3v5h5'), line.firstChild);
		line.appendChild(btn(5000, 'Forward 5 seconds', 'M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8M21 3v5h-5'));
	}
	/* A recording made in several browser tabs is several pictures at the same time. Tabs that follow each other (also from one of our sites to the
	   next) play through as one; tabs that were open together get a button each. Events carry tb = the tab (tracker 4.0); older ones have none. */
	function lanes(ev) { // each lane has .tb (its tabs) and .at: [time, page view id, path, tab], from the recorder's own notes ("cbs:at"), which the player must not get
		var by = {}, order = [], AT = [], rest = [];
		ev.forEach(function (e) {
			if (e.type === 5 && e.data && e.data.tag === 'cbs:at') { var q = e.data.payload || {}; AT.push([e.timestamp, String(q.pv || ''), String(q.path || ''), e.tb || '']); return; }
			var k = e.tb || ''; rest.push(e); if (!by[k]) { by[k] = []; order.push(k); } by[k].push(e);
		});
		var byT = function (a, b) { return a.timestamp - b.timestamp; }, snap = function (a) { return a.length > 1 && a.some(function (e) { return e.type === 2; }); };
		if (by[''] && order.length > 1 && !by[''].some(function (e) { return e.type === 2; })) { var k0 = order.filter(function (k) { return k; })[0]; by[k0] = by[k0].concat(by['']).sort(byT); delete by['']; order = order.filter(function (k) { return k; }); }
		var L = order.filter(function (k) { return snap(by[k]); }).map(function (k) { return { k: k, a: by[k] }; }).sort(function (a, b) { return byT(a.a[0], b.a[0]); }), out = [];
		L.forEach(function (x) { var l = out.filter(function (o) { return o[o.length - 1].timestamp <= x.a[0].timestamp; })[0]; if (l) { Array.prototype.push.apply(l, x.a); l.tb.push(x.k); } else { l = x.a.slice(); l.tb = [x.k]; out.push(l); } });
		if (!out.length) { rest.tb = order; out = [rest]; }
		out.forEach(function (l) { l.at = AT.filter(function (a) { return l.tb.indexOf(a[3]) >= 0; }).sort(function (a, b) { return a[0] - b[0]; }).filter(function (a, i, z) { return !i || z[i - 1][1] !== a[1]; }); });
		return out;
	}
	var MK = { page: ['Pages', '#8ab4f8'], click: ['Clicks', '#f2b32c'], form: ['Forms & gifts', '#7fd08f'], trouble: ['Trouble', '#f0958c'], tab: ['Tabs', '#c9a6ef'], scroll: ['Scrolling', '#9aa0a6'], mark: ['Bookmarks', '#ffffff'] };
	function markers(v) {
		var K = { arrive: 0, page: 'page', reload: 'page', read: 0, conv: 'form', form: 'form', click: 'click', download: 'click', copy: 'click', event: 'click', trouble: 'trouble', tab: 'tab', 'switch': 'tab' }, out = [];
		if (v.jr && v.jr.length) v.jr.forEach(function (j) { var k = K[j.k]; if (k === undefined) k = 'click'; if (k) out.push({ t: j.t, k: k, x: String(j.x).replace(/\.$/, ''), pv: j.pv || '', tab: j.tab || 0 }); });
		else {
			v.p.forEach(function (p) { out.push({ t: p[0], k: 'page', x: (v.parts ? host(p[4]).replace(/^www\./, '') : '') + p[1] }); });
			v._clicks.forEach(function (c) { out.push({ t: c.t, k: 'click', x: (c.ty === 'download' ? 'Download: ' : 'Outbound link: ') + c.u.replace(/^https?:\/\/(www\.)?/, '') }); });
			v.e.forEach(function (e) { if (/^tool/.test(e[1])) out.push({ t: e[0], k: 'click', x: evText(e) }); if (/^(form|donation)/.test(e[1])) out.push({ t: e[0], k: 'form', x: e[1] === 'donation' ? 'Donation completed' : e[1] === 'form' ? 'Form sent' : e[1].replace(/-/g, ' ') }); });
		}
		/* the tracker notes when a page was left for good; for the last page of a tab that is the tab being closed, or another website opened in it */
		if (!v.parts && v.m && v.m.pages) { var end = {}; v.m.pages.forEach(function (p) { if (!end[p[3]] || p[1] >= end[p[3]][1]) end[p[3]] = p; }); Object.keys(end).forEach(function (n) { var p = end[n]; if (p[9]) out.push({ t: p[1] + p[7], k: 'tab', x: (v.m.tabs > 1 ? 'Tab ' + n + ': closed or left' : 'Closed or left'), pv: p[0], tab: +n, end: 1 }); }); }
		return out.sort(function (a, b) { return a.t - b.t; });
	}
	/* a visit that is not in the list on the screen (from a report the server made) is read first */
	function byId(ids) {
		var no = ids.filter(function (i) { return i && !VIS[i]; });
		return (no.length ? api('visit-intel?id=' + no.slice(0, 200).map(encodeURIComponent).join(',')).then(function (j) { prep({ visits: j.visits || [], labels: LABELS, clicks: [] }).visits.forEach(function (v) { VIS[v.id] = v; }); }) : Promise.resolve()).then(function () { return ids.map(function (i) { return VIS[i]; }).filter(Boolean); });
	}
	function watch(id, at) { byId([id]).then(function (L) { if (L[0] && L[0].rp > 0) openReplay(L[0], at); else toast('There is no recording of this visit'); }).catch(function (e) { toast(e.message); }); }
	function openReplay(v, at) {
		if (!v || !v.rp) return;
		var Q = CURV.filter(function (x) { return x.rp > 0; }), qi = Q.map(function (x) { return x.id; }).indexOf(v.id);
		var bg = document.createElement('div');
		bg.className = 'cbv-rp-bg';
		bg.innerHTML = '<div class="cbv-rp" role="dialog" aria-modal="true" aria-label="Session replay"><header><div class="rpinfo"><b>' + esc(v._lbl ? v._lbl + ' · ' : '') + esc(fds(v.t0)) + '</b><span>' + sitesOf(v).map(function (k) { return esc(shortSite(k)); }).join(' → ') + ' · ' + esc(useLine(v)) + (v.n > 1 ? ' · ' + esc(dur(v._len)) + ' long' : '') + '</span><span><span class="cbv-flag">' + flag(v.cc) + '</span>' + esc(v._place || '') + ' · ' + esc(sys1(v)) + ' · ' + esc(sys2(v)) + '</span></div>' +
			(qi >= 0 && Q.length > 1 ? '<button class="rpq" data-q="-1" title="Previous recording (P)" aria-label="Previous recording"' + (qi ? '' : ' disabled') + '>‹</button><button class="rpqn" title="The recordings of this list">' + (qi + 1) + ' / ' + Q.length + '</button><button class="rpq" data-q="1" title="Next recording (N)" aria-label="Next recording"' + (qi < Q.length - 1 ? '' : ' disabled') + '>›</button>' : '') +
			'<button class="rpq" data-bm title="Bookmark this moment (B)" aria-label="Bookmark this moment">' + ic('star') + '</button><button class="rpsh" aria-label="Share this replay" title="Share this replay">' + ic('share') + '</button><button class="rpx" aria-label="Close">' + ic('x') + '</button></header><div class="rpqueue" hidden></div><div class="rpshare" hidden></div><div class="rptabs" hidden></div>' +
			'<div class="rpstage"><div class="rpmsg">Loading the recording…</div></div><div class="rpnow" aria-live="off"></div><div class="rpnote"></div><div class="rpmk"></div><div class="rppages"></div></div>';
		document.body.appendChild(bg);
		document.documentElement.style.overflow = 'hidden';
		var player = null, gone = false, LN = [], cur = 0, M = markers(v), BM = [], bmLocal = false, off = pref('rpoff', ['scroll']), size = null;
		function stop() { try { if (player) { player.pause && player.pause(); var r = player.getReplayer && player.getReplayer(); if (r && r.destroy) r.destroy(); if (player.$destroy) player.$destroy(); } } catch (e) {} player = null; }
		function close() {
			gone = true; clearInterval(tick); stop();
			bg.remove(); document.documentElement.style.overflow = ''; document.removeEventListener('keydown', esck);
		}
		function other(by) { var n = Q[qi + by]; if (!n) return; close(); openReplay(n); }
		function pos() { try { return Math.max(0, player.getReplayer().getCurrentTime()); } catch (e) { return 0; } }
		/* which tab (as numbered in the visit) a page view was in; a joined journey over several sites numbers its tabs per site, so not there */
		var PG = [], known = false, tick = 0;
		function pages(w) { PG = (w.m && w.m.pages) || []; }
		function tabNo(pv) { var p = PG.filter(function (x) { return x[0] === pv; })[0]; return p && !v.parts ? p[3] : 0; }
		function laneOf(pv) { for (var i = 0; pv && i < LN.length; i++) if (LN[i].at.some(function (a) { return a[1] === pv; })) return i; return -1; }
		function lost(pv) { return known && !!pv && PG.some(function (x) { return x[0] === pv; }) && laneOf(pv) < 0; } // measured, but there is no picture of it
		function laneName(i) { var n = []; LN[i].at.forEach(function (a) { var x = tabNo(a[1]); if (x && n.indexOf(x) < 0) n.push(x); }); n.sort(); return n.length ? (n.length > 1 ? 'Tabs ' : 'Tab ') + n.join(', ') : 'Tab ' + (i + 1); }
		function pvAt(t) { var m = (v.jr || []).filter(function (x) { return x.t === t && x.pv; })[0], p = PG.filter(function (x) { return x[1] === t; })[0]; return m ? m.pv : p ? p[0] : ''; }
		function nowLine() { // the page and tab on the picture at this moment
			if (!player || !LN.length) return; var t = LN[cur][0].timestamp + pos() + 1500, a = null; LN[cur].at.forEach(function (x) { if (x[0] <= t) a = x; });
			var n = a && tabNo(a[1]), el = bg.querySelector('.rpnow'), tx = a ? 'On the picture: ' + a[2] + (n && v.m && v.m.tabs > 1 ? ' · tab ' + n : '') : ''; if (el && el.textContent !== tx) el.textContent = tx;
		}
		function drawTabs() {
			var tb = bg.querySelector('.rptabs'), miss = []; if (!LN.length) return;
			if (known && !v.parts) PG.forEach(function (p) { if (miss.indexOf(p[3]) < 0 && !PG.some(function (x) { return x[3] === p[3] && laneOf(x[0]) >= 0; })) miss.push(p[3]); });
			var one = LN.length < 2 && !miss.length, un = !known && v.m && v.m.tabs > 1; tb.hidden = one && !un;
			tb.innerHTML = tb.hidden ? '' : un && one ? 'This recording does not tell the ' + v.m.tabs + ' tabs apart.' : (LN.length > 1 ? 'Open at the same time: ' : '') + LN.map(function (l, n) { return '<button data-ln="' + n + '"' + (n === cur ? ' class="on"' : '') + '>' + laneName(n) + ' · ' + esc(ftm(l[0].timestamp)) + ' – ' + esc(ftm(l[l.length - 1].timestamp)) + '</button>'; }).join('') + miss.map(function (n) { return '<span class="rpno">Tab ' + n + ' · not recorded</span>'; }).join('');
		}
		function jump(t, pv) { // to a moment (ms since 1970); in another tab's picture when it happened there
			if (!LN.length) return;
			if (lost(pv)) { toast('This page was not recorded'); return; }
			var li = laneOf(pv); if (li >= 0 && li !== cur) { play(li, t); return; }
			var inside = function (l) { return t >= l[0].timestamp - 1500 && t <= l[l.length - 1].timestamp + 1500; };
			if (!inside(LN[cur])) { var o = li >= 0 ? cur : LN.map(inside).indexOf(true); if (o >= 0 && o !== cur) { play(o, t); return; } if (o < 0 && t > LN[cur][LN[cur].length - 1].timestamp + 1500) { toast('The recording ends before this moment'); return; } if (o < 0) toast('Not recorded at this moment; playing from the start'); }
			var to = Math.max(0, Math.min(player.getMetaData().totalTime - 50, t - LN[cur][0].timestamp));
			try { var r = player.getReplayer(); if (r.speedService.state.matches('skipping')) { r.nextUserInteractionEvent = null; r.speedService.send({ type: 'BACK_TO_NORMAL' }); } } catch (x) {}
			player.goto(to, true);
		}
		function esck(e) {
			if (e.key === 'Escape') return close();
			if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName || '') || e.ctrlKey || e.metaKey || e.altKey) return;
			var k = e.key.toLowerCase();
			if (k === 'n') other(1); else if (k === 'p') other(-1); else if (k === 'b') bookmark(); else return;
			e.preventDefault(); e.stopPropagation();
		}
		document.addEventListener('keydown', esck);
		bg.addEventListener('click', function (e) {
			if (e.target === bg || e.target.closest('.rpx')) return close();
			var q = e.target.closest('[data-q]'); if (q) return other(+q.dataset.q);
			if (e.target.closest('[data-bm]')) return bookmark();
			var qb = bg.querySelector('.rpqueue');
			if (e.target.closest('.rpqn')) { qb.hidden = !qb.hidden; if (!qb.hidden) { qb.innerHTML = Q.slice(Math.max(0, qi - 20), qi + 60).map(function (x) { var i = Q.indexOf(x); return '<button data-qi="' + i + '"' + (i === qi ? ' class="on"' : '') + '>' + esc(fds(x.t0)) + ' · ' + esc(x._lbl || x._place || '') + ' · ' + esc(useLine(x)) + '</button>'; }).join(''); var on = qb.querySelector('.on'); if (on) qb.scrollTop = on.offsetTop - 60; } return; }
			var ql = e.target.closest('[data-qi]'); if (ql) { if (+ql.dataset.qi !== qi) { close(); openReplay(Q[+ql.dataset.qi]); } return; }
			var tb = e.target.closest('[data-ln]'); if (tb) { var now = LN[cur][0].timestamp + pos(), l = LN[+tb.dataset.ln]; play(+tb.dataset.ln, now >= l[0].timestamp && now <= l[l.length - 1].timestamp ? now : l[0].timestamp); return; }
			var kf = e.target.closest('[data-kf]'); if (kf) { var k = kf.dataset.kf; off = off.indexOf(k) >= 0 ? off.filter(function (x) { return x !== k; }) : off.concat([k]); setPref('rpoff', off); drawMarks(); return; }
			var bd = e.target.closest('[data-bdel]'); if (bd) { var b = BM.filter(function (x) { return String(x.id) === bd.dataset.bdel; })[0]; BM = BM.filter(function (x) { return x !== b; }); if (bmLocal) keepLocal(); else api('bookmark', { method: 'POST', body: { op: 'delete', id: b.id, visit: v.id } }).catch(function () {}); drawMarks(); return; }
			var j = e.target.closest('[data-j]'); if (j) jump(+j.dataset.j, j.dataset.pv);
		});
		function keepLocal() { try { var a = JSON.parse(localStorage.getItem('cbv_bm') || '{}'); a[v.id] = BM; localStorage.setItem('cbv_bm', JSON.stringify(a)); } catch (e) {} }
		function bookmark() {
			if (!player || !LN.length) return;
			var t = Math.round(LN[cur][0].timestamp + pos()); player.pause();
			var n = prompt('Note for this moment (optional)', ''); if (n == null) return;
			var one = { id: 'l' + Date.now(), t: t, note: n.slice(0, 300) }; BM.push(one); drawMarks();
			if (bmLocal) return keepLocal();
			api('bookmark', { method: 'POST', body: { visit: v.id, t: t, note: one.note } }).then(function (r) { var L = (r && r.rows) || []; if (r && r.id) one.id = r.id; else L.forEach(function (x) { if (x.t === one.t) one.id = x.id; }); }, function () { bmLocal = true; keepLocal(); });
		}
		function drawMarks() {
			var all = M.concat(BM.map(function (b) { return { t: b.t, k: 'mark', x: b.note || 'Bookmark', id: b.id }; })).sort(function (a, b) { return a.t - b.t; }), n = {};
			all.forEach(function (m) { n[m.k] = (n[m.k] || 0) + 1; });
			bg.querySelector('.rpmk').innerHTML = Object.keys(MK).filter(function (k) { return n[k]; }).map(function (k) { return '<button data-kf="' + k + '" aria-pressed="' + (off.indexOf(k) < 0) + '"' + (off.indexOf(k) < 0 ? ' class="on"' : '') + '><i style="background:' + MK[k][1] + '"></i>' + MK[k][0] + ' ' + n[k] + '</button>'; }).join('');
			var show = all.filter(function (m) { return off.indexOf(m.k) < 0; });
			bg.querySelector('.rppages').innerHTML = show.map(function (m) { return '<span><button data-j="' + m.t + '" data-pv="' + esc(m.pv || '') + '" title="' + (lost(m.pv) ? 'This page was not recorded' : 'Play from here') + '"><i style="background:' + MK[m.k][1] + '"></i>' + esc(ftm(m.t)) + (v.m && v.m.tabs > 1 && !v.parts && (m.tab || tabNo(m.pv)) ? ' Tab ' + (m.tab || tabNo(m.pv)) + ':' : '') + ' ' + esc(m.x) + (lost(m.pv) ? ' (not recorded)' : '') + '</button>' + (m.k === 'mark' ? '<button data-bdel="' + esc(m.id) + '" aria-label="Delete this bookmark" title="Delete this bookmark">✕</button>' : '') + '</span>'; }).join('');
			var bar = stage.querySelector('.rr-progress'); if (!bar || !LN.length) return;
			$$('.rpdot', bar).forEach(function (d) { d.remove(); });
			var a = LN[cur][0].timestamp, total = LN[cur][LN[cur].length - 1].timestamp - a;
			show.forEach(function (m) { if (lost(m.pv) || (laneOf(m.pv) >= 0 && laneOf(m.pv) !== cur)) return; var f = (m.t - a) / total; if (!(f >= 0 && f <= 1)) return; var d = document.createElement('i'); d.className = 'rpdot'; d.style.cssText = 'left:' + (f * 100) + '%;background:' + MK[m.k][1]; d.title = MK[m.k][0] + ': ' + m.x; bar.appendChild(d); });
		}
		var stage = bg.querySelector('.rpstage');
		function fail(t) { if (gone) return; stage.innerHTML = '<div class="rpmsg">' + esc(t) + '</div>'; }
		function play(i, t) {
			cur = i; stop(); stage.innerHTML = '';
			var ev = LN[i], P = window.rrwebPlayer, Cls = P && (P.default || P.Player || P);
			if (typeof Cls !== 'function') return fail('The replay player could not load.');
			var meta = ev.filter(function (e) { return e.type === 4 && e.data && e.data.width; })[0], rw = meta ? meta.data.width : 1280, rh = meta ? meta.data.height : 800;
			var W = Math.min(stage.clientWidth || window.innerWidth - 24, 1280), maxH = Math.max(220, window.innerHeight - (window.innerWidth < 700 ? 290 : 310));
			var H = Math.min(maxH, Math.round(W * rh / rw));
			player = new Cls({ target: stage, props: { events: ev, width: W, height: H, autoPlay: !t, skipInactive: true, speedOption: [1, 2, 4, 8], showController: true, mouseTail: false, UNSAFE_replayCanvas: false } });
			skip5(player, stage); scrub(player, stage);
			drawTabs(); clearInterval(tick); tick = setInterval(nowLine, 700); nowLine();
			if (t) setTimeout(function () { if (!gone && player) jump(t); }, 60);
			drawMarks();
		}
		var recs = (v.parts || [{ s: v.s, id: v.id, rp: v.rp }]).filter(function (p) { return p.rp > 0; }); // a journey across our sites: its recordings play one after the other
		shareBox(bg, v, recs, function () { return gone; });
		drawMarks();
		fullVisit(v).then(function (w) { if (gone || !w.jr || !w.jr.length) return; var sc = M.filter(function (m) { return m.k === 'scroll'; }); M = markers(w).concat(sc).sort(function (a, b) { return a.t - b.t; }); pages(w); drawTabs(); drawMarks(); }).catch(function () {});
		api('bookmark?visit=' + encodeURIComponent(v.id)).then(function (j) { BM = (j.rows || j.bookmarks || []).slice(); if (!gone) drawMarks(); }, function () { bmLocal = true; try { BM = (JSON.parse(localStorage.getItem('cbv_bm') || '{}')[v.id]) || []; } catch (e) {} if (!gone && BM.length) drawMarks(); });
		Promise.all([Promise.all(recs.map(function (p) { return api('replay?site=' + p.s + '&id=' + encodeURIComponent(p.id)).catch(function (e) { if (recs.length === 1) throw e; return { events: [] }; }); })).then(function (a) {
			var ev = [].concat.apply([], a.map(function (x) { return (x && x.events) || []; }));
			ev.sort(function (x, y) { return x.timestamp - y.timestamp; });
			return { events: ev };
		}), rrweb()]).then(function (r) {
			if (gone) return;
			var ev = unfrag((r[0] && r[0].events) || []);
			if (ev.length < 2) return fail('This recording is empty.');
			LN = lanes(ev); pages(v); known = LN.some(function (l) { return l.at.length; });
			// where the visitor first went past the first screen of a page
			LN.forEach(function (l) { var h = 800, done = false; l.forEach(function (e) { if (e.type === 4) { h = (e.data && e.data.height) || h; done = false; } else if (!done && e.type === 3 && e.data && e.data.source === 3 && e.data.y > h) { done = true; var pv = ''; l.at.forEach(function (a) { if (a[0] <= e.timestamp) pv = a[1]; }); M.push({ t: e.timestamp, k: 'scroll', x: 'Scrolled past the first screen', pv: pv }); } }); });
			M.sort(function (a, b) { return a.t - b.t; });
			// how complete it is: the pages that have a picture
			var urls = ev.filter(function (e) { return e.type === 4 && e.data && e.data.href; }).map(function (e) { return e.data.href.split(/[?#]/)[0].replace(/\/$/, ''); });
			var got = urls.length ? v.p.filter(function (p) { return urls.indexOf(('https://' + host(p[4] || v.s) + p[1]).split(/[?#]/)[0].replace(/\/$/, '')) >= 0; }).length : 0;
			var span = LN.reduce(function (a, l) { return Math.max(a, l[l.length - 1].timestamp - l[0].timestamp); }, 0);
			bg.querySelector('.rpnote').textContent = 'Recording: ' + dur(span) + (got && got < v.n ? ' · has ' + got + ' of the ' + v.n + ' pages of this visit' : got ? ' · all ' + v.n + ' page' + (v.n === 1 ? '' : 's') + ' recorded' : '') + ' · passwords and card numbers are hidden';
			var pv0 = at ? pvAt(at) : ''; if (lost(pv0)) { toast('This page was not recorded; playing what was'); at = 0; }
			var first = Math.max(0, laneOf(pv0)); if (at && laneOf(pv0) < 0) LN.some(function (l, i) { if (at >= l[0].timestamp - 1500 && at <= l[l.length - 1].timestamp + 1500) { first = i; return true; } return false; });
			play(first, at || 0);
		}).catch(function (e) { fail('Could not load the recording (' + (e.message || e) + ').'); });
	}

	/* ---------- Activity Reports ---------- */
	function kept(from, days, text) { var c = ymdAdd(today(), -days); return from < c ? '<p class="cbv-cnote">' + text.replace('#', esc(dayLabel(c))) + '</p>' : ''; } // the range is longer than the details are kept; # = the first day still there
	function activityView(title, help, build) {
		return function (main, isLive) {
			return loadDay().then(function (all) {
				LABELS = all.labels || {};
				var vs = st.view === 'other' ? onlyF(all.visits) : applyF(all.visits);
				CURV = vs;
				vs.forEach(function (v) { VIS[v.id] = v; });
				PGTOTAL = null;
				var r = build(vs, all);
				var fresh = {};
				if (seen) vs.forEach(function (v) { if (seen[v.id] !== v.t1) fresh[v.id] = 1; });
				seen = {};
				vs.forEach(function (v) { seen[v.id] = v.t1; });
				after(function (m) {
					onExport(m, function () { csv(st.view + '-' + st.site + '-' + st.day, r.csv()); });
					$$('[data-vid]', m).forEach(function (el) { if (fresh[el.dataset.vid]) { el.classList.add('fresh'); setTimeout(function () { el.classList.remove('fresh'); }, 3500); } });
					if (r.after) r.after(m);
					$$('article[data-vid]', m).forEach(function (el) { if (OPENP[el.dataset.vid]) drawPart(el, VIS[el.dataset.vid]); });
				});
				var live = (st.day === 'last24' || st.day === 'today') ? liveBtn() : '';
				return head(title, r.sub, (r.tools || '') + filtersBtn() + exportBtn() + live, help) +
					'<div class="cbv-body-in"><div class="cbv-panel">' + r.html + '</div></div>' + actBar(r.paged !== false);
			});
		};
	}
	function adHtml(s) {
		return s.ad ? ' <a href="#" data-ad>Ad Details</a><div class="cbv-ad">' + Object.keys(s.q).filter(function (k) { return /^(gclid|gad_|gbraid|wbraid|utm_|msclkid|fbclid)/.test(k); }).map(function (k) { return esc(k) + ' = ' + esc(s.q[k]); }).join('<br>') + '</div>' : '';
	}
	function refHtml(v) {
		var s = v._src;
		if (!v.r) return s.ch === 'direct' ? '(No referring link)' : esc(CH[s.ch]) + (s.name ? ' · ' + esc(s.name) : '') + ' (no referring link)' + adHtml(s);
		return link(v._ref) + adHtml(s);
	}
	function maybeHtml(v) { return v.lbm && LABELS[v.lbm] && !v._lbl ? '<span title="The same network and kind of device. That is not proof.">Possibly ' + esc(LABELS[v.lbm].n) + '</span> <button class="cbv-btn" data-isthem="' + esc(v.id) + '">Yes, this is them</button>' : ''; }
	function isThem(b) { // the browser alone is added to the label, never the address: others may share that
		var v = VIS[b.dataset.isthem]; if (!v || !LABELS[v.lbm]) return; b.disabled = true;
		api('label', { method: 'POST', body: { op: 'save', id: v.lbm, name: LABELS[v.lbm].n, visit: { s: v.s, sid: v.sid, vid: v.x ? v.x.vid : '' } } }).then(function () { dropSaved(); toast('This browser now belongs to “' + LABELS[v.lbm].n + '”'); render(); }, function (e) { b.disabled = false; toast(e.message); });
	}
	function lblBtn(v) { return '<button class="cbv-lbl' + (v._lbl ? ' has' : '') + '" data-label="' + esc(v.id) + '" title="' + (v._lbl ? 'Label: ' + esc(v._lbl) + ' (click to change or hide)' : 'Label or hide this visitor') + '" aria-label="Label or hide this visitor">' + ic('tag') + '</button>'; }
	function toolsOf(v) { var n = {}; v.e.forEach(function (e) { if (e[1] === 'tool-use') n[toolName(e[3])] = 1; }); n = Object.keys(n); return n.length ? ': ' + n.join(', ') : ''; }
	function convBadges(v) { return v._conv.map(function (id) { var g = GOALS.filter(function (x) { return x.id === id; })[0]; return g ? '<span class="cbv-badge conv">' + esc(g.n) + '</span>' : ''; }).join(''); }
	function xlink(v, p) { return p ? pageA(v, p, purl(v, p)) : '–'; }
	/* a value in a card that narrows the list to it */
	function fbtn(f, html, tip) { return '<button class="cbv-fl" data-rowf="' + esc(JSON.stringify(f)) + '" title="' + esc(tip || 'Show only these visits') + '">' + html + '</button>'; }
	function placeHtml(v) {
		var a = [];
		if (v.ct) a.push(fbtn({ k: 'loc', op: 'is', v: v.ct }, esc(v.ct), 'Only visits from ' + v.ct));
		if (v.rg) a.push(fbtn({ k: 'loc', op: 'is', v: rname(v.rg) }, esc(rname(v.rg)), 'Only visits from ' + rname(v.rg)));
		if (v.cc) a.push(fbtn({ k: 'loc', op: 'is', v: cname(v.cc) }, esc(cname(v.cc)), 'Only visits from ' + cname(v.cc)));
		return '<span class="cbv-flag">' + flag(v.cc) + '</span>' + (a.join(', ') || 'Unknown');
	}
	function profHref(v) { return href('visitor', { s: v.s, sid: v.sid, vid: v.x && v.x.vid ? v.x.vid : '', v: v.id }); }
	function ocBadges(v) { // what was seen to happen. The conversion badges already say a confirmed one.
		var have = v._conv.length ? /^(Donation Completed|Registration Completed|Form Sent \(confirmed\))$/ : /^$/;
		return ((v.oc && v.oc.b) || []).filter(function (b) { return !have.test(b); }).map(function (b) { return '<span class="cbv-badge oc-' + esc(v.oc.k) + (/abandon/i.test(b) ? ' ab' : '') + '"' + (v.oc.w && v.oc.w.length ? ' title="' + esc(v.oc.w.join(' · ')) + '"' : '') + '>' + esc(b === 'Page Tool Used' ? b + toolsOf(v) : b) + '</span>'; }).join('');
	}
	var CONF = { high: 'High', medium: 'Medium', low: 'Low' };
	function puHtml(v, all) {
		var L = (v.pu || []).filter(function (p) { return p.k !== 'unknown'; }); if (!L.length) return '';
		return L.slice(0, all ? 9 : 2).map(function (p, i) { return '<span class="cbv-pu"' + (p.w && p.w.length ? ' title="' + esc(p.w.join(' · ')) + '"' : '') + '>' + (i ? 'also ' : '') + fbtn({ k: 'pu', op: 'is', v: p.k }, esc(p.n), 'Only sessions with this purpose') + ' <small class="mut">' + (CONF[p.c] || '') + ' confidence</small></span>'; }).join('');
	}
	/* "7 pages · 3 tabs · 4m 32s active" */
	function useLine(v) { return nf(v.n) + ' page' + (v.n === 1 ? '' : 's') + (v.m ? ' · ' + v.m.tabs + ' tab' + (v.m.tabs === 1 ? '' : 's') + ' · ' + sdur(v.m.en) + ' active' : ''); }
	var OPENP = {}, FULL = {}; // opened parts of cards (kept across live refreshes); visits with all their details
	/* The list has the short form of a visit; steps, evidence and single pages come when a card is opened. */
	function fullVisit(v) {
		if (v.jr && (!v.m || v.m.pages)) return Promise.resolve(v);
		if (FULL[v.id] && FULL[v.id].t1 === v.t1) return Promise.resolve(FULL[v.id].v);
		var ps = v.parts && v.parts.length > 1 ? v.parts : [{ s: v.s, id: v.id }];
		return api('visit-intel?id=' + ps.map(function (p) { return encodeURIComponent(p.id); }).join(',')).then(function (j) { return ps.map(function () { return j; }); }).then(function (a) {
			var out = null;
			a.forEach(function (j, i) { var L = j ? j.visits || (j.visit ? [j.visit] : []) : [], u = L.filter(function (x) { return x.id === ps[i].id; })[0]; if (!u) return; if (!out) out = Object.assign({}, v, { m: u.m, jr: u.jr || [], pu: u.pu, puh: u.puh, oc: u.oc, jm: u.jm }); else joinM(out, u); });
			out = out || Object.assign({}, v, { jr: v.jr || [] }); FULL[v.id] = { t1: v.t1, v: out }; return out;
		});
	}
	function partHtml(v, what) { return what === 'tabs' && X.tabs ? X.tabs(v) : X.journey ? X.journey(v) : steps(v, 1); }
	function cardPart(btn) {
		var id = btn.dataset.id, what = btn.dataset.open, art = btn.closest('[data-vid]'), v = VIS[id]; if (!art || !v) return;
		if (OPENP[id] === what) OPENP[id] = ''; else OPENP[id] = what;
		drawPart(art, v);
	}
	function drawPart(art, v) {
		var box = art.querySelector('.xp'), what = OPENP[v.id]; if (!box) return;
		$$('[data-open]', art).forEach(function (b) { var on = b.dataset.open === what; b.classList.toggle('on', on); b.setAttribute('aria-expanded', on); });
		box.hidden = !what; if (!what) { box.innerHTML = ''; return; }
		if (!box.innerHTML) box.innerHTML = '<div class="mut">Loading…</div>';
		fullVisit(v).then(function (w) { if (OPENP[v.id] !== what) return; box.innerHTML = partHtml(w, what); if (X.wire) X.wire(box, w); }).catch(function (e) { box.innerHTML = '<div class="mut">Could not load this visit (' + esc(e.message || e) + ').</div>'; });
	}
	function vcard(v, extra) {
		var s = v._src, now = Date.now(), live = now - v.t1 < 5 * 60000, small = pref('cards', 'detail') === 'compact';
		var won = v._conv.some(function (id) { var g = GOALS.filter(function (x) { return x.id === id; })[0]; return !v.oc && g && g.t === 'event' && /^(donation|form)$/.test(g.m); }) || (v.oc && v.oc.k === 'conv');
		var who = '<a class="cbv-name" href="' + esc(profHref(v)) + '" title="Open the Visitor Profile">' + (v._lbl ? '<b>' + esc(v._lbl) + '</b>' : 'Visitor Profile') + '</a>';
		var tags = (live ? '<span class="cbv-badge live"><i></i>Live</span>' : '') + (showChip(v) ? siteChip(v) : '') + (v._lbl ? '<a class="cbv-badge lb" href="' + esc(profHref(v)) + '">' + esc(v._lbl) + '</a>' : '') + (v.nw ? '<span class="cbv-badge new">New</span>' : '<span class="cbv-badge ret">Returning</span>') + convBadges(v) + ocBadges(v);
		var btns = '<div class="cbv-vb">' + (v.rp ? '<button class="cbv-btn pri" data-replay="' + esc(v.id) + '">' + ic('play') + 'Replay</button>' : '') + '<button class="cbv-btn" data-open="tabs" data-id="' + esc(v.id) + '" aria-expanded="false" title="Pages, tabs and active time">' + ic('tabs') + esc(useLine(v)) + '</button><button class="cbv-btn" data-open="journey" data-id="' + esc(v.id) + '" aria-expanded="false">Journey</button><a class="cbv-btn" href="' + esc(profHref(v)) + '">Profile</a></div>';
		var srcF = fbtn({ k: 'src', op: 'is', v: s.ch }, esc(CH[s.ch]) + (s.name && s.ch !== 'direct' ? ' · ' + esc(s.name) : ''), HOW[s.how] || '');
		var ipH = v.x && v.x.ip ? '<span class="isp">' + (v.x.isp ? fbtn({ k: 'isp', op: 'is', v: v.x.isp }, esc(v.x.isp), 'Only visits from this network') : 'Unknown network') + '</span> (' + fbtn({ k: 'ip', op: 'is', v: v.x.ip }, esc(v.x.ip), 'Only visits from this address') + ')<button class="cbv-cpi" data-copyt="' + esc(v.x.ip) + '" title="Copy the IP address" aria-label="Copy the IP address">' + ic('copy') + '</button>' : '<span class="mut">not recorded</span>';
		var when = '<span title="' + esc(fdt(v.t1)) + '">' + esc(fday(v.t1)) + '</span> <small class="mut">' + ago(v.t1) + '</small>';
		var open = '<div class="xp" hidden></div>';
		if (small) return '<article class="cbv-v small' + (won ? ' won' : '') + '" data-mag="' + esc(v.id) + '" data-vid="' + esc(v.id) + '"><div class="play">' + (v.rp ? '<button class="cbv-play" data-replay="' + esc(v.id) + '" title="Watch the replay" aria-label="Watch the replay">' + ic('play') + '</button>' : '') + '</div><div class="ln"><b>' + when + '</b><span>' + placeHtml(v) + '</span><span>' + sysIcons(v) + '</span><span>' + srcF + '</span><button class="cbv-fl" data-open="tabs" data-id="' + esc(v.id) + '">' + esc(useLine(v)) + '</button><span class="pg">' + xlink(v, v._entry) + '</span></div><div class="tags">' + tags + '</div>' + open + '</article>';
		var len = lenOf(v);
		return '<article class="cbv-v' + (won ? ' won' : '') + '" data-mag="' + esc(v.id) + '" data-vid="' + esc(v.id) + '">' +
			'<div class="play">' + (v.rp ? '<button class="cbv-play" data-replay="' + esc(v.id) + '" title="Watch the replay" aria-label="Watch the replay">' + ic('play') + '</button>' : '') + '</div>' +
			'<dl><dt>Last Activity:</dt><dd>' + when + '</dd>' +
			'<dt>Page Views:</dt><dd>' + nf(v.n) + ' this session' + (v.tp > v.n ? '<br><span class="mut">' + nf(v.tp) + ' in ' + nf(v.tv) + ' sessions, last 30 days</span>' : '') + '</dd>' +
			(len != null ? '<dt>Session Length:</dt><dd>' + esc(dur(len)) + (v.m ? ' <span class="mut">(' + esc(sdur(v.m.en)) + ' active)</span>' : '') + '</dd>' : '') +
			'<dt>Screen:</dt><dd>' + esc(v.sc || '–') + '</dd><dt class="sysdt">Browser &amp; Device:' + sysIcons(v) + '</dt><dd>' + fbtn({ k: 'browser', op: 'is', v: v.x && v.x.br ? v.x.br.replace(/ [\d.]+$/, '') : bname(v.b) }, esc(sys1(v)), 'Only this browser') + '<br>' + fbtn({ k: 'device', op: 'is', v: sys2(v) }, esc(sys2(v)), 'Only this kind of device') + '</dd></dl>' +
			'<dl><dt>Visitor:</dt><dd>' + who + lblBtn(v) + '</dd>' +
			'<dt>Location:</dt><dd>' + placeHtml(v) + '</dd>' +
			'<dt>Network / IP:</dt><dd>' + ipH + '</dd>' +
			'<dt>Source:</dt><dd>' + srcF + '</dd>' +
			(v.r ? '<dt>' + (s.ch === 'search' || (s.ch === 'paid' && /google|bing/.test(s.d)) ? 'Search Referral:' : 'Referring URL:') + '</dt><dd class="ref">' + refHtml(v) + '</dd>' : s.ad ? '<dt>Ad:</dt><dd>' + adHtml(s) + '</dd>' : '') +
			(v.n <= 1 ? '<dt>Page Visited:</dt><dd>' + xlink(v, v._entry) + '</dd>' : '<dt>Entry Page:</dt><dd>' + xlink(v, v._entry) + '</dd><dt>Exit Page:</dt><dd>' + xlink(v, v._exit) + '</dd>') +
			(puHtml(v) ? '<dt>Purpose:</dt><dd>' + puHtml(v) + '</dd>' : '') +
			(maybeHtml(v) ? '<dt>Visitor:</dt><dd>' + maybeHtml(v) + '</dd>' : '') + (v.fc === 'likely' || v.pf ? '<dt>Possibly:</dt><dd class="mut">continues a visit on another of your sites (same address and device; not proof)</dd>' : '') + (typeof extra === 'string' ? extra : '') + '</dl>' +
			'<div class="tags">' + tags + '</div>' + btns + open + '</article>';
	}
	/* Visitor Activity = the visits the notifications tell about; the rest have their own screen, Other Visits.
	   v.wy = why a visit is not a real one, '' if it is (cbv_other_why in data.php). Reports count both. */
	var WHY = { short: 'Under 5 seconds', still: 'No sign of a person (hardly any scrolling, tapping or mouse movement)', norec: 'Nothing was recorded (left right away, or the recorder was blocked)', cloud: 'Came from a cloud computer, not a home or phone', place: 'From a place that is left out' + (skipTxt ? ': ' + skipTxt : '') };
	VIEWS.activity = visitList('Visitor Activity', 'One block per visit, newest first. The switch at the top says which visits: <b>Human</b> = signs of a person (short visits by people too), <b>All tracked</b> = everything, <b>Automated</b> = likely programs. Click a place, network, device or source to see only those; click the name for the Visitor Profile. Visits nobody could be sure about are under Activity Reports → Unclassified Visits.', false);
	VIEWS.other = visitList('Unclassified Visits', 'Visits that “Human” leaves out, each with the reason: nothing was measured, cloud computers, programs' + (skipTxt ? ', and ' + skipTxt : '') + '. They count in “All visitors” on the Overview and wherever the switch is on All tracked. A new visit can start here and move to Visitor Activity once it is found real.', true);
	function visitList(title, help, other) { return activityView(title, help, function (vs0) {
		var vs = other ? vs0.filter(function (v) { return !inScope(v, 'human'); }) : vs0, list = pageSlice(vs), small = pref('cards', 'detail') === 'compact';
		return { sub: nf(vs.length) + ' sessions · newest first' + (st.day === 'last24' ? ' · last 24 hours' : ''),
			tools: '<span class="cbv-seg"><button data-cards="detail"' + (small ? '' : ' class="on"') + '>Detailed</button><button data-cards="compact"' + (small ? ' class="on"' : '') + '>Compact</button></span>',
			html: (list.length ? '<div class="cbv-vlist">' + list.map(function (v) { return vcard(v, !inScope(v, 'human') ? '<dt>' + esc(CLS[v._cl]) + ':</dt><dd>' + esc(v._why.join(' · ') || 'No reason recorded') + '</dd>' : ''); }).join('') + '</div>' : '<div class="cbv-empty">' + (st.f.length ? 'No visits match these filters.' : 'No visits here for this day.') + '</div>') + pager(vs.length),
			after: function (m) {
				$$('[data-cards]', m).forEach(function (b) { b.addEventListener('click', function () { setPref('cards', b.dataset.cards); render(true); }); });
				if (pref('autoexp') && st.pg === 1 && list[0] && OPENP[list[0].id] == null) OPENP[list[0].id] = 'journey';
			},
			csv: function () { return [['Site', 'Label', 'Page Views (visitor)', 'Page Views (session)', 'Exit Time', 'Session Length (s)', 'Resolution', 'Browser / OS', 'Device', 'Total Sessions', 'Location', 'ISP', 'IP', 'Referrer', 'Source', 'Entry Page', 'Exit Page', 'New'].concat(other ? ['Why here'] : [], ['Kind of visit', 'Active time (s)', 'Tabs', 'Outcome', 'What happened', 'Purpose', 'Purpose confidence', 'How the source is known'])].concat(vs.map(function (v) {
				var p = (v.pu || [])[0];
				return [v.s, v._lbl, v.tp, v.n, fdt(v.t1), v.n > 1 || v.m ? Math.round((lenOf(v) || 0) / 1000) : '', v.sc, sys1(v), sys2(v), v.tv, v._place, v.x ? v.x.isp : '', v.x ? v.x.ip : '', v._ref, CH[v._src.ch], v._entry ? purl(v, v._entry) : '', v._exit ? purl(v, v._exit) : '', v.nw ? 'yes' : ''].concat(other ? [v._why.join('; ')] : [], [CLS[v._cl], v._en == null ? 'not measured' : Math.round(v._en / 1000), v.m ? v.m.tabs : '', v.oc ? OUT[v.oc.k] : '', v.oc ? v.oc.b.join('; ') : '', p ? p.n : '', p ? CONF[p.c] : '', HOW[v._src.how]]);
			})); } };
	}); }
	var OPENSTEPS = {};
	function steps(v, all) {
		var items = [];
		if (v.r) items.push({ t: v.t0 - 1, cls: 'ref', html: '<span class="tm"></span>' + (v._src.ch === 'search' ? 'Search: ' : 'From: ') + link(v._ref) });
		v.p.forEach(function (p, i) {
			var next = v.p[i + 1];
			items.push({ t: p[0], cls: '', html: '<span class="tm">' + ftm(p[0]) + '</span>' + link(purl(v, p), (v.parts ? host(p[4]).replace(/^www\./, '') : '') + p[1] + (p[2] ? '?' + p[2] : '')) + (next ? '<span class="dur">' + sdur(next[0] - p[0]) + '</span>' : '') + (p[3] ? '<span class="ttl">' + esc(p[3]) + '</span>' : '') });
		});
		v._clicks.forEach(function (c) { items.push({ t: c.t, cls: c.ty === 'download' ? 'dl' : 'ex', html: '<span class="tm">' + ftm(c.t) + '</span>' + (c.ty === 'download' ? 'Download: ' : 'Outbound link: ') + link(c.u) }); });
		v.e.forEach(function (e) { if (e[1] === 'outbound' && v._clicks.some(function (c) { return c.ty === 'outbound'; })) return; if (e[1] === 'download' && v._clicks.some(function (c) { return c.ty === 'download'; })) return; items.push({ t: e[0], cls: 'ev', html: '<span class="tm">' + ftm(e[0]) + '</span>' + esc(evText(e) || 'Event: ' + e[1]) }); });
		items.forEach(function (i) { if (v.rp && i.cls !== 'ref') i.html += '<button class="cbv-at" data-replay="' + esc(v.id) + '" data-at="' + i.t + '" title="Play the recording from here" aria-label="Play the recording from here">▶</button>'; });
		items.sort(function (a, b) { return a.t - b.t; });
		var fold = !all && !OPENSTEPS[v.id] && items.length > 12;
		return '<ol class="cbv-steps">' + items.map(function (i, n) { return '<li class="' + i.cls + (fold && n >= 10 ? ' more' : '') + '">' + i.html + '</li>'; }).join('') + '</ol>' +
			(fold ? '<button class="cbv-more" data-more="' + esc(v.id) + '">Show all ' + items.length + ' steps ▾</button>' : '');
	}
	VIEWS.paths = activityView('Visitor Paths', 'Each session’s pages in order, with the time spent on each. <span style="color:var(--green)">Green</span> = where they came from, <span style="color:var(--brown)">brown</span> = downloads, <span style="color:var(--purple)">purple</span> = outbound links.', function (vs) {
		var list = pageSlice(vs);
		return { sub: nf(vs.length) + ' sessions',
			html: list.map(function (v) {
				return '<div class="cbv-path" data-vid="' + esc(v.id) + '"><div class="ph">' + (showChip(v) ? siteChip(v) : '') + '<b>' + esc(fds(v.t0)) + '</b><span>' + visitorCell(v) + '</span><span>' + nf(v.n) + ' page' + (v.n === 1 ? '' : 's') + (v.n > 1 ? ' · ' + esc(sdur(v._len)) : '') + '</span>' + convBadges(v) + (v.rp ? '<button class="cbv-badge rp" data-replay="' + esc(v.id) + '">▶ Replay</button>' : '') + '</div>' + steps(v) + '</div>';
			}).join('') + (list.length ? '' : '<div class="cbv-empty">No visitors match.</div>') + pager(vs.length),
			csv: function () { var rows = [['Session start', 'Site', 'Location', 'Step time', 'Type', 'URL', 'Title']]; vs.forEach(function (v) { if (v.r) rows.push([fdt(v.t0), v.s, v._place, '', 'referrer', v._ref, '']); v.p.forEach(function (p) { rows.push([fdt(v.t0), v.s, v._place, fdt(p[0]), 'page', purl(v, p), p[3]]); }); v._clicks.forEach(function (c) { rows.push([fdt(v.t0), v.s, v._place, fdt(c.t), c.ty, c.u, '']); }); }); return rows; } };
	});
	VIEWS.pageviews = activityView('Page View Activity', '', function (vs) {
		var flat = [];
		vs.forEach(function (v) { v.p.forEach(function (p, i) { flat.push([p, v, i]); }); });
		flat.sort(function (a, b) { return b[0][0] - a[0][0]; });
		var list = pageSlice(flat);
		return { sub: nf(flat.length) + ' page views · newest first',
			html: fullTable(['Time', 'Page', 'Visitor', 'Referrer'], list.map(function (x) { var p = x[0], v = x[1]; return [esc(fds(p[0])) + (st.site === 'all' ? ' <span class="cbv-site">' + esc(shortSite(v.s)) + '</span>' : ''), (p[3] ? '<span class="pt">' + esc(p[3]) + '</span> ' : '') + pageA(v, p, p[1] + (p[2] ? '?' + p[2] : '')), visitorCell(v), x[2] === 0 && v.r ? link(v._ref, v._src.name || v._ref) : '<span class="mut nw">' + (x[2] === 0 ? '(No referring link)' : 'next page') + '</span>']; }), { num: false, resp: true, empty: 'No page views match.' }) + pager(flat.length),
			csv: function () { return [['Time', 'Site', 'URL', 'Title', 'Location', 'Device', 'Referrer']].concat(flat.map(function (x) { return [fdt(x[0][0]), x[1].s, purl(x[1], x[0]), x[0][3], x[1]._place, sys2(x[1]), x[2] === 0 ? x[1]._ref : '']; })); } };
	});
	VIEWS.kwactivity = activityView('Keyword Activity', 'Search words people used to find us — only when the search engine passes them (Google hides almost all; Bing/DuckDuckGo/Yahoo and tagged ads sometimes pass them).', function (vs) {
		var list0 = vs.filter(function (v) { return v._src.kw; }), list = pageSlice(list0);
		return { sub: nf(list0.length) + ' sessions with search words',
			html: fullTable(['Time', 'Keyword', 'Engine', 'Landing page', 'Visitor'], list.map(function (v) { return [esc(fds(v.t0)), '<b>' + esc(v._src.kw) + '</b>', esc(v._src.name), v._entry ? pageA(v, v._entry, v._entry[1]) : '', visitorCell(v)]; }), { num: false, resp: true, empty: 'No search words on this day — normal: Google hides them. The real Google searches are under Traffic Sources → Keywords.' }) + pager(list0.length),
			csv: function () { return [['Time', 'Keyword', 'Engine', 'Landing page', 'Location']].concat(list0.map(function (v) { return [fdt(v.t0), v._src.kw, v._src.name, v._entry ? purl(v, v._entry) : '', v._place]; })); } };
	});
	VIEWS.camefrom = activityView('Referral Activity', 'Sessions that arrived from another website, a search engine, social media or an AI assistant.', function (vs) {
		var list0 = vs.filter(function (v) { return v.r; }), list = pageSlice(list0);
		return { sub: nf(list0.length) + ' sessions from other sites',
			html: fullTable(['Time', 'Came from', 'Landing page', 'Visitor'], list.map(function (v) { return [esc(fds(v.t0)) + (st.site === 'all' ? ' <span class="cbv-site">' + esc(shortSite(v.s)) + '</span>' : ''), '<b>' + esc(CH[v._src.ch]) + '</b> · ' + esc(v._src.name) + ' ' + link(v._ref, v._ref.replace(/^https?:\/\/(www\.)?/, ''), 'url'), v._entry ? pageA(v, v._entry, v._entry[1]) : '', visitorCell(v)]; }), { num: false, resp: true, empty: 'Nobody came from another site on this day.' }) + pager(list0.length),
			csv: function () { return [['Time', 'Site', 'Source', 'Name', 'Referring URL', 'Landing page', 'Location']].concat(list0.map(function (v) { return [fdt(v.t0), v.s, CH[v._src.ch], v._src.name, v._ref, v._entry ? purl(v, v._entry) : '', v._place]; })); } };
	});
	function clickView(ty, title, help, empty) {
		return activityView(title, help, function (vs, all) {
			var ok = {};
			vs.forEach(function (v) { ok[v.id] = v; });
			var list0 = all.clicks.filter(function (c) { return c.ty === ty && ((!st.f.length && st.sc === 'all') || ok[c.v]); }), list = pageSlice(list0);
			return { sub: nf(list0.length) + ' clicks',
				html: fullTable(['Time', ty === 'download' ? 'File' : 'Link', 'Clicked on page', 'Visitor'], list.map(function (c) { var v = all.visits.filter(function (x) { return x.id === c.v; })[0]; return [esc(fds(c.t)) + (st.site === 'all' ? ' <span class="cbv-site">' + esc(shortSite(c.s)) + '</span>' : ''), link(c.u, c.u.replace(/^https?:\/\/(www\.)?/, '')), esc(c.pg), v ? visitorCell(v) : '<span class="mut">–</span>']; }), { num: false, resp: true, empty: empty }) + pager(list0.length),
				csv: function () { return [['Time', 'Site', 'URL', 'Page']].concat(list0.map(function (c) { return [fdt(c.t), c.s, c.u, c.pg]; })); } };
		});
	}
	VIEWS.downloads = clickView('download', 'Download Activity', 'Clicks on files (PDF, Word, images, zip…).', 'No downloads on this day.');
	VIEWS.exits = clickView('outbound', 'Outbound Links', 'Clicks on links that leave the site (incl. our other sites, email and phone links).', 'No outbound clicks on this day.');
	VIEWS.map = activityView('Visitor Map', 'Circles are sized by sessions. Positions are city centres from our own GeoNames table.', function (vs) {
		var rows = count(vs, function (v) { return v._place || cname(v.cc) || null; });
		return { paged: false, sub: nf(vs.length) + ' sessions', html: '<div class="cbv-bigmap" data-mapbox></div><div style="margin-top:14px">' + topTable(rows, vs.length, { h: 'Place', c: 'Sessions', gd: 'place', go: dayR() }) + '</div>',
			after: function (m) { drawMap($('[data-mapbox]', m), vs); }, csv: function () { return [['Place', 'Sessions']].concat(rows); } };
	});
	VIEWS.ip = function () {
		var ip = st.q.ip || '';
		var form = '<form class="cbv-tools" id="cbv-ipf"><input class="cbv-in" name="ip" value="' + esc(ip) + '" placeholder="IP address, e.g. 203.0.113.25" style="min-width:240px" autocapitalize="none" spellcheck="false"><button class="cbv-btn pri">Look up</button></form>';
		after(function (m) { $('#cbv-ipf', m).addEventListener('submit', function (e) { e.preventDefault(); go('ip', { ip: this.ip.value.trim() }); }); });
		if (!ip) return head('Look Up an IP Address', 'Network from our own IP database (iptoasn.com, refreshed weekly) and every visit we recorded from that address.') + '<div class="cbv-body-in">' + form + '</div>';
		return api('ip?ip=' + encodeURIComponent(ip)).then(function (j) {
			return head('Look Up an IP Address', '') + '<div class="cbv-body-in">' + form +
				'<dl class="cbv-kv" style="margin:16px 0"><dt>IP</dt><dd>' + esc(j.ip) + '</dd><dt>ISP</dt><dd>' + esc(j.isp || 'Unknown') + (j.asn ? ' <span class="mut">(AS' + j.asn + ')</span>' : '') + '</dd><dt>Registered in</dt><dd>' + (j.cc ? '<span class="cbv-flag">' + flag(j.cc) + '</span>' + esc(cname(j.cc)) : '–') + '</dd></dl>' +
				'<h3 class="cbv-h">Visits from this IP (' + j.rows.length + ')</h3>' +
				fullTable(['Last seen', 'Site', 'Device', 'Pages loaded', ''], j.rows.map(function (r) { return [esc(fds(r.updated)), esc(shortSite(r.site)), esc([r.browser, r.os, r.model].filter(Boolean).join(' · ')), nf(r.hits), '<a href="' + esc(href('visitor', { s: r.site, sid: r.sess, vid: r.vid, v: r.visit })) + '">Visitor Profile ›</a>']; }), { num: false, resp: true, empty: 'No visits recorded from this IP.' }) + '</div>';
		});
	};

	/* ---------- Bots ---------- */
	VIEWS.bots = function () {
		var d = rangeDays();
		return Promise.all([api('bots?site=' + st.site + '&from=' + d[0] + '&to=' + d[1]), loadRange()]).then(function (r) {
			var b = r[0], pv = pvOf(scoped(r[1].visits, 'human'));
			var bl = Object.keys(b.bots).map(function (k) { return [k, b.bots[k]]; });
			var sl = Object.keys(b.sites).map(function (k) { return [shortSite(k), b.sites[k]]; }).sort(function (x, y) { return y[1] - x[1]; });
			var VN = { yes: 'Verified', no: 'Not from there', mixed: 'Some verified, some not', hidden: 'Cannot be verified here', unknown: 'Not checked yet', none: 'No way to check' };
			var codes = function (i) { var o = [0, 0, 0, 0], c = i.codes || {}; Object.keys(c).forEach(function (k) { var x = { 2: 0, 3: 1, 4: 2, 5: 3 }[String(k).charAt(0)]; if (x != null) o[x] += c[k]; }); return o; };
			var kl = Object.keys(b.kinds || {}).map(function (k) { return [(b.kind_names || {})[k] || k, b.kinds[k]]; }), bad = Object.keys(b.errors || {}).map(function (k) { return [k, b.errors[k]]; });
			bl.sort(function (x, y) { return y[1] - x[1]; });
			var dl = Object.keys(b.days).map(function (k) { return [wdLabel(k), b.days[k]]; });
			var pl = Object.keys(b.pages).map(function (k) { return [k, b.pages[k]]; });
			after(function (m) { onExport(m, function () { csv('bots-' + st.site + '-' + d.join('-'), [['Bot', 'Kind', 'Hits', 'Verified', 'Last seen', 'Answered well', 'Moved', 'Not found or refused', 'Our error']].concat(bl.map(function (x) { var i = (b.info || {})[x[0]] || {}, c = codes(i); return [x[0], (b.kind_names || {})[i.k] || '', x[1], VN[i.v] || '', i.last ? fdt(i.last * 1000) : ''].concat(c); })).concat([[], ['Error address', 'Hits']], bad)); }); });
			return head('Bots · ' + siteName(), esc(rangeLabel()) + '', rangeSel() + exportBtn(), 'The recorder ignores crawlers, so WordPress counts them when they ask for a page of this website. ' + esc(b.note || '')) +
				'<div class="cbv-body-in">' +
				'<div class="cbv-tiles">' + [['Bot hits', nf(b.total)], ['Human page views', nf(pv)], ['Share that is bots', pct(b.total, b.total + pv)], ['Different bots', nf(bl.length)]].map(function (x) { return '<div class="cbv-tile"><small>' + x[0] + '</small><b>' + x[1] + '</b></div>'; }).join('') + '</div>' +
				'<div class="cbv-grid2"><section class="cbv-card"><header><h3>By bot</h3></header><div class="inner">' + topTable(bl, b.total, { h: 'Bot', c: 'Hits', limit: 15 }) + '</div></section>' +
				'<div>' + (kl.length ? '<section class="cbv-card" style="margin-bottom:10px"><header><h3>By kind</h3></header><div class="inner">' + topTable(kl, b.total, { h: 'Kind', c: 'Hits' }) + '</div></section>' : '') + '<section class="cbv-card"><header><h3>By site</h3></header><div class="inner">' + topTable(sl, b.total, { h: 'Site', c: 'Hits' }) + '</div></section>' +
				'<section class="cbv-card" style="margin-top:10px"><header><h3>By day</h3></header><div class="inner">' + topTable(dl, b.total, { h: 'Day', c: 'Hits' }) + '</div></section></div></div>' +
				(b.info ? '<section class="cbv-card" style="margin-top:10px"><header><h3>Every bot</h3></header><div class="inner"><p class="mut" style="margin-top:0">Verified = the address really belongs to the company it names. “Cannot be verified here” only means that the log holds no address to check; it does not mean the bot is false.</p>' + fullTable(['Bot', 'Kind', 'Hits', 'Verified', 'Last seen', 'Answered', 'Moved', 'Not found or refused', 'Our error', 'Pages'], bl.map(function (x) { var i = b.info[x[0]] || {}, c = codes(i), pg = Object.keys(i.pages || {}); return ['<b>' + esc(x[0]) + '</b>', esc((b.kind_names || {})[i.k] || '–'), nf(x[1]), esc(VN[i.v] || '–'), i.last ? esc(fdm(i.last * 1000)) : '–'].concat(c[0] + c[1] + c[2] + c[3] ? c.map(nf) : ['–', '–', '–', '–'], [pg.length ? '<details><summary>' + pg.length + '</summary>' + pg.map(function (p) { return '<div>' + esc(p) + ' <span class="mut">' + nf(i.pages[p]) + '</span></div>'; }).join('') + '</details>' : '–']); })) + '</div></section>' : '') +
				(bad.length ? '<section class="cbv-card" style="margin-top:10px"><header><h3>Addresses that gave bots an error</h3></header><div class="inner">' + topTable(bad, b.total, { h: 'Site + page', c: 'Hits', limit: 30 }) + '</div></section>' : '') +
				'<section class="cbv-card" style="margin-top:10px"><header><h3>Pages crawled most</h3></header><div class="inner">' + topTable(pl, b.total, { h: 'Site + page', c: 'Hits', limit: 50 }) + '</div></section></div>';
		});
	};

	/* ---------- Labels ---------- */
	function labelDialog(v, after2) {
		if (!v) return;
		var cur = v._lbl || '', curId = v.lb && LABELS[v.lb] ? v.lb : '';
		var alertOn = curId && LABELS[curId].a, hideOn = curId && LABELS[curId].h;
		dialog('<h3>Label or hide this visitor</h3><p class="mut" style="margin:0 0 6px;font-size:13px">' + esc(v._place || '') + ' · ' + esc(sys2(v)) + (v.x && v.x.ip ? ' · ' + esc(v.x.ip) : '') + '</p>' +
			'<label for="lb-n">Label</label><input class="cbv-in" id="lb-n" maxlength="60" value="' + esc(cur) + '" placeholder="e.g. Sarah" list="lb-list"><datalist id="lb-list">' + Object.keys(LABELS).map(function (id) { return '<option value="' + esc(LABELS[id].n) + '">'; }).join('') + '</datalist>' +
			'<label class="chk"><input type="checkbox" id="lb-a"' + (alertOn ? ' checked' : '') + '> Email me when this visitor comes back</label>' +
			'<p class="mut" style="margin:2px 0 6px;font-size:12.5px">How often, and by email or notification: in the Visitor Profile, under Your notes.</p>' +
			'<label class="chk"><input type="checkbox" id="lb-h"' + (hideOn ? ' checked' : '') + '> Hide this visitor from the lists and reports</label>' +
			(v.x && v.x.vid ? '' : '<p class="mut" style="font-size:12.5px">This visit has no visitor id yet (older visit or storage blocked), so the label follows ' + (v.x && v.x.ip ? 'the IP + device' : 'this session (this month only)') + '.</p>') +
			'<div class="acts">' + (curId ? '<button class="cbv-btn" id="lb-del" style="margin-right:auto">Delete label</button>' : '') + '<button class="cbv-btn" data-close>Cancel</button><button class="cbv-btn pri" id="lb-ok">Save</button></div>', function (box, close) {
			var inp = box.querySelector('#lb-n'); inp.focus(); inp.select();
			function save() {
				var n = inp.value.trim(); if (!n) { inp.focus(); return; }
				api('label', { method: 'POST', body: { op: 'save', id: curId && n.toLowerCase() === cur.toLowerCase() ? curId : '', name: n, alert: box.querySelector('#lb-a').checked, hide: box.querySelector('#lb-h').checked, visit: { s: v.s, sid: v.sid, vid: v.x ? v.x.vid : '', ip: v.x ? v.x.ip : '', md: v.x ? v.x.md : '', br: v.x ? v.x.br : '' } } })
					.then(function () { var h = box.querySelector('#lb-h').checked; close(); dropSaved(); toast(h ? '“' + n + '” is hidden. Bring it back under Visitor Labels.' : 'Label saved'); after2 ? after2() : render(); }).catch(function (e) { toast(e.message); });
			}
			box.querySelector('#lb-ok').addEventListener('click', save);
			inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') save(); });
			var del = box.querySelector('#lb-del');
			if (del) del.addEventListener('click', function () { if (!confirm('Delete the label “' + cur + '”? (It is removed from every visit.)')) return; api('label', { method: 'POST', body: { op: 'delete', id: curId } }).then(function () { close(); dropSaved(); after2 ? after2() : render(); }); });
		});
	}
	VIEWS.labels = function () {
		return api('visits?site=all&last24=1').then(function (j) {
			LABELS = j.labels || {};
			return Promise.all([api('labels').catch(function () { return { labels: [] }; }), api('settings').catch(function () { return {}; })]);
		}).then(function (r) {
			var j = r[0], S = r[1], ips = S.hide_ips || [], mine = S.my_ip || '', mineHidden = mine && ips.indexOf(mine) >= 0;
			var rows = (j.labels || []);
			var ipPost = function (op, ip) { api('settings', { method: 'POST', body: { op: op, ip: ip } }).then(function (x) { setHide(x.hide_ips); toast(op === 'hide_ip' ? ip + ' is now hidden' : ip + ' is shown again'); render(); }).catch(function (e) { toast(e.message || 'That is not an IP address'); }); };
			after(function (m) {
				m.addEventListener('click', function (e) {
					var ib = e.target.closest('[data-hip],[data-uip],#hip-add');
					if (ib) { if (ib.dataset.hip) ipPost('hide_ip', ib.dataset.hip); else if (ib.dataset.uip) ipPost('unhide_ip', ib.dataset.uip); else { var nv = $('#hip-new', m).value.trim(); if (nv) ipPost('hide_ip', nv); } return; }
					var b = e.target.closest('[data-lop]'); if (!b) return;
					var id = b.dataset.id, op = b.dataset.lop;
					if (op === 'rename') { var n = prompt('New name', b.dataset.n); if (!n) return; api('label', { method: 'POST', body: { op: 'rename', id: id, name: n } }).then(function () { dropSaved(); render(); }); }
					if (op === 'delete') { if (!confirm('Delete this label?')) return; api('label', { method: 'POST', body: { op: 'delete', id: id } }).then(function () { dropSaved(); render(); }); }
					if (op === 'hide') api('label', { method: 'POST', body: { op: 'hide', id: id, on: b.dataset.on !== '1' } }).then(function () { dropSaved(); toast(b.dataset.on === '1' ? 'Shown again' : 'Hidden from the lists and reports'); render(); });
					if (op === 'alert') api('label', { method: 'POST', body: { op: 'alert', id: id, on: b.dataset.on !== '1' } }).then(function () { render(); });
				});
			});
			return head('Visitor Labels', 'Click the tag icon next to an IP on Visitor Activity to name a visitor, hide them, or both. A label follows the visitor on later visits (by our visitor id, or the same IP + device).') +
				'<div class="cbv-body-in"><div class="cbv-panel">' + fullTable(['Label', 'Profile', 'Alert when back', 'Hidden', ''], rows.map(function (l) {
					return ['<b>' + esc(l.n) + '</b>', l.ref && l.ref.site ? '<a href="' + esc(href('visitor', { s: l.ref.site, sid: l.ref.sid, vid: l.ref.vid })) + '">' + esc(shortSite(l.ref.site)) + ' ›</a>' : '<span class="mut">–</span>',
						'<button class="cbv-btn" data-lop="alert" data-id="' + esc(l.id) + '" data-on="' + (l.a ? 1 : 0) + '">' + (l.a ? 'On' : 'Off') + '</button>',
						'<button class="cbv-btn' + (l.h ? ' pri' : '') + '" data-lop="hide" data-id="' + esc(l.id) + '" data-on="' + (l.h ? 1 : 0) + '" title="' + (l.h ? 'Hidden from the lists and reports. Click to show again.' : 'Click to hide this visitor from the lists and reports.') + '">' + (l.h ? ic('eyeoff') + 'Hidden' : 'Hide') + '</button>',
						'<button class="cbv-btn" data-lop="rename" data-id="' + esc(l.id) + '" data-n="' + esc(l.n) + '">Rename</button> <button class="cbv-btn" data-lop="delete" data-id="' + esc(l.id) + '">Delete</button> <a class="cbv-btn" href="' + esc(href('activity', { site: 'all', day: 'last24', f: JSON.stringify([{ k: 'label', op: 'is', v: l.n }]) })) + '">Show visits</a>'];
				}), { num: false, resp: true, empty: 'No labels yet. Open Visitor Activity and click the tag icon next to an IP address.' }) + '</div>' +
				'<p class="mut cbv-foot">Hidden visitors are left out of every list and report here, for everyone who signs in. The Projects page totals still count them. “Last seen” still opens a hidden visitor’s visits.</p></div>';
		});
	};

	/* ---------- Magnify ---------- */

	function logShare(vs, selId, lbl, q) {
		var sel = selId ? vs.filter(function (v) { return v.id === selId; })[0] : null, last = vs[vs.length - 1], S = { tok: '', url: '', busy: false };
		function key(one) { return [q.s || '', q.sid || '', q.vid || '', one ? sel.id : 'all'].join('|'); }
		function build(one, withIp, withLbl) {
			var list = one ? [sel] : vs;
			return { site: shortSite(last.s), label: withLbl ? lbl : '', total: vs.length,
				who: one ? [] : [['First seen', fds(vs[0].t0)], ['Last seen', fds(last.t1)], ['Sessions', nf(vs.length) + ' (' + nf(vs.reduce(function (a, v) { return a + v.n; }, 0)) + ' page views)']],
				ses: list.map(function (v) {
					var st2 = [];
					if (v.r) st2.push({ k: 'ref', t: v.t0 - 1, x: v._ref, u: v._ref });
					v.p.forEach(function (p, i) { var nx = v.p[i + 1]; st2.push({ k: '', t: p[0], x: (v.parts ? host(p[4]).replace(/^www\./, '') : '') + p[1] + (p[2] ? '?' + p[2] : ''), u: purl(v, p), d: nx ? sdur(nx[0] - p[0]) : '', tt: p[3] || '' }); });
					v._clicks.forEach(function (c) { st2.push({ k: c.ty === 'download' ? 'dl' : 'ex', t: c.t, x: c.u, u: c.u }); });
					v.e.forEach(function (e) { if ((e[1] === 'outbound' || e[1] === 'download') && v._clicks.some(function (c) { return c.ty === e[1]; })) return; st2.push({ k: 'ev', t: e[0], x: evText(e) || e[1] }); });
					st2.sort(function (a, b) { return a.t - b.t; });
					return { no: v._no, t0: v.t0, t1: v.t1, n: v.n, len: v.n > 1 ? dur(v._len) : '', src: CH[v._src.ch] + (v._src.name ? ' · ' + v._src.name : ''), place: v._place || '', cc: v.cc || '', sys: sys1(v) + ' · ' + sys2(v) + (v.sc ? ' · ' + v.sc : ''),
						ip: withIp && v.x && v.x.ip ? (v.x.isp ? v.x.isp + ' ' : '') + '(' + v.x.ip + ')' : '', st: st2 };
				}) };
		}
		dialog('<h3>Share this visitor’s log</h3><div data-body></div>', function (box, close) {
			var body = box.querySelector('[data-body]'), one = !!sel;
			function draw() {
				body.innerHTML = S.url
					? '<p class="mut" style="margin:0 0 8px;font-size:13px">Anyone with this link can read this log without signing in. It is a copy made when the link was created and stays until you stop sharing.' + opensLine(S.op) + '</p>' +
						'<input class="cbv-in" readonly value="' + esc(S.url) + '" aria-label="Link to this log">' +
						'<div class="acts"><button class="cbv-btn" data-ls="stop" style="margin-right:auto">Stop sharing</button>' + (navigator.share ? '<button class="cbv-btn" data-ls="send">Share…</button>' : '') + '<button class="cbv-btn pri" data-ls="copy">Copy link</button></div>'
					: (sel && vs.length > 1 ? '<label class="chk"><input type="radio" name="ls-w" value="one"' + (one ? ' checked' : '') + '> Session #' + sel._no + ' only (' + esc(fdm(sel.t0)) + ')</label><label class="chk"><input type="radio" name="ls-w" value="all"' + (one ? '' : ' checked') + '> All ' + vs.length + ' sessions</label>' : '<p class="mut" style="margin:0;font-size:13px">' + (vs.length > 1 ? 'All ' + vs.length + ' sessions of this visitor.' : 'This visitor’s session.') + '</p>') +
						'<label class="chk" style="margin-top:14px"><input type="checkbox" id="ls-ip"> Show the IP address and provider</label>' +
						(lbl ? '<label class="chk"><input type="checkbox" id="ls-lb"> Show the label “' + esc(lbl) + '”</label>' : '') +
						'<p class="mut" style="font-size:12.5px;margin:12px 0 0">The link shows the pages seen with their times, where the visitor came from, the place and the device.</p>' +
						'<div class="acts"><button class="cbv-btn" data-close>Cancel</button><button class="cbv-btn pri" data-ls="link"' + (S.busy ? ' disabled' : '') + '>Make a link</button></div>';
			}
			function copy() { try { navigator.clipboard.writeText(S.url).then(function () { toast('Link copied'); }, pick); } catch (e) { pick(); } }
			function pick() { var i = body.querySelector('input.cbv-in'); if (i) { i.focus(); i.select(); } }
			function peek() { api('logshare', { method: 'POST', body: { want: 'peek', key: key(one) } }).then(function (r) { if (!document.body.contains(box)) return; S.tok = r.token || ''; S.url = r.url || ''; S.op = r.opens || null; if (S.url) draw(); }).catch(function () {}); }
			box.addEventListener('change', function (e) { if (e.target.name === 'ls-w') { one = e.target.value === 'one'; peek(); } });
			box.addEventListener('click', function (e) {
				var t = e.target.closest('[data-ls]'), k = t && t.dataset.ls;
				if (!k) { if (e.target.tagName === 'INPUT' && e.target.readOnly) e.target.select(); if (e.target.closest('[data-opens]')) close(); return; }
				if (k === 'link' && !S.busy) {
					var ip = box.querySelector('#ls-ip').checked, lb = box.querySelector('#ls-lb'); S.busy = true;
					api('logshare', { method: 'POST', body: { want: 'link', key: key(one), log: build(one, ip, !!(lb && lb.checked)) } }).then(function (r) { S.busy = false; S.tok = r.token; S.url = r.url; S.op = r.opens || null; draw(); copy(); }).catch(function (e2) { S.busy = false; toast(e2.message || 'That did not work.'); });
				} else if (k === 'copy') copy();
				else if (k === 'send') navigator.share({ title: 'Visitor log', url: S.url }).catch(function () {});
				else if (k === 'stop') api('logunshare', { method: 'POST', body: { token: S.tok } }).then(function () { S.tok = ''; S.url = ''; draw(); toast('The link no longer works'); }).catch(function (e2) { toast(e2.message); });
			});
			draw(); peek();
		});
	}
	VIEWS.visitor = function () {
		var q = st.q;
		return api('visitor?site=' + encodeURIComponent(q.s || '') + '&sid=' + encodeURIComponent(q.sid || '') + '&vid=' + encodeURIComponent(q.vid || '')).then(function (j) {
			LABELS = j.labels || {};
			var d = prep({ visits: j.visits, clicks: j.clicks, labels: j.labels });
			var vs = d.visits.slice().sort(function (a, b) { return a.t0 - b.t0; });
			vs.forEach(function (v, i) { v._no = i + 1; VIS[v.id] = v; });
			if (!vs.length) return head('Visitor Profile', '') + '<div class="cbv-body-in"><div class="cbv-empty">No visits found for this visitor in the last 92 days.</div></div>';
			var last = vs[vs.length - 1], first = vs[0];
			var selId = q.v && vs.some(function (v) { return v.id === q.v; }) ? q.v : last.id;
			var lbl = vs.filter(function (v) { return v._lbl; }).map(function (v) { return v._lbl; })[0] || '';
			var x = vs.filter(function (v) { return v.x; }).map(function (v) { return v.x; }).pop() || null;
			var tot = vs.reduce(function (a, v) { return a + v.n; }, 0);
			var selOld = vs.length > 9 && vs.slice(0, vs.length - 8).some(function (v) { return v.id === selId; });
			var tabs = '<div class="cbv-sesstabs' + (selOld ? ' all' : '') + '">' + vs.slice().reverse().map(function (v, i) { return '<button data-ses="' + esc(v.id) + '" class="' + (v.id === selId ? 'on' : '') + (vs.length > 9 && i >= 8 ? ' more' : '') + '">#' + v._no + ' · ' + esc(fdm(v.t0)) + '</button>'; }).join('') +
				(vs.length > 9 ? '<button data-sesmore class="lnk">+ ' + (vs.length - 8) + ' older</button>' : '') + (vs.length > 1 ? '<button data-ses="all">All sessions</button>' : '') + '</div>';
			var ses = function (v) {
				var len = lenOf(v), extra = (v.oc ? '<dt>Outcome</dt><dd>' + esc(OUT[v.oc.k]) + (v.oc.b.length ? ': ' + esc(v.oc.b.join(', ')) : '') + (v.oc.w && v.oc.w.length ? '<br><span class="mut">' + esc(v.oc.w.join(' · ')) + '</span>' : '') + '</dd>' : '') + ((v.pu || []).length ? '<dt>Purpose</dt><dd>' + v.pu.map(function (p) { return esc(p.n) + (p.k === 'unknown' ? '' : ' <span class="mut">(' + CONF[p.c] + ' confidence' + (p.w && p.w.length ? ': ' + esc(p.w.join(' · ')) : '') + ')</span>'); }).join('<br>') + '</dd>' : '') + '<dt>Kind of visit</dt><dd>' + esc(CLS[v._cl]) + (v._why.length ? ' <span class="mut">(' + esc(v._why.join(' · ')) + ')</span>' : '') + '</dd>';
				return '<section class="cbv-card" data-sesbox="' + esc(v.id) + '"' + (v.id === selId ? '' : ' hidden') + ' style="margin-bottom:8px"><header><h3>' + (v._no ? 'Session #' + v._no : 'Earlier session') + '</h3>' + convBadges(v) + (v.rp ? '<button class="cbv-btn pri" data-replay="' + esc(v.id) + '">' + ic('play') + 'Watch replay</button>' : '') + '</header><div class="inner">' +
					'<dl class="cbv-kv" style="margin-bottom:10px"><dt>When</dt><dd>' + esc(fds(v.t0)) + ' → ' + esc(ftm(v.t1)) + '</dd><dt>Length</dt><dd>' + (len != null ? esc(dur(len)) + (v.m ? ' <span class="mut">(' + esc(sdur(v.m.en)) + ' active)</span>' : '') : '<span class="mut">not measured</span>') + ' · ' + nf(v.n) + ' page' + (v.n === 1 ? '' : 's') + (v.m && v.m.tabs > 1 ? ' · ' + v.m.tabs + ' tabs' : '') + '</dd>' +
					'<dt>Network / IP</dt><dd>' + (v.x && v.x.ip ? esc(v.x.isp || '') + ' (' + esc(v.x.ip) + ')' : '<span class="mut">not recorded</span>') + '</dd><dt>Location</dt><dd><span class="cbv-flag">' + flag(v.cc) + '</span>' + esc(v._place) + '</dd>' +
					'<dt>Source</dt><dd>' + esc(CH[v._src.ch]) + (v._src.name ? ' · ' + esc(v._src.name) : '') + '</dd><dt>Referrer</dt><dd>' + refHtml(v) + '</dd>' + extra + '</dl>' +
					'<div data-vid="' + esc(v.id) + '">' + (v.m && v.m.pages && v.m.pages.length && X.tabs ? X.tabs(v) : '') + (v.jr && v.jr.length && X.journey ? X.journey(v) : steps(v, 1)) + '</div></div></section>';
			};
			after(function (m) {
				m.querySelector('.cbv-sesstabs').addEventListener('click', function (e) {
					if (e.target.closest('[data-sesmore]')) { this.classList.add('all'); return; }
					var b = e.target.closest('[data-ses]'); if (!b) return;
					$$('.cbv-sesstabs button', m).forEach(function (x) { x.classList.toggle('on', x === b); });
					$$('[data-sesbox]', m).forEach(function (s) { s.hidden = b.dataset.ses !== 'all' && s.dataset.sesbox !== b.dataset.ses; });
				});
				var lb = m.querySelector('[data-mlabel]');
				if (lb) lb.addEventListener('click', function () { labelDialog(last, function () { render(); }); });
				var shb = m.querySelector('[data-logshare]');
				if (shb) shb.addEventListener('click', function () { var on = m.querySelector('.cbv-sesstabs button.on'); logShare(vs, on && on.dataset.ses !== 'all' ? on.dataset.ses : (vs.length === 1 ? vs[0].id : ''), lbl, q); });
				drawMap(m.querySelector('[data-mapbox]'), [last]);
				vs.forEach(function (v) { var b = m.querySelector('[data-sesbox="' + v.id + '"]'); if (b && X.wire) X.wire(b, v); });
				if (X.profile) X.profile(m, { ses: ses, vs: vs, last: last, first: first, lbl: lbl, x: x, ips: j.ips || [], key: j.key || '', note: j.note || null });
				onExport(m, function () { var rows = [['Session', 'Time', 'Type', 'URL', 'Title']]; vs.forEach(function (v) { if (v.r) rows.push([v._no, fdt(v.t0), 'referrer', v._ref, '']); v.p.forEach(function (p) { rows.push([v._no, fdt(p[0]), 'page', purl(v, p), p[3]]); }); v._clicks.forEach(function (c) { rows.push([v._no, fdt(c.t), c.ty, c.u, '']); }); }); csv('visitor-' + (lbl || last.sid.slice(0, 8)), rows); });
			});
			var ips = (j.ips || []).map(function (i) { return '<div>' + esc(i.ip) + ' <span class="mut">· ' + esc(i.isp || '') + ' · ' + esc(fdm(i.last)) + '</span> <a href="' + esc(href('ip', { ip: i.ip })) + '">lookup</a></div>'; }).join('') || '<span class="mut">not recorded</span>';
			return head(lbl ? lbl : 'Visitor Profile', esc(shortSite(last.s)) + ' · ' + nf(vs.length) + ' session' + (vs.length === 1 ? '' : 's') + ' in the last 92 days', '<a class="cbv-btn" href="' + esc(href('activity')) + '" data-back>‹ Back</a><button class="cbv-btn" data-logshare title="Share this visitor’s log with a link">' + ic('share') + 'Share</button><button class="cbv-btn pri" data-mlabel>' + ic('tag') + (lbl ? 'Edit label' : 'Label this visitor') + '</button>' + exportBtn()) +
				'<div class="cbv-body-in"><div data-memory></div><div class="cbv-mag"><div>' + tabs + vs.slice().reverse().map(ses).join('') + '</div><aside>' +
				'<div data-notes></div><div class="cbv-mapbox" data-mapbox></div><section class="cbv-card" style="margin-top:12px"><div class="inner"><dl class="cbv-kv">' +
				(lbl ? '<dt>Label</dt><dd><b>' + esc(lbl) + '</b></dd>' : '') +
				'<dt>Sessions</dt><dd>' + nf(vs.length) + ' <span class="mut">(' + nf(tot) + ' page views), last 92 days</span></dd><dt>First seen</dt><dd>' + esc(fds(first.t0)) + '</dd><dt>Last seen</dt><dd>' + esc(fds(last.t1)) + '</dd>' +
				'<dt>First source</dt><dd>' + esc(CH[first._src.ch]) + (first._src.name ? ' · ' + esc(first._src.name) : '') + (first.r ? '<br>' + link(first._ref) : '') + '</dd><dt>Latest source</dt><dd>' + esc(CH[last._src.ch]) + (last._src.name ? ' · ' + esc(last._src.name) : '') + '</dd>' +
				'<dt>Network</dt><dd>' + esc(x && x.isp || '–') + '</dd><dt>IP addresses</dt><dd>' + ips + '</dd>' +
				'<dt>Location</dt><dd><span class="cbv-flag">' + flag(last.cc) + '</span>' + esc(last._place) + '</dd>' +
				'<dt>Browser</dt><dd>' + esc(x && x.br || bname(last.b)) + '</dd><dt>OS</dt><dd>' + esc(x && x.osv || last.os) + '</dd><dt>Device</dt><dd>' + esc(sys2(last)) + ' · ' + esc(platform(last.dv)) + '</dd>' +
				'<dt>Screen</dt><dd>' + esc(last.sc) + '</dd><dt>Language</dt><dd>' + esc(last.lg) + '</dd>' +
				(x && x.vid ? '<dt>Visitor id</dt><dd class="mut" style="font-size:12px">' + esc(x.vid) + '</dd>' : '') + '</dl></div></section></aside></div></div>';
		});
	};

	function tiles(list) { return '<div class="cbv-tiles">' + list.map(function (x) { return '<div class="cbv-tile"' + (x[2] ? ' title="' + esc(x[2]) + '"' : '') + '><small>' + x[0] + '</small><b>' + x[1] + '</b></div>'; }).join('') + '</div>'; }
	function card(title, inner, right, wide) { return '<section class="cbv-card' + (wide ? ' wide' : '') + '"><header><h3>' + esc(title) + '</h3>' + (right || '') + '</header><div class="inner">' + inner + '</div></section>'; }
	function allPages(vs) { return [].concat.apply([], vs.map(function (v) { return v.p.map(function (p) { return pkey(v, p); }); })); }

	/* ---------- Realtime: the last 30 minutes, refreshed every 15 seconds ---------- */
	VIEWS.realtime = function () {
		return api('visits?site=' + st.site + '&mins=30').then(function (j) {
			var d = prep(j), now = j.now || Date.now(), vs = applyF(d.visits), mins = [], feed = [];
			LABELS = j.labels || {};
			for (var i = 0; i < 30; i++) mins.push(0);
			vs.forEach(function (v) {
				VIS[v.id] = v;
				v.p.forEach(function (p, n) { var ago = Math.floor((now - p[0]) / 60000); if (ago >= 0 && ago < 30) { mins[29 - ago]++; feed.push([p, v, n]); } });
			});
			feed.sort(function (a, b) { return b[0][0] - a[0][0]; });
			var live = vs.filter(function (v) { return now - v.t1 < 5 * 60000; });
			var mx = Math.max.apply(null, mins.concat([1])), pvs = feed.length;
			var bars = '<div class="cbv-bars" role="img" aria-label="Page views per minute, last 30 minutes">' + mins.map(function (n, i) { var ago = 29 - i; return '<i title="' + (ago ? ago + ' min ago' : 'this minute') + ': ' + n + ' page view' + (n === 1 ? '' : 's') + '"><b style="height:' + (n ? Math.max(4, n / mx * 100) : 0).toFixed(0) + '%"></b></i>'; }).join('') + '</div><div class="cbv-barx"><span>30 min ago</span><span>now</span></div>';
			var nowPages = count(live, function (v) { return v._exit ? pkey(v, v._exit) : null; });
			return head('Live Visitors', 'The last 30 minutes · updates every 15 seconds', filtersBtn() + liveBtn()) + '<div class="cbv-body-in">' +
				tiles([['Online now', nf(live.length), 'Sessions active in the last 5 minutes'], ['Visitors · 30 min', nf(visitorsOf(vs))], ['Page views · 30 min', nf(pvs)], ['Countries', nf(count(vs, function (v) { return v.cc || null; }).length)]]) +
				'<div class="cbv-grid2">' + card('Page views per minute', bars, '', 1) +
				card('On these pages now', topTable(nowPages, live.length, { h: 'Page', c: 'Visitors', limit: 10, fmt: pageFmt, empty: 'Nobody is on the site this minute.' })) +
				card('Where they came from', topTable(count(vs, function (v) { return v._src.ch === 'direct' ? CH.direct : (v._src.name || CH[v._src.ch]); }), vs.length, { h: 'Source', c: 'Sessions', limit: 10, empty: 'No visits in the last 30 minutes.' })) +
				card('Where they are', topTable(count(vs, function (v) { return v._place || null; }), vs.length, { h: 'Place', c: 'Sessions', limit: 10, empty: 'No visits in the last 30 minutes.' })) +
				card('Devices', topTable(count(vs, function (v) { return sys2(v); }), vs.length, { h: 'Device', c: 'Sessions', limit: 10, empty: 'No visits in the last 30 minutes.' })) +
				card('Page views as they happen', fullTable(['Time', 'Page', 'Visitor', 'From'], feed.slice(0, 60).map(function (x) { var p = x[0], v = x[1]; return [esc(ftm(p[0])) + (st.site === 'all' ? ' <span class="cbv-site">' + esc(shortSite(p[4] || v.s)) + '</span>' : ''), (p[3] ? '<span class="pt">' + esc(p[3]) + '</span> ' : '') + link(purl(v, p), p[1], 'url'), visitorCell(v), x[2] === 0 && v.r ? esc(v._src.name || v._src.d) : '<span class="mut nw">' + (x[2] === 0 ? 'direct' : 'next page') + '</span>']; }), { num: false, resp: true, empty: 'No page views in the last 30 minutes.' }), '', 1) +
				'</div></div>';
		});
	};

	/* ---------- Boards: saved pages of panels ---------- */
	var BOARDS = null;
	function loadBoards() { return BOARDS ? Promise.resolve(BOARDS) : api('boards').then(function (j) { BOARDS = j.boards || []; return BOARDS; }); }
	function saveBoards() { return api('boards', { method: 'POST', body: { boards: BOARDS } }).then(function (j) { BOARDS = j.boards; }).catch(function (e) { toast(e.message || 'Could not save'); }); }
	var PANELS = {
		tiles: ['Totals', function (vs) { return tiles([['Page views', nf(pvOf(vs))], ['Sessions', nf(vs.length)], ['Visitors', nf(visitorsOf(vs))], ['New visitors', nf(newOf(vs))]]); }],
		chart: ['Chart', function (vs, all, i) { return '<div class="cbv-chartbox" style="height:210px"><canvas data-bchart="' + i + '"></canvas></div>'; }],
		pages: ['Top pages', function (vs) { return topTable(count(allPages(vs), function (k) { return k; }), pvOf(vs), { h: 'Page', c: 'Views', limit: 10, fmt: pageFmt }); }],
		entry: ['Entry pages', function (vs) { return topTable(count(vs, function (v) { return v._entry ? pkey(v, v._entry) : null; }), vs.length, { h: 'Page', c: 'Sessions', limit: 10, fmt: pageFmt }); }],
		sources: ['Traffic sources', function (vs) { return topTable(count(vs, function (v) { return CH[v._src.ch]; }), vs.length, { h: 'Source', c: 'Sessions' }); }],
		referrers: ['Referrers', function (vs) { return topTable(count(vs, function (v) { return v._src.ch !== 'direct' && v._src.d ? v._src.d : null; }), vs.length, { h: 'Referrer', c: 'Sessions', limit: 10 }); }],
		utm: ['Ad source (utm_source / medium)', function (vs) { return topTable(count(vs, function (v) { var q = v._src.q; return q.utm_source || q.utm_medium ? (q.utm_source || '(none)') + ' / ' + (q.utm_medium || '(none)') : null; }), vs.length, { h: 'Source / Medium', c: 'Sessions', limit: 10, empty: 'No tagged links in this range.' }); }],
		campaigns: ['Campaigns', function (vs) { return topTable(count(vs, function (v) { var q = v._src.q; return q.utm_campaign || (q.gad_campaignid ? 'Google Ads #' + q.gad_campaignid : null); }), vs.length, { h: 'Campaign', c: 'Sessions', limit: 10, empty: 'No campaigns in this range.' }); }],
		countries: ['Countries', function (vs) { return topTable(count(vs, function (v) { return v.cc || null; }), vs.length, { h: 'Country', c: 'Sessions', limit: 10, fmt: function (k) { return '<span class="cbv-flag">' + flag(k) + '</span>' + esc(cname(k)); } }); }],
		cities: ['Cities', function (vs) { return topTable(count(vs, function (v) { return v.ct ? v.ct + (v.rg ? ', ' + rname(v.rg) : '') : null; }), vs.length, { h: 'City', c: 'Sessions', limit: 10 }); }],
		devices: ['Devices', function (vs) { return topTable(count(vs, function (v) { return platform(v.dv); }), vs.length, { h: 'Device', c: 'Sessions' }); }],
		browsers: ['Browsers', function (vs) { return topTable(count(vs, function (v) { return bname(v.b); }), vs.length, { h: 'Browser', c: 'Sessions', limit: 8 }); }],
		goals: ['Goals Reached', function (vs) { return '<table class="cbv-tbl"><thead><tr><th>Goal</th><th class="n">Sessions</th><th class="n">Rate</th></tr></thead><tbody>' + GOALS.map(function (g) { var n = vs.filter(function (v) { return v._conv.indexOf(g.id) >= 0; }).length; return '<tr><td>' + esc(g.n) + '</td><td class="n">' + nf(n) + '</td><td class="n">' + pct(n, vs.length) + '</td></tr>'; }).join('') + '</tbody></table>'; }],
		events: ['Events', function (vs) { var ev = [].concat.apply([], vs.map(function (v) { return v._evn; })); return topTable(count(ev, function (k) { return k; }), ev.length, { h: 'Event', c: 'Times', limit: 15, empty: 'No events in this range.' }); }],
		exits: ['Outbound links', function (vs, all) { var okb = {}; vs.forEach(function (v) { okb[v.id] = 1; }); var c = count(all.clicks.filter(function (c) { return c.ty === 'outbound' && okb[c.v]; }), function (c) { return c.u; }); return topTable(c, c.reduce(function (a, x) { return a + x[1]; }, 0), { h: 'Link', c: 'Clicks', limit: 10, fmt: function (k) { return link(k, k.replace(/^https?:\/\/(www\.)?/, '')); }, empty: 'No outbound clicks in this range.' }); }],
		downloads: ['Downloads', function (vs, all) { var okb = {}; vs.forEach(function (v) { okb[v.id] = 1; }); var c = count(all.clicks.filter(function (c) { return c.ty === 'download' && okb[c.v]; }), function (c) { return c.u; }); return topTable(c, c.reduce(function (a, x) { return a + x[1]; }, 0), { h: 'File', c: 'Clicks', limit: 10, fmt: function (k) { return link(k, k.replace(/^https?:\/\/(www\.)?/, '')); }, empty: 'No downloads in this range.' }); }]
	};
	function daysOf(r) { var keep = st.r; st.r = r === 'custom' ? '7d' : r; var d = rangeDays(); st.r = keep; return d; }
	VIEWS.boards = function () {
		return loadBoards().then(function (bs) {
			var b = bs.filter(function (x) { return x.id === st.q.b; })[0] || bs[0], edit = st.q.edit === '1';
			var pick = '<select class="cbv-sel" data-bpick aria-label="Dashboard">' + bs.map(function (x) { return '<option value="' + esc(x.id) + '"' + (b && x.id === b.id ? ' selected' : '') + '>' + esc(x.n) + '</option>'; }).join('') + '</select>';
			var bind = function (cds) {
				after(function (main) {
					(cds || []).forEach(function (cd, i) { var c = $('[data-bchart="' + i + '"]', main); if (c && cd) drawChart(c, cd); });
					var sel = $('[data-bpick]', main); if (sel) sel.addEventListener('change', function () { go('boards', { b: this.value, f: '' }); });
					var br = $('[data-brange]', main); if (br) br.addEventListener('change', function () { b.r = this.value; saveBoards().then(function () { render(); }); });
					main.addEventListener('click', function (e) {
						var x = e.target.closest('[data-bop]'); if (!x) return;
						var op = x.dataset.bop, i = +x.dataset.i;
						if (op === 'edit') return go('boards', { b: b.id, edit: edit ? '' : '1' });
						if (op === 'new') { var n = prompt('Name for the new dashboard', 'New dashboard'); if (!n) return; var nb = { id: 'b' + Date.now().toString(36), n: n.trim().slice(0, 60), r: '7d', p: [{ t: 'tiles', s: 'all', w: 2 }, { t: 'chart', s: 'all', w: 2 }] }; BOARDS.push(nb); return saveBoards().then(function () { go('boards', { b: nb.id, edit: '1' }); }); }
						if (!b) return;
						if (op === 'rename') { var n2 = prompt('Dashboard name', b.n); if (!n2) return; b.n = n2.trim().slice(0, 60); }
						else if (op === 'delete') { if (!confirm('Delete the dashboard “' + b.n + '”?')) return; BOARDS = BOARDS.filter(function (y) { return y !== b; }); return saveBoards().then(function () { go('boards', { b: '', edit: '' }); }); }
						else if (op === 'add') return panelDialog(b);
						else if (op === 'del') b.p.splice(i, 1);
						else if (op === 'up' && i > 0) b.p.splice(i - 1, 0, b.p.splice(i, 1)[0]);
						else if (op === 'down' && i < b.p.length - 1) b.p.splice(i + 1, 0, b.p.splice(i, 1)[0]);
						else if (op === 'wide') b.p[i].w = b.p[i].w === 2 ? 1 : 2;
						else return;
						saveBoards().then(function () { render(); });
					});
				});
			};
			if (!b) { bind(); return head('Custom Dashboards', 'A dashboard is a page of panels you choose.', '<button class="cbv-btn pri" data-bop="new">New dashboard</button>') + '<div class="cbv-body-in"><div class="cbv-empty">No dashboards yet. Press New dashboard to start one.</div></div>'; }
			var d = daysOf(b.r), sites = {};
			b.p.forEach(function (p) { sites[SITES[p.s] ? p.s : 'all'] = 1; });
			var keys = Object.keys(sites);
			return Promise.all(keys.map(function (k) { return load({ site: k, from: d[0], to: d[1] }); })).then(function (res) {
				var data = {}; keys.forEach(function (k, i) { data[k] = res[i]; });
				var cds = [];
				var cards = b.p.map(function (p, i) {
					var P = PANELS[p.t]; if (!P) return '';
					var sk = SITES[p.s] ? p.s : 'all', all = data[sk], vs = scoped(all.visits);
					if (p.t === 'chart') cds[i] = chartData(vs, d[0], d[1]);
					var ctl = edit ? '<span class="cbv-bctl"><button data-bop="up" data-i="' + i + '" title="Move up" aria-label="Move up">↑</button><button data-bop="down" data-i="' + i + '" title="Move down" aria-label="Move down">↓</button><button data-bop="wide" data-i="' + i + '" title="Full width or half">⇔</button><button data-bop="del" data-i="' + i + '" title="Remove this panel" aria-label="Remove">✕</button></span>' : '<a href="' + esc(href('summary', { site: sk, f: '' })) + '">' + esc(sk === 'all' ? 'All sites' : SITES[sk].name) + ' ›</a>';
					return card(P[0] + (edit ? ' · ' + (sk === 'all' ? 'All sites' : SITES[sk].name) : ''), P[1](vs, all, i), ctl, p.w === 2);
				}).join('');
				bind(cds);
				var rs = '<select class="cbv-sel" data-brange aria-label="Date range">' + RANGES.filter(function (x) { return x[0] !== 'custom'; }).map(function (x) { return '<option value="' + x[0] + '"' + (b.r === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select>';
				return head(b.n, esc(d[0] === d[1] ? wdLabel(d[0]) : dayLabel(d[0]) + ' – ' + dayLabel(d[1])), pick + rs + (edit ? '<button class="cbv-btn pri" data-bop="add">Add panel</button><button class="cbv-btn" data-bop="rename">Rename</button><button class="cbv-btn" data-bop="delete">Delete dashboard</button><button class="cbv-btn" data-bop="edit">Done</button>' : '<button class="cbv-btn" data-bop="edit">Edit dashboard</button><button class="cbv-btn" data-bop="new">New dashboard</button>')) +
					'<div class="cbv-body-in"><div class="cbv-grid2 cbv-board" style="margin-top:0">' + (cards || '<div class="cbv-empty">This dashboard is empty. Press Edit dashboard, then Add panel.</div>') + '</div></div>';
			});
		});
	};
	function panelDialog(b) {
		dialog('<h3>Add a panel</h3><label>What it shows</label><select class="cbv-sel" id="pn-t">' + Object.keys(PANELS).map(function (k) { return '<option value="' + k + '">' + esc(PANELS[k][0]) + '</option>'; }).join('') + '</select>' +
			'<label>Site</label><select class="cbv-sel" id="pn-s"><option value="all">All sites</option>' + C.sites.map(function (s) { return '<option value="' + s.k + '">' + esc(s.name) + '</option>'; }).join('') + '</select>' +
			'<label class="chk"><input type="checkbox" id="pn-w"> Full width</label><div class="acts"><button class="cbv-btn" data-close>Cancel</button><button class="cbv-btn pri" id="pn-ok">Add</button></div>', function (box, close) {
			box.querySelector('#pn-ok').addEventListener('click', function () { b.p.push({ t: box.querySelector('#pn-t').value, s: box.querySelector('#pn-s').value, w: box.querySelector('#pn-w').checked ? 2 : 1 }); close(); saveBoards().then(function () { render(); }); });
		});
	}

	/* ---------- Links (short links that count clicks) and Pixels (invisible images that count views) ---------- */
	function copyBtn(text) { return '<button class="cbv-btn" data-copy="' + esc(text) + '">Copy</button>'; }
	function dtl(t) { if (!t) return ''; var p = parts(t * 1000), z = function (x) { return ('0' + x).slice(-2); }; return ymd(t * 1000) + 'T' + z(+p.hour % 24) + ':' + z(p.minute); } // the website's own time, as the server reads it
	function linkDialog(kind, cur) {
		var L = kind === 'l', c = cur || {};
		var fl = function (id, n, v, ph, more) { return '<label for="' + id + '">' + n + '</label><input class="cbv-in" id="' + id + '" value="' + esc(v || '') + '" placeholder="' + esc(ph || '') + '" ' + (more || '') + '>'; };
		dialog('<h3>' + (cur ? 'Edit ' : 'New ') + (L ? 'link' : 'pixel') + '</h3>' + fl('lk-n', 'Name', c.name, L ? 'e.g. Chanukah flyer QR code' : 'e.g. December newsletter', 'maxlength="120"') +
			(L ? fl('lk-u', 'Goes to', c.url, 'https://…', 'autocapitalize="none" spellcheck="false"') + '<div class="row"><div>' + fl('lk-c', 'Campaign', c.camp, 'e.g. Chanukah 5787', 'maxlength="80"') + '</div><div>' + fl('lk-p', 'Where it is put', c.place, 'e.g. flyer, email, Instagram', 'maxlength="80"') + '</div></div>' : '') +
			fl('lk-s', 'Short name <span class="mut" style="font-weight:400">(optional: letters, numbers, dashes)</span>', c.slug, 'made for you if left empty', 'maxlength="40" autocapitalize="none" spellcheck="false"') +
			(L ? '<details class="cbv-more"' + (c.t_from || c.t_to || c.alt ? ' open' : '') + '><summary>Start and end, campaign in the address</summary><div class="row"><div>' + fl('lk-f', 'Works from', dtl(c.t_from), '', 'type="datetime-local"') + '</div><div>' + fl('lk-t', 'Until', dtl(c.t_to), '', 'type="datetime-local"') + '</div></div>' + fl('lk-a', 'Before and after, send people to', c.alt, 'https://… (empty = the website’s home page)', 'autocapitalize="none"') + '<label class="chk"><input type="checkbox" id="lk-m"' + (!cur || c.utm ? ' checked' : '') + '> Add the campaign to the address (utm tags), so visits and gifts can be counted for this link</label></details>' : '') +
			'<p class="cbv-cnote" id="lk-w" hidden></p><div class="acts"><button class="cbv-btn" data-close>Cancel</button><button class="cbv-btn pri" id="lk-ok">Save</button></div>', function (box, close) {
			var g = function (id) { var x = box.querySelector('#' + id); return x ? x.value.trim() : ''; }, any = 0, tch = 0;
			box.querySelector('#lk-n').focus();
			var um = box.querySelector('#lk-m'); if (um) um.addEventListener('change', function () { tch = 1; });
			function ok() {
				var b = { op: 'save', kind: kind, id: cur ? cur.id : 0, name: g('lk-n'), url: g('lk-u'), slug: g('lk-s') };
				if (L) { Object.assign(b, { camp: g('lk-c'), place: g('lk-p'), t_from: g('lk-f'), t_to: g('lk-t'), alt: g('lk-a') }); if (cur || tch) b.utm = um.checked ? 1 : 0; if (any) b.anyway = 1; }
				api('links', { method: 'POST', body: b }).then(function () { close(); render(); }).catch(function (e) {
					if (/already have a link/.test(e.message || '')) { any = 1; var w = box.querySelector('#lk-w'); w.hidden = false; w.textContent = e.message + ' Press again to make this one too.'; box.querySelector('#lk-ok').textContent = 'Make it anyway'; } else toast(e.message || 'Could not save');
				});
			}
			box.querySelector('#lk-ok').addEventListener('click', ok);
			box.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.tagName === 'INPUT') ok(); });
		});
	}
	function linksView(kind) {
		var SH = kind === 's', L = kind !== 'p', word = SH ? 'shared link' : L ? 'link' : 'pixel', view = SH ? 'shared' : L ? 'links' : 'pixels', CL = SH ? 'Opens' : L ? 'Clicks' : 'Image requests';
		return function () {
			var bindCopy = function (main) { main.addEventListener('click', function (e) { var c = e.target.closest('[data-copy]'); if (!c) return; try { navigator.clipboard.writeText(c.dataset.copy).then(function () { toast('Copied'); }); } catch (x) { prompt('Copy:', c.dataset.copy); } }); };
			if (st.q.l) {
				var d = rangeDays();
				return api('linkstats?id=' + encodeURIComponent(st.q.l) + '&from=' + d[0] + '&to=' + d[1]).then(function (j) {
					var h = j.hits, l = j.link, people = {}; h.forEach(function (x) { people[x[1]] = 1; });
					var days = {}; for (var dd = d[0], i = 0; dd <= d[1] && i < 400; dd = ymdAdd(dd, 1), i++) days[dd] = 0;
					h.forEach(function (x) { var k = ymd(x[0]); if (k in days) days[k]++; });
					var dayRows = Object.keys(days).map(function (k) { return [wdLabel(k), days[k]]; });
					var img = '<img src="' + l.href + '" width="1" height="1" alt="">';
					after(function (main) { bindCopy(main); onExport(main, function () { csv(view + '-' + l.slug, [['Time', 'Country', 'Region', 'City', 'Browser', 'System', 'Device', 'Came from']].concat(h.map(function (x) { return [fdt(x[0]), x[2], x[3], x[4], bname(x[5]), x[6], x[7], x[8]]; }))); }); });
					return head(l.name, esc(rangeLabel()) + ' · ' + nf(h.length) + ' ' + CL.toLowerCase(), '<a class="cbv-btn" href="' + esc(href(view, { l: '' })) + '">‹ All ' + word + 's</a>' + rangeSel() + exportBtn()) + '<div class="cbv-body-in">' +
						'<div class="cbv-panel pad cbv-copyrow"><code>' + esc(L ? l.href : img) + '</code>' + copyBtn(L ? l.href : img) + (SH ? '<span class="mut">' + (l.kind === 'r' ? 'A shared replay.' : 'A shared visitor log.') + ' Your own opens, while signed in, are not counted.</span>' : L ? '<span class="mut">goes to ' + link(l.url) + '</span>' : '<span class="mut">Paste this into the email or page you want to count.</span>') + '</div>' +
						'<div style="margin-top:12px">' + (j.by && j.by.raw > h.length ? '<p class="cbv-cnote">Left out: ' + [[j.by.bot, 'by programs'], [j.by.prev, 'link previews'], [L ? j.by.proxy : 0, 'mail scanners']].filter(function (x) { return x[0]; }).map(function (x) { return nf(x[0]) + ' ' + x[1]; }).join(', ') + '.</p>' : '') + (L && !SH && j.res && j.res.visits ? '<p>These clicks became <b>' + nf(j.res.visits) + '</b> visits' + (j.res.measured ? ', ' + sdur(j.res.en / j.res.measured) + ' active on average' : '') + ', <b>' + nf(j.res.forms) + '</b> forms and <b>' + nf(j.res.gifts) + '</b> donations.' + (j.res.unverified ? ' ' + nf(j.res.unverified) + ' more ' + (j.res.unverified === 1 ? 'gift was' : 'gifts were') + ' reported but not verified.' : '') + '</p>' : '') + tiles([[CL, nf(h.length)], ['Unique IPs', nf(j.unique_ips != null ? j.unique_ips : Object.keys(people).length), 'Different IP addresses. Several people can share one, and one person can have several.'], ['Today', nf(days[today()] || 0)], ['Countries', nf(count(h, function (x) { return x[2] || null; }).length)]]) + '</div>' +
						'<div class="cbv-grid2">' + card('By day', topTable(dayRows, h.length, { h: 'Day', c: CL })) +
						card('Where they are', topTable(count(h, function (x) { return [x[4], rname(x[3]), cname(x[2])].filter(Boolean).join(', ') || null; }), h.length, { h: 'Place', c: CL, limit: 12, empty: 'Nothing in this range yet.' })) +
						card('Came from', topTable(count(h, function (x) { return x[8] || '(no referring page)'; }), h.length, { h: 'Site', c: CL, limit: 12 })) +
						card('Devices and browsers', topTable(count(h, function (x) { return (x[7] ? devName(x[7]) + ' · ' : '') + (x[5] === 'gmail' ? 'Gmail (opened in Gmail)' : bname(x[5])); }), h.length, { h: 'Device', c: CL, limit: 12 })) + '</div>' +
						(SH ? '<div style="margin-top:12px">' + card('Every open', fullTable(['Time', 'Place', 'Device', 'Came from'], h.slice(0, 200).map(function (x) { return [esc(fds(x[0])), '<span class="cbv-flag">' + flag(x[2]) + '</span>' + esc([x[4], rname(x[3]), cname(x[2])].filter(Boolean).join(', ') || 'Unknown'), esc((x[7] ? devName(x[7]) + ' · ' : '') + bname(x[5]) + (x[6] && x[6] !== 'unknown' ? ' / ' + x[6] : '')), esc(x[8] || '–')]; }), { resp: true, empty: 'Nobody has opened it in this range.' }), '', true) + '</div>' : '') + '</div>';
				});
			}
			return api('links').then(function (j) {
				var rows = j.rows.filter(function (r) { return SH ? r.kind === 'r' || r.kind === 'v' : r.kind === kind; }), by = {};
				rows.forEach(function (r) { by[r.id] = r; });
				var old = rows.filter(function (r) { return r.arch; }).length; if (!SH) rows = rows.filter(function (r) { return st.q.arch ? r.arch : !r.arch; });
				if (L && !SH) after(function (main) { onExport(main, function () { csv('links', [['Name', 'Campaign', 'Where', 'Short address', 'Goes to', 'State', 'Clicks', 'Unique IPs', 'Clicks in 7 days', 'Visits', 'Avg active seconds', 'Forms', 'Donations', 'Amount', 'Gifts not verified']].concat(rows.map(function (r) { var z = r.res || {}; return [r.name, r.camp, r.place, r.href, r.url, r.arch ? 'archived' : r.state, r.n, r.u, r.w, r.res ? z.visits : '', z.measured ? Math.round(z.en / z.measured / 1000) : '', z.forms, z.gifts, Object.keys(z.money || {}).map(function (k) { return z.money[k] + ' ' + k; }).join('; '), r.res ? z.unverified || 0 : '']; }))); }); });
				after(function (main) {
					bindCopy(main);
					main.addEventListener('click', function (e) {
						var b = e.target.closest('[data-lk]'); if (!b) return;
						var op = b.dataset.lk, r = by[b.dataset.id];
						if (op === 'new') linkDialog(kind);
						else if (op === 'edit') linkDialog(kind, r);
						else if (op === 'qr') X.qr(r);
						else if (op === 'arch') api('links', { method: 'POST', body: { op: r.arch ? 'restore' : 'archive', id: r.id } }).then(function () { toast(r.arch ? 'Back in the list' : 'Archived. The short address keeps working.'); render(); }, function (e) { toast(e.message); });
						else if (op === 'old') setQ({ arch: st.q.arch ? '' : '1' });
						else if (op === 'stop') { if (confirm('Stop sharing “' + r.name + '”? The link stops working and its counts are removed.')) api(r.kind === 'r' ? 'unshare' : 'logunshare', { method: 'POST', body: { token: r.slug } }).then(function () { render(); }); }
						else if (op === 'del' && confirm('Delete the ' + word + ' “' + r.name + '” and its counts?' + (L ? ' The short address stops working.' : ''))) api('links', { method: 'POST', body: { op: 'delete', id: r.id } }).then(function () { render(); });
					});
				});
				var copyText = function (r) { return L ? r.href : '<img src="' + r.href + '" width="1" height="1" alt="">'; };
				if (SH) return head('Shared Reports', 'Replays and visitor logs you shared by link, and how often each was opened.', '', 'A replay is shared from the share button at the top of its player; a visitor’s log from the Share button on a Visitor Profile. Every open is counted with its time, place and device. Not counted: your own opens while signed in, search engines and link previews (WhatsApp, Facebook…). “Stop sharing” makes the link stop working and removes its counts.') +
					'<div class="cbv-body-in"><div class="cbv-panel">' + fullTable(['Shared', 'Link', 'Opens', 'Unique IPs', 'Last 7 days', 'Last open', ''], rows.map(function (r) {
						return ['<a href="' + esc(href(view, { l: r.id })) + '"><b>' + esc(r.name) + '</b></a><div class="mut">shared ' + esc(fdm(r.created * 1000)) + '</div>',
							'<span class="cbv-copyrow"><code class="cbv-clip">' + esc(r.href.replace(/^https:\/\//, '').slice(0, 34)) + '…</code>' + copyBtn(r.href) + '</span>', nf(r.n), nf(r.u), nf(r.w), r.last ? esc(fdm(r.last)) : '<span class="mut">never</span>',
							'<a class="cbv-btn" href="' + esc(href(view, { l: r.id })) + '">Who opened it</a> <button class="cbv-btn" data-lk="stop" data-id="' + r.id + '">Stop sharing</button>'];
					}), { resp: true, empty: 'Nothing is shared. Open a replay and press the share button, or press Share on a Visitor Profile.' }) + '</div></div>';
				return head(L ? 'Tracking Links' : 'Tracking Pixels', L ? 'Short addresses that count every click, then send the visitor on. Use one per flyer, QR code, email button or ad.' : 'Invisible images that count views where our tracker cannot run: an email, or a page on someone else’s site.', (old || st.q.arch ? '<button class="cbv-btn" data-lk="old">' + (st.q.arch ? '‹ In use' : 'Archived (' + old + ')') + '</button>' : '') + (L ? exportBtn() : '') + '<button class="cbv-btn pri" data-lk="new">New ' + word + '</button>',
					L ? 'Give each place you share a link its own short address, and you can see which one people used. A click by a search engine or a link preview (WhatsApp, Facebook…) is not counted.' : 'Put the pixel’s image tag in the email or page. Each time it is shown, one view is counted. Many mail apps load images through their own servers (Gmail) or only when the reader allows pictures, so a request is not proof that a person opened the email, and its place may be the mail company’s, not the reader’s.') +
					'<div class="cbv-body-in"><div class="cbv-panel">' + fullTable(['Name', L ? 'Short address' : 'Image tag', L ? 'Clicks' : 'Image requests', 'Unique IPs', 'Last 7 days', L ? 'Last click' : 'Last view'].concat(L ? ['Visits, 90 days', 'Forms and donations'] : [], ['']), rows.map(function (r) {
						return ['<a href="' + esc(href(view, { l: r.id })) + '"><b>' + esc(r.name) + '</b></a>' + (L ? '<div class="mut cbv-clip">→ ' + esc(r.url.replace(/^https?:\/\/(www\.)?/, '')) + '</div>' + (r.camp || r.place ? '<div class="mut">' + esc([r.camp, r.place].filter(Boolean).join(' · ')) + '</div>' : '') + (r.state === 'later' ? '<span class="cbv-badge sus">Starts ' + esc(fdm(r.t_from * 1000)) + '</span>' : r.state === 'ended' ? '<span class="cbv-badge sus">Ended ' + esc(fdm(r.t_to * 1000)) + '</span>' : '') : ''),
							'<span class="cbv-copyrow"><code>' + esc(L ? r.href.replace(/^https:\/\//, '') : '/p/' + r.slug + '.gif') + '</code>' + copyBtn(copyText(r)) + '</span>', nf(r.n), nf(r.u), nf(r.w), r.last ? esc(fdm(r.last)) : '<span class="mut">never</span>'].concat(L ? [r.res ? nf(r.res.visits) + (r.res.measured ? ' <span class="mut">' + sdur(r.res.en / r.res.measured) + ' active</span>' : '') : '–', r.res ? nf(r.res.forms) + ' / ' + nf(r.res.gifts) + Object.keys(r.res.money || {}).map(function (k) { return ' <b>' + (k === 'USD' ? '$' : k + ' ') + nf(r.res.money[k]) + '</b>'; }).join('') + (r.res.unverified ? '<div class="mut" title="A gift was reported, but no completed gift matches it. It is not in the count.">+ ' + nf(r.res.unverified) + ' not verified</div>' : '') : '–'] : [], [
							'<a class="cbv-btn" href="' + esc(href(view, { l: r.id })) + '">Stats</a> ' + (L ? '<button class="cbv-btn" data-lk="qr" data-id="' + r.id + '">QR code</button> ' : '') + '<button class="cbv-btn" data-lk="edit" data-id="' + r.id + '">Edit</button> <button class="cbv-btn" data-lk="arch" data-id="' + r.id + '">' + (r.arch ? 'Restore' : 'Archive') + '</button> <button class="cbv-btn" data-lk="del" data-id="' + r.id + '">Delete</button>']);
					}), { resp: true, empty: 'No ' + word + 's yet. Press “New ' + word + '”.' }) + '</div></div>';
			});
		};
	}
	VIEWS.links = linksView('l');
	VIEWS.pixels = linksView('p');
	VIEWS.shared = linksView('s'); // replays and visitor logs shared by link, and who opened them (share.php)

	/* ---------- Keywords: what people typed into Google (Search Console), plus the few words other engines still pass along ---------- */
	function gscTable(rows, h, fmt, lim) {
		if (!rows.length) return '<div class="cbv-empty">Google has nothing for these days yet (its numbers arrive about two days late).</div>';
		var mx = Math.max.apply(null, rows.map(function (r) { return r[2]; }).concat([1]));
		return '<div class="cbv-scroll"><table class="cbv-tbl"><thead><tr><th>' + h + '</th><th class="n">Clicks</th><th class="n" title="Times we were shown in the results">Shown</th><th class="n" title="Average place in the results">Place</th></tr></thead><tbody>' +
			rows.slice(0, lim || rows.length).map(function (r) { return '<tr><td class="cbv-bar" style="--w:' + Math.max(1, r[2] / mx * 100).toFixed(1) + '%">' + (fmt ? fmt(r[0]) : esc(r[0])) + '</td><td class="n">' + nf(r[1]) + '</td><td class="n">' + nf(r[2]) + '</td><td class="n">' + r[3].toFixed(1) + '</td></tr>'; }).join('') + '</tbody></table></div>';
	}
	function gscLoad(more) { var d = rangeDays(); return api('gsc?site=' + st.site + '&from=' + d[0] + '&to=' + d[1] + (more ? '&more=1' : '')).catch(function (e) { return { ok: 0, why: e.message || 'Search Console could not be read.' }; }); }
	function gscWas(g, k, fmt) { var a = (g.now || {})[k], b = (g.prev || {})[k]; return (a == null ? '–' : fmt(a)) + (b == null ? '' : ' <small class="mut" title="The same number of days before">before: ' + fmt(b) + '</small>'); }
	function gscMore(g, pf) {
		var T = [['rising', 'Searches shown more often than before', 'Search'], ['emerging', 'Searches that did not show us before', 'Search'], ['noclick', 'Shown often, hardly ever clicked', 'Search'], ['moved', 'Moved three places or more', 'Search'], ['losing', 'Pages losing clicks', 'Page'], ['gaining', 'Pages gaining clicks', 'Page'], ['lowctr', 'Pages near the top that few people click', 'Page']];
		var pl = function (x) { return x == null ? '–' : (+x).toFixed(1); };
		var h = T.filter(function (t) { return (g[t[0]] || []).length; }).map(function (t) { return card(t[1], fullTable([t[2], 'Clicks', 'Before', 'Shown', 'Before', 'Place', 'Before'], g[t[0]].map(function (r) { return [t[2] === 'Page' ? pf(r[0]) : esc(r[0]), nf(r[1]), nf(r[4]), nf(r[2]), nf(r[5]), pl(r[3]), pl(r[6])]; }))); });
		if ((g.dev || []).length) h.push(card('By device', gscTable(g.dev, 'Device', function (x) { return esc(x.charAt(0) + x.slice(1).toLowerCase()); })));
		return (h.length ? '<div class="cbv-grid2">' + h.join('') + '</div>' : '') + (g.note ? '<p class="mut">' + esc(g.note) + '</p>' : '');
	}
	function gscDays(q) {
		var d = rangeDays();
		dialog('<h3>“' + esc(q) + '” on Google</h3><div data-gd>Reading…</div><div class="acts"><button class="cbv-btn" data-close>Close</button></div>', function (box) {
			api('gsc?site=' + st.site + '&from=' + d[0] + '&to=' + d[1] + '&query=' + encodeURIComponent(q)).then(function (j) { box.querySelector('[data-gd]').innerHTML = j.ok ? '<div style="max-height:55vh;overflow:auto">' + fullTable(['Day', 'Clicks', 'Shown', 'Place'], (j.d || []).slice().reverse().map(function (r) { return [esc(wdLabel(r[0])), nf(r[1]), nf(r[2]), r[3].toFixed(1)]; }), { empty: 'Nothing for these days.' }) + '</div>' : esc(j.why); }, function (e) { box.querySelector('[data-gd]').textContent = e.message; });
		});
	}
	VIEWS['tr-keywords'] = function () {
		return Promise.all([loadRange(), gscLoad(1)]).then(function (r) {
			var vs = applyF(r[0].visits), g = r[1], kw = count(vs, function (v) { return v._src.kw || null; });
			var sum = function (i) { return (g.q || []).reduce(function (a, x) { return a + x[i]; }, 0); };
			after(function (main) { $$('[data-gq]', main).forEach(function (b) { b.addEventListener('click', function () { gscDays(b.dataset.gq); }); }); onExport(main, function () { csv('keywords-' + st.site + '-' + rangeDays().join('-'), [['Google search', 'Clicks', 'Shown', 'Average place']].concat(g.q || []).concat([[], ['Passed by other engines', 'Sessions']]).concat(kw)); }); });
			var pfmt = function (u) { return link(u, u.replace(/^https?:\/\/(www\.)?/, ''), 'url'); };
			return head('Keywords', esc(rangeLabel()), rangeSel() + exportBtn(), C.alone ? 'The few words that Bing, DuckDuckGo, Yahoo or tagged ads pass along with a visit.' : 'The first two lists come from <b>Google Search Console</b>: the real words people typed into Google, how often we were shown, how many clicked, and our average place in the results. Google’s numbers arrive about two days late and leave out very rare searches. The last list is the few words that Bing, DuckDuckGo, Yahoo or tagged ads still pass along with a visit.') +
				'<div class="cbv-body-in">' + (g.ok ? (g.now ? tiles([['Clicks from Google', gscWas(g, 'clicks', nf)], ['Times shown', gscWas(g, 'imp', nf)], ['Clicked of shown', gscWas(g, 'ctr', function (x) { return x + '%'; })], ['Average place', gscWas(g, 'pos', String)]]) + '<p class="mut">Small figures: ' + esc(dayLabel(g.pfrom) + ' – ' + dayLabel(g.pto)) + ', as many days before.</p>' : tiles([['Clicks from Google', nf(sum(1))], ['Times shown', nf(sum(2))], ['Different searches', nf(g.q.length)], ['Clicked of shown', pct(sum(1), sum(2))]])) +
					'<div class="cbv-grid2">' + card('What people searched on Google', gscTable(g.q, 'Search', function (q) { return '<button class="cbv-fl" data-gq="' + esc(q) + '" title="Day by day">' + esc(q) + '</button>'; }, 100)) + card('Pages they found', gscTable(g.p, 'Page', pfmt, 100)) + '</div>' + gscMore(g, pfmt)
					: '<div class="cbv-panel pad mut">' + esc(g.why || 'Search Console is not available.') + ((C.has || {}).gsc ? '' : '') + '</div>') +
				'<div class="cbv-grid2">' + card('Words passed along by other search engines', '<div>' + topTable(kw, vs.length, { h: 'Keyword', c: 'Sessions', empty: 'None in this range — that is normal.' }) + '</div>') + '</div></div>';
		});
	};

	/* ---------- Settings / Help (filled by settings module) ---------- */
	var SH = null;
	VIEWS.goalset = function () { return api('settings').then(function (s) { return window.CBV_GOALS(s, { head: head, esc: esc, api: api, toast: toast, render: render, after: after, $: $, $$: $$, setGoals: function (g) { GOALS = g; dropSaved(); } }); }); };
	VIEWS.settings = function () {
		return api('settings').then(function (s) { return window.CBV_SETTINGS ? window.CBV_SETTINGS(s, SH = { head: head, esc: esc, api: api, toast: toast, render: render, setHide: setHide, skipTxt: skipTxt, after: after, $: $, $$: $$, SITES: SITES, C: C, fdm: fdm, href: href }) : head('Settings', '') + '<div class="cbv-body-in">Settings are not available.</div>'; });
	};
	VIEWS.devices = function () {
		after(function () { var b = $('[data-dev]', APP); if (b && window.CBDEV) window.CBDEV(b, { get: function () { return api('devices'); }, post: function (o) { return api('devices', { method: 'POST', body: o }); } }); });
		return head('Signed-In Devices', 'Where Chabad Stats is open') + '<div class="cbv-body-in"><div class="cbv-panel pad" data-dev></div></div>';
	};
	VIEWS.help = function () {
		var H = [['Projects', 'Page views per site today, yesterday, this month and in total.'],
			['Human, All tracked, Automated', 'The switch at the top right says which visits a report counts. <b>Human</b> has visits with signs of a person: a confirmed form or gift, a visitor you named, a click on a phone, email or directions link, or a page in use for 5 seconds or more; short visits by people are in it too. <b>Automated</b> has likely programs and known bots. <b>All tracked</b> has everything, also the visits nobody can be sure about (Activity Reports → Unclassified Visits, each with its reason). Export, Copy and the numbers on the screen always count the same visits.'],
			['Overview', 'On top: today so far. Under it: the dates you pick, compared with an earlier period. A period that is not over yet is compared with the same part of the earlier one. “All visitors” is the one tile that always has the bots too. Press <b>Arrange</b> to hide, show or move the cards, also the comparison, or to put the usual layout back.'],
			['Sessions, visitors', 'A <b>session</b> is one visit (it ends after 30 minutes without activity). A <b>visitor</b> is one browser on one device: a random id is kept in the browser. One person with two devices is two visitors, and people who share a browser are one. The same IP address is never proof of the same person.'],
			['Times', '<b>Visit</b> or <b>session length</b> = from arriving to the last activity. <b>Active time</b> = the page was in front and in use; two tabs open at once never count the same second twice. <b>Time on a page</b> = active time on that page. <b>Recording length</b> is only how long the replay runs. Active time is measured from version 4.0 on; older visits say “not measured”.'],
			['Visitor Activity', 'One block per session, newest first, detailed or compact. Click a place, a network, a device or a source to see only those. The button “7 pages · 3 tabs · 4m 32s active” opens the pages by browser tab; Journey opens the steps in order; Profile opens everything known about that visitor. Gifts and sent forms have a gold edge.'],
			['Outcomes', '<b>Confirmed conversion</b>: a gift the server saw completed, or a form that confirmed it was sent. <b>Meaningful action</b>: a phone, email or directions link was clicked, an address copied, a file downloaded. A click is a click: nobody knows whether the call was made. <b>Potentially successful information visit</b>: the page with the answer was on screen and in use. <b>Possible abandonment</b>: a form or gift was started and no confirmation was seen. <b>Unclassified</b>: not known.'],
			['Session purpose', 'What a visit was apparently for, worked out from the pages and clicks by rules you can read and change (Settings → Visit Classification). It comes with High, Medium or Low confidence and the reasons. It describes the visit, not the person.'],
			['Visitor Profile', 'All sessions of one visitor in the last 92 days, first and latest source, conversions, addresses and devices, your notes and tags, and a short memory of earlier visits. “Known by browser” means the same browser came back; “You named this visitor” is your own label.'],
			['Filters', '“Add Filter” narrows any list or report; several filters work together. Each can include (=) or exclude (≠). “Pages in This Order” finds visits that went from one page to another (write <code>/events &gt; rsvp</code>). Save a set of filters under a name, pin it, or share it with everyone who signs in. Filters stay in the page address, so a copied address opens the same view.'],
			['Session Replays', 'Play a recording from the start or from any step of a journey. In the player, marks on the time line show pages, clicks, forms, trouble and tabs; Next and Previous go through the list you came from; Bookmark keeps a moment with a note. Typed text is hidden unless you chose otherwise in Setup; passwords and card numbers are never shown. Recordings are kept ' + (C.keep || 30) + ' days. The share button makes a link anyone can open.'],
			['Heatmaps', 'Clicks, scroll depth and attention, for computers, tablets and phones apart. <b>Attention</b> shows which parts of a page were on screen while the page was in use, and for how long. It is not eye tracking: nobody can say exactly where a visitor looked.'],
			['Website Issues', 'Verified: script errors, files that did not load, pages not found, form errors. Suspected: rapid repeated clicks and clicks with no response; these can also be a habit of the visitor. Each opens the recording at that moment when there is one.'],
			['Funnels, journeys, Successful Exits', 'A funnel counts how many sessions got to each step you choose, in order, and where the others stopped. Visitor Journeys shows the most common ways through the site. Successful Exits shows visits that ended after something useful happened.'],
			['Entry Pages and Landing Page Performance', 'Entry Pages: how many sessions started on each page. Landing Page Performance: how those sessions went.'],
			['Network, IP, device', 'The network and city come from files on this server (<a href="https://db-ip.com" target="_blank" rel="noopener">IP Geolocation by DB-IP</a>) or from Cloudflare if your site uses it. Places are approximate. Nothing about a visitor is sent to anyone else, unless you turn on AI Analysis; its screen shows exactly what is sent.'],
			['Live Visitors', 'The last 30 minutes: who is on the site now, page views per minute, the pages open now. Refreshes every 15 seconds. On the activity lists, “Live” refreshes every 30 seconds; new or updated sessions flash blue.'],
			C.alone ? null : ['Bots', 'Counted by WordPress on this website, because the recorder ignores bots. Pages answered by a cache are not counted.'],
			['Custom Dashboards', 'A page of panels you choose (totals, chart, top pages, sources, countries…), each for one site or all of them.'],
			['Tracking Links', 'A short address (' + esc(C.host) + '/q/…) that counts each click and then sends the visitor on. Make one for each flyer, QR code, ad or email button. “Unique IPs” are different addresses, not different people.'],
			['Tracking Pixels', 'An invisible image that counts each time it is asked for, such as from an email. Mail programs often load pictures by themselves or through their own computers, so a request is not proof that a person opened it, and the place shown may be the mail company’s.'],
			['Keywords', C.alone ? 'The words that Bing, DuckDuckGo, Yahoo or tagged ads pass along with a visit. Google does not pass them; see search.google.com/search-console for those.' : 'The words people typed into Google, from Google Search Console, about two days behind. Needs Google’s Site Kit plugin, connected.'],
			['One journey across your sites', 'When a visitor follows a link from one of your sites to another, All sites shows it as one session: every site is named in the tag, the pages of all of them are in order, and the recording plays through. When it is only likely that two visits belong together, the card says “possibly” and they stay apart.'],
			['Notifications', 'Settings → Alerts, Reports &amp; API → Notifications on this device: a notification for every real visit, or only for labelled visitors you asked to be told about. Each phone or computer is switched on separately. Nothing is sent on Shabbos and Yom Tov.'],
			['Click a row to see the people', 'In the reports, click a page, a source, a referring site, a country, a city, a campaign, a browser… and a screen opens with its numbers and every session in it. The small arrow next to a page or link opens the page itself. Click a column heading to sort.'],
			['Search, favorites, keys', 'Press <b>/</b> for the search box: reports, pages, labels and filters. The star next to a title keeps that report, with its filters and dates, under Favorites. All keys are listed under Settings → Display &amp; Shortcuts, where you also choose light or dark, how dates look and how much a card shows.'],
			['Exports', 'Every list and report has “Export CSV” and “Copy”, for the same visits, filters and dates as the screen.']];
		return head('Help', 'What each report means') + '<div class="cbv-body-in"><div class="cbv-panel pad">' + H.filter(Boolean).map(function (h) { return '<h3 class="cbv-h">' + esc(h[0]) + '</h3><p style="margin:0;color:var(--mut)">' + h[1] + '</p>'; }).join('') + '</div></div>';
	};

	/* deep links: /?site=cb&view=summary|activity|paths|pageviews|pages|sources (used in the report emails) */
	var VMAP = { pages: 'pages-top', sources: 'tr-sources', projects: 'projects' }, VREV = { 'pages-top': 'pages', 'tr-sources': 'sources' };
	(function () {
		if (location.hash.length > 2) return;
		var sp = new URLSearchParams(location.search), v = sp.get('view') || '', s = sp.get('site') || '';
		if (!v && !s) return;
		v = VMAP[v] || v;
		if ((!VIEWS[v] && !SCOPED[v] && !/^(display|rules|health|ai)$/.test(v)) || v === 'visitor') v = 'projects';
		history.replaceState(null, '', location.pathname + location.search + '#/' + v + (s && (SITES[s] || s === 'all') ? '?site=' + s : ''));
	})();
	function syncQuery() { // called by onRoute after each screen change
		if (!st) return;
		var v = VREV[st.view] || st.view;
		var qs = '?site=' + encodeURIComponent(st.site) + '&view=' + encodeURIComponent(v);
		if (!C.inAdmin && location.search !== qs) history.replaceState(null, '', location.pathname + qs + location.hash);
	}

	(function () {
		if (!('ontouchstart' in window)) return;
		var pill = null, y0 = 0, x0 = 0, dy = 0, on = false, busy = false, TH = 64;
		function mainEl() { return APP && $('.cbv-main', APP); }
		function el() {
			if (!pill) { pill = document.createElement('div'); pill.className = 'cbv-ptr'; pill.setAttribute('aria-hidden', 'true'); pill.innerHTML = '<i></i>'; document.body.appendChild(pill); }
			return pill;
		}
		function place(d) {
			var m = mainEl(), p = el();
			p.style.top = (m ? m.getBoundingClientRect().top : 0) + 'px';
			p.style.transform = 'translate(-50%,' + Math.round(Math.min(d, 100) - 46) + 'px) rotate(' + Math.round(d * 4) + 'deg)';
			p.style.opacity = Math.min(1, d / TH);
			p.classList.toggle('ready', d >= TH);
		}
		function hide() { dy = 0; if (pill) { pill.classList.remove('show', 'ready'); pill.style.opacity = 0; pill.style.transform = 'translate(-50%,-46px)'; } }
		document.addEventListener('touchstart', function (e) {
			var m = mainEl();
			on = !busy && !!m && e.touches.length === 1 && m.contains(e.target) && m.scrollTop <= 0 && !$('.cbv-dlg-bg') && !$('.cbv-rp-bg') && !APP.classList.contains('drawer');
			if (on) { dy = 0; y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; }
		}, { passive: true });
		document.addEventListener('touchmove', function (e) {
			if (!on) return;
			var m = mainEl(), d = e.touches[0].clientY - y0, dx = Math.abs(e.touches[0].clientX - x0);
			if (!dy && (dx > Math.abs(d) || d < 0 || m.scrollTop > 0)) { if (Math.abs(d) > 8 || dx > 8) on = false; return; } // a side swipe or a scroll: not ours
			if (d <= 0) { hide(); return; }
			dy = d * 0.5;
			if (e.cancelable) e.preventDefault();
			el().classList.add('show');
			place(dy);
		}, { passive: false });
		function end() {
			if (!on) return;
			on = false;
			if (dy < TH) { hide(); return; }
			busy = true;
			var p = el(), done = false;
			p.classList.add('spin'); place(TH);
			var fin = function () { if (done) return; done = true; PULLING = false; busy = false; p.classList.remove('spin'); hide(); };
			PULLING = true;
			Promise.resolve(render(true)).then(fin, fin);
			setTimeout(fin, 20000); // never leave the arrow spinning
		}
		document.addEventListener('touchend', end);
		document.addEventListener('touchcancel', function () { on = false; hide(); });
	})();

	if ('serviceWorker' in navigator) {
		navigator.serviceWorker.addEventListener('message', function (e) {
			var d = e.data || {};
			if (!d.cbvGo) return;
			if (e.ports && e.ports[0]) e.ports[0].postMessage(1);
			var h = ''; try { h = new URL(d.cbvGo).hash; } catch (x) {}
			if (!h) return;
			APP.classList.remove('drawer');
			$$('.cbv-rp-bg .rpx').forEach(function (x) { x.click(); }); // closes a replay properly (stops the player)
			$$('.cbv-dlg-bg, .cbv-rp-bg').forEach(function (x) { x.remove(); });
			document.documentElement.style.overflow = '';
			if (location.hash === h) { render(false); return; }
			if (/^#\/?visitor/.test(h) && st.view !== 'activity') {
				var a = activityHash(), main = $('.cbv-main', APP);
				if (main && LASTH) SCR[LASTH] = main.scrollTop;
				history.pushState(null, '', location.pathname + location.search + a);
				LASTH = a; NAV.push(a);
			}
			location.hash = h;
		});
		var pid = ''; try { pid = localStorage.getItem('cbv_push_id') || ''; } catch (x) {}
		if (pid && window.caches) setTimeout(function () {
			api('push?id=' + encodeURIComponent(pid)).then(function (j) {
				if (j && j.on && j.k) return caches.open('cbv-push').then(function (c) { return c.match('/push-secret').then(function (r) { return r ? r.text() : ''; }).then(function (old) { if (old !== j.k) return c.put('/push-secret', new Response(j.k)); }); });
			}).catch(function () {});
		}, 3000);
	}

	LASTH = location.hash; NAV = [LASTH]; // the deep-link step above may have rewritten the address

	var GUARD = !C.inAdmin && (function () { try { return ['standalone', 'minimal-ui', 'fullscreen', 'window-controls-overlay'].some(function (m) { return matchMedia('(display-mode: ' + m + ')').matches; }) || navigator.standalone === true; } catch (x) { return false; } })();
	var base = location.pathname + location.search;
	if (/^#\/?visitor/.test(location.hash)) {
		parseHash();
		var vh = location.hash, ah = activityHash();
		history.replaceState(GUARD ? { cbvGuard: 1 } : null, '', base + ah);
		if (GUARD) history.pushState(null, '', base + ah);
		history.pushState(null, '', base + vh);
		NAV = [ah, vh]; LASTH = vh;
	} else if (GUARD) {
		history.replaceState({ cbvGuard: 1 }, '', location.href);
		history.pushState(null, '', location.href);
	}
	if (GUARD) window.addEventListener('popstate', function (e) {
		var old = $('.cbv-leave');
		if (!(e.state && e.state.cbvGuard)) { if (old) old.remove(); return; }
		// Back with something open on top: it closes that, the app stays where it was
		var open = APP.classList.contains('drawer') || $('.cbv-dlg-bg:not(.cbv-leave)') || $('.cbv-rp-bg') || popEl;
		if (open) {
			APP.classList.remove('drawer');
			$$('.cbv-rp-bg .rpx').forEach(function (x) { x.click(); });
			$$('.cbv-dlg-bg:not(.cbv-leave), .cbv-rp-bg').forEach(function (x) { x.remove(); });
			if (popEl) closePop();
			document.documentElement.style.overflow = '';
			history.forward();
			return;
		}
		if (!old) leaveAsk();
	});
	/* a small line for 3 seconds: Back while it shows leaves; when it goes, history.forward() puts the app back, so the next Back asks again */
	function leaveAsk() {
		var d = document.createElement('div'); d.className = 'cbv-leave'; d.setAttribute('role', 'status');
		d.textContent = 'Click back again to exit';
		document.body.appendChild(d);
		setTimeout(function () { if (d.isConnected) { d.remove(); history.forward(); } }, 3000);
	}
	/* the newer screens are in intel.js: it gets what it needs from here and hooks its own parts in; the first drawing waits for it */
	Object.assign(X, { C: C, SITES: SITES, IC: IC, VIEWS: VIEWS, MENU: MENU, SCOPED: SCOPED, FDK: FDK, CH: CH, HOW: HOW, CLS: CLS, OUT: OUT, SIG: SIG, CONF: CONF, VIS: VIS, SERIES: SERIES, HM: HM, HDV: HDV, DVN: DVN, FIRST: FIRST, TZ: TZ,
		st: function () { return st; }, goals: function () { return GOALS; }, labels: function () { return LABELS; }, app: function () { return APP; }, segs: function () { return SEGS; }, segLocal: function () { return segLocal; },
		esc: esc, nf: nf, pct: pct, $: $, $$: $$, ic: ic, api: api, toast: toast, csv: csv, copyText: copyText, dialog: dialog, pop: pop, closePop: closePop, head: head, card: card, tiles: tiles, fullTable: fullTable, topTable: topTable, tabsCard: tabsCard, count: count, med: med, mean: mean,
		href: href, go: go, setQ: setQ, render: render, after: after, rangeView: rangeView, rangeSel: rangeSel, rangeDays: rangeDays, rangeLabel: rangeLabel, filtersBtn: filtersBtn, exportBtn: exportBtn, onExport: onExport, load: load, loadRange: loadRange, compareDays: compareDays, applyF: applyF, onlyF: onlyF, scoped: scoped, fText: fText,
		maybeHtml: maybeHtml, kept: kept, cfgIn: cfgIn, skipTxt: skipTxt, fdt: fdt, fds: fds, ftm: ftm, fdm: fdm, fday: fday, ago: ago, ymd: ymd, ymdAdd: ymdAdd, dayLabel: dayLabel, wdLabel: wdLabel, today: today, dur: dur, sdur: sdur, purl: purl, pkey: pkey, pageA: pageA, pageFmt: pageFmt, link: link, host: host, sitesOf: sitesOf, shortSite: shortSite, siteName: siteName, sys1: sys1, sys2: sys2, flag: flag, platform: platform, visitorCell: visitorCell, visitorsOf: visitorsOf, sureConv: sureConv, lenOf: lenOf, delta: delta, heatForce: heatForce, segBtns: segBtns, devOf: devOf, openReplay: openReplay, byId: byId, homeReset: function () { homeP = null; }, loadFull: loadFull, fullVisit: fullVisit, steps: steps, labelDialog: labelDialog, dropSaved: dropSaved, siteChip: siteChip, showChip: showChip,
		pref: pref, setPref: setPref, theme: theme, favs: favs, favRail: favRail, recents: recents, chartjs: chartjs });
	var started = false;
	/* first a screen that says why, then the browser's own question. Not now: again in a week, three times at most; the switch stays in Settings */
	function pushAsk() {
		if (window.CBTOUR_ON) { setTimeout(pushAsk, 1500); return; } // after the tour (tour.js)
		if (C.inAdmin || !window.CBV_PUSH_ON || !('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window) || Notification.permission !== 'default') return;
		var K = 'cbv_push_ask', a = null; try { if (localStorage.getItem('cbv_push_id')) return; a = JSON.parse(localStorage.getItem(K) || 'null'); } catch (e) { return; }
		if (a && (a.n >= 3 || Date.now() - a.t < 7 * 864e5)) return;
		if (document.visibilityState !== 'visible' || popEl || $('.cbv-dlg-bg') || $('.cbv-rp-bg') || $('#cbv-splash')) { setTimeout(pushAsk, $('#cbv-splash') ? 1500 : 30000); return; } // busy: a little later
		api('push?id=').then(function (info) {
			if (!info.ready || $('.cbv-dlg-bg')) return; var no = true;
			dialog('<span class="np-i"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22c1.1 0 2-.9 2-2h-4c0 1.1.9 2 2 2zm6-6v-5c0-3.07-1.63-5.64-4.5-6.32V4a1.5 1.5 0 0 0-3 0v.68C7.64 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z"/></svg></span><h3 id="cbv-nph">Know when someone visits your website</h3><p>Chabad Stats sends you a notification when a real person visits, while they are still on your website. Bots are left out. In Settings you can choose one summary an hour or a day instead.</p><p>Next, your browser asks. Press <b>Allow</b>.</p><button type="button" class="cbv-btn pri" data-np>Continue</button><button type="button" class="cbv-btn" data-close>Not now</button>', function (d, close) {
				var bg = d.parentNode, y = d.querySelector('[data-np]'); d.classList.add('cbv-np'); d.setAttribute('aria-labelledby', 'cbv-nph'); y.focus();
				var mo = new MutationObserver(function () { if (bg.isConnected) return; mo.disconnect(); if (no) try { localStorage.setItem(K, JSON.stringify({ t: Date.now(), n: ((a && a.n) || 0) + 1 })); } catch (e) {} }); mo.observe(document.body, { childList: true }); // closed in any way without turning it on
				y.onclick = function () { y.disabled = true; window.CBV_PUSH_ON(api, { visits: true, freq: 'now', alerts: true }).then(function () { no = false; close(); toast('Notifications are on for this device'); }).catch(function (x) { close(); toast(x.message || 'Could not turn notifications on'); }); };
			});
		}).catch(function () {});
	}
	var started = false;
	function start() { if (started) return; started = true; setTimeout(pushAsk, 1500); try { var pid = localStorage.getItem('cbv_push_id'); if (pid) api('push?id=' + encodeURIComponent(pid)).catch(function () {}); } catch (e) {} // whose notifications these are (devices.php)
		 if (X.ready) X.ready(); render(); syncQuery(); cfgLoad(); segLoad().then(function () { if (SEGS.some(function (x) { return x.pin; })) { var c = $('.cbv-chips', APP); if (!c && SCOPED[st.view]) render(true); } }); }
	if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else setTimeout(start, 0);
})();
