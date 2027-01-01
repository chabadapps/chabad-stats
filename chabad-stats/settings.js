
window.CBV_SETTINGS = function (s, H) {
	var esc = H.esc;
	var isps = (s.isp_alerts || []).slice();
	function ispRows() { return isps.map(function (x, i) { return '<div style="margin:4px 0">' + esc(x.name || ('AS' + x.asn)) + (x.asn ? ' <span class="mut">AS' + x.asn + '</span>' : '') + ' <button class="cbv-btn" data-idel="' + i + '">Remove</button></div>'; }).join('') || '<div class="mut">None.</div>'; }
	var sites = Object.keys(s.sites || {});
	/* the place: Shabbos and Yom Tov times, and what counts as local. Nothing is assumed when it is not set. */
	function place(m) {
		var box = m.querySelector('#st-place');
		H.api('quiet').then(function (j) {
			var p = j.place || {}, set = !!p.set, tm = function (t) { return H.fdm(t * 1000); }, ck = function (id, k, n) { return '<label class="chk"><input type="checkbox" id="' + id + '"' + (+p[k] ? ' checked' : '') + '> ' + n + '</label>'; };
			var zone = ''; try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
			box.innerHTML = (set ? '' : '<p class="cbv-cnote"><b>Set your place.</b> ' + esc(j.note || '') + '</p>') +
				'<label for="pl-n">Your place</label><input class="cbv-in" id="pl-n" maxlength="80" value="' + esc(p.name || '') + '" placeholder="City, state"><div class="cbv-tools" style="margin-top:6px"><label>Latitude <input class="cbv-in num" id="pl-a" inputmode="decimal" value="' + esc(p.lat == null ? '' : p.lat) + '"></label><label>Longitude <input class="cbv-in num" id="pl-o" inputmode="decimal" value="' + esc(p.lon == null ? '' : p.lon) + '"></label><button class="cbv-btn" id="pl-me">Use where I am now</button></div>' +
				'<label for="pl-z">Time zone of that place <span class="mut" style="font-weight:400">(empty = the website’s, ' + esc(j.site_tz || '') + ')</span></label><input class="cbv-in" id="pl-z" value="' + esc(p.tz || '') + '" placeholder="' + esc(zone || 'America/Chicago') + '" autocapitalize="none" spellcheck="false">' +
				'<h4>What counts as local</h4><label for="pl-l">Countries and states <span class="mut" style="font-weight:400">(commas between: US-CA, CA-ON, GB)</span></label><input class="cbv-in" id="pl-l" value="' + esc((p.regions || []).join(', ')) + '" placeholder="not set" autocapitalize="characters" spellcheck="false"><p><label>and everywhere within <input class="cbv-in num" id="pl-k" type="number" min="0" max="2000" value="' + esc(p.km || 0) + '"> km of your place</label> <span class="mut">(0 = not used; 1 mile = 1.6 km)</span></p>' +
				'<p class="mut">' + (j.local ? 'Local now means: ' + esc(j.local) + '.' : 'Not set: the reports then say “not set” and count nobody as local.') + '</p>' +
				'<h4>Shabbos and Yom Tov</h4>' + ck('pl-on', 'on', 'Send nothing on Shabbos and Yom Tov') + ck('pl-is', 'israel', 'One day of Yom Tov (Israel)') +
				'<div class="cbv-tools"><label>Begins <input class="cbv-in num" id="pl-b" type="number" min="0" max="90" value="' + esc(p.before) + '"> minutes before sunset</label></div><div class="cbv-tools"><label>Ends <select class="cbv-sel" id="pl-t"><option value="sun"' + (p.end !== 'min' ? ' selected' : '') + '>when the sun is 8.5° below the horizon</option><option value="min"' + (p.end === 'min' ? ' selected' : '') + '>a number of minutes after sunset</option></select></label> <label id="pl-ew"' + (p.end === 'min' ? '' : ' hidden') + '><input class="cbv-in num" id="pl-e" type="number" min="1" max="120" value="' + esc(p.after || 60) + '"> minutes</label></div>' +
				((j.next || []).length ? '<p class="mut">Next: ' + j.next.slice(0, 3).map(function (x) { return esc(x.name + ', ' + tm(x.from) + ' – ' + tm(x.to)); }).join('; ') + '.' + (j.now ? ' <b>Resting now.</b>' : '') + (j.waiting ? ' ' + j.waiting + ' waiting.' : '') + '</p>' : '') + '<p><button class="cbv-btn pri" id="pl-ok">Save place and times</button></p>';
			var g = function (i) { return box.querySelector('#' + i); };
			g('pl-t').addEventListener('change', function () { g('pl-ew').hidden = this.value !== 'min'; });
			g('pl-me').addEventListener('click', function () { if (!navigator.geolocation) return H.toast('This browser cannot say where you are'); navigator.geolocation.getCurrentPosition(function (x) { g('pl-a').value = x.coords.latitude.toFixed(2); g('pl-o').value = x.coords.longitude.toFixed(2); if (!g('pl-z').value && zone && zone !== j.site_tz) g('pl-z').value = zone; H.toast('Filled in. Press Save.'); }, function () { H.toast('Your place was not shared by the browser'); }); });
			g('pl-ok').addEventListener('click', function () {
				var b = { on: g('pl-on').checked ? 1 : 0, israel: g('pl-is').checked ? 1 : 0, before: +g('pl-b').value, end: g('pl-t').value, name: g('pl-n').value.trim(), tz: g('pl-z').value.trim(), regions: g('pl-l').value, km: +g('pl-k').value || 0, lat: g('pl-a').value.trim(), lon: g('pl-o').value.trim() };
				if (b.end === 'min') b.after = +g('pl-e').value;
				if (!b.lat !== !b.lon || (b.lat && (isNaN(b.lat) || isNaN(b.lon)))) return H.toast('Latitude and longitude must both be numbers');
				H.api('quiet', { method: 'POST', body: b }).then(function (n) { H.C.local = { regions: (n.place || {}).regions || [], km: (n.place || {}).km || 0, n: n.local || '' }; if (window.CBVX && window.CBVX.homeReset) window.CBVX.homeReset(); H.toast('Saved'); place(m); }, function (e) { H.toast(e.message); });
			});
		}).catch(function (e) { box.innerHTML = '<span class="mut">Could not be read (' + esc(e.message) + ').</span>'; });
	}
	/* which events are told, how, and how strict */
	function alerts(m) {
		var box = m.querySelector('#st-al');
		H.api('alerts').then(function (j) {
			var c = function (k, f, on) { return '<td class="n"><input type="checkbox" data-k="' + k + '" data-f="' + f + '"' + (+on ? ' checked' : '') + ' aria-label="' + ({ on: 'On', push: 'Notification', email: 'Email' })[f] + '"></td>'; }, num = function (id, n, v, after) { return '<p><label>' + n + ' <input class="cbv-in num" type="number" id="al-' + id + '" value="' + esc(v) + '"> ' + after + '</label></p>'; };
			box.innerHTML = '<div class="cbv-scroll"><table class="cbv-tbl nosort"><thead><tr><th>Event</th><th class="n">On</th><th class="n">Notification</th><th class="n">Email</th><th class="n">Not again for (hours)</th></tr></thead><tbody>' + j.kinds.map(function (k) { return '<tr><td>' + esc(k.n) + '</td>' + c(k.id, 'on', k.on) + c(k.id, 'push', k.push) + c(k.id, 'email', k.email) + '<td class="n"><input class="cbv-in num" type="number" min="0" max="720" data-k="' + k.id + '" data-f="cool" value="' + k.cool + '" aria-label="Hours"></td></tr>'; }).join('') + '</tbody></table></div>' +
				num('spike', 'Traffic is unusual from', j.spike, 'times the normal number') + num('spike_min', '… and at least', j.spike_min, 'visits in the hour') + num('nf_min', 'A missing page is told from', j.nf_min, 'visitors') + num('slow', 'Pages are slower by at least', j.slow, 'percent') +
				'<p style="margin-bottom:2px"><b>Websites that may alert</b></p>' + sites.map(function (k) { return '<label class="chk" style="display:inline-flex;margin-right:14px"><input type="checkbox" data-site="' + k + '"' + ((j.off || []).indexOf(k) < 0 ? ' checked' : '') + '> ' + esc(s.sites[k]) + '</label>'; }).join('') +
				'<p><button class="cbv-btn pri" id="al-ok">Save what to tell me</button></p>' + ((j.log || []).length ? '<details><summary>Sent lately (' + j.log.length + ')</summary>' + j.log.slice(0, 30).map(function (x) { return '<div><span class="mut">' + esc(H.fdm(x.t < 1e12 ? x.t * 1000 : x.t)) + '</span> ' + esc(x.n) + (x.x ? ' <span class="mut">' + esc(x.x) + '</span>' : '') + '</div>'; }).join('') + '</details>' : '');
			box.querySelector('#al-ok').addEventListener('click', function () {
				var K = {}, b = { off: [] }; Array.prototype.forEach.call(box.querySelectorAll('[data-k]'), function (i) { var o = K[i.dataset.k] = K[i.dataset.k] || { id: i.dataset.k }; o[i.dataset.f] = i.type === 'checkbox' ? (i.checked ? 1 : 0) : +i.value; });
				Array.prototype.forEach.call(box.querySelectorAll('[data-site]'), function (i) { if (!i.checked) b.off.push(i.dataset.site); });
				b.kinds = Object.keys(K).map(function (k) { return K[k]; }); ['spike', 'spike_min', 'nf_min', 'slow'].forEach(function (f) { b[f] = +box.querySelector('#al-' + f).value; });
				H.api('alerts', { method: 'POST', body: b }).then(function () { H.toast('Saved'); }, function (e) { H.toast(e.message); });
			});
		}).catch(function () { box.innerHTML = '<span class="mut">These alerts are not available on this server.</span>'; });
	}
	H.after(function (m) {
		/* Notifications on this device (our own, like Chabad Mail's; plugin push.php). The device's id is kept in localStorage, its secret in the
		   service worker's cache, so the worker can ask the server what to show. */
		(function () {
			var box = m.querySelector('#st-push'), KEY = 'cbv_push_id';
			var id = ''; try { id = localStorage.getItem(KEY) || ''; } catch (e) {}
			var can = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && !H.C.inAdmin;
			function prefs() {
				var f = (box.querySelector('#pn-f') || {}).value || 'now', o = { visits: f !== 'off', freq: f === 'off' ? 'now' : f, alerts: !!(box.querySelector('#pn-a') || {}).checked }, z = box.querySelector('#pn-z');
				if (z) { o.after = z.checked; o.kinds = {}; o.off = []; Array.prototype.forEach.call(box.querySelectorAll('[data-pk]'), function (i) { o.kinds[i.dataset.pk] = i.checked; }); Array.prototype.forEach.call(box.querySelectorAll('[data-ps]'), function (i) { if (!i.checked) o.off.push(i.dataset.ps); }); }
				return o;
			}
			function draw(info) {
				if (!info.ready) { box.innerHTML = '<span class="mut">Notifications are not available on this server.</span>'; return; }
				var p = info.prefs || {};
				box.innerHTML = '<p style="margin-top:0">' + (info.on ? '<b style="color:var(--green)">On</b> for this device.' : 'Off for this device.') + ' <span class="mut">' + (info.devices ? info.devices + ' device' + (info.devices === 1 ? '' : 's') + ' in all.' : '') + '</span></p>' +

					'<label style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:4px 0">New visits: <select class="cbv-sel" id="pn-f">' + [['off', 'Off'], ['now', 'Every real visit, right away'], ['15m', 'One summary every 15 minutes'], ['1h', 'One summary every hour'], ['3h', 'One summary every 3 hours'], ['1d', 'One summary a day (8 PM)']].map(function (o) { var cur = p.visits ? (p.freq || 'now') : 'off'; return '<option value="' + o[0] + '"' + (cur === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>' +
					'<label class="chk" style="display:flex;gap:8px;align-items:center;margin:4px 0"><input type="checkbox" id="pn-a"' + (p.alerts ? ' checked' : '') + '> Labelled visitors with “Email me when this visitor comes back” switched on <span class="mut">(always right away)</span></label>' +
					(p.kinds ? '<label class="chk"><input type="checkbox" id="pn-z"' + (p.after ? ' checked' : '') + '> After Shabbos and Yom Tov, send what waited</label><details class="cbv-more"><summary>More for this device</summary><p style="margin:6px 0 2px"><b>Events</b> <span class="mut">(only those switched on under “What to tell me about”)</span></p>' + Object.keys(p.kinds).map(function (k) { return '<label class="chk"><input type="checkbox" data-pk="' + k + '"' + (p.kinds[k] ? ' checked' : '') + '> ' + esc(KN[k] || k) + '</label>'; }).join('') + '<p style="margin:8px 0 2px"><b>Websites</b></p>' + sites.map(function (k) { return '<label class="chk"><input type="checkbox" data-ps="' + k + '"' + ((p.off || []).indexOf(k) < 0 ? ' checked' : '') + '> ' + esc(s.sites[k]) + '</label>'; }).join('') + '</details>' : '') +
					'<p style="margin:10px 0 0">' + (info.on ? '<button class="cbv-btn" id="pn-test">Send a test</button> <button class="cbv-btn" id="pn-off">Turn off</button>' : '<button class="cbv-btn pri" id="pn-on">Turn on notifications</button>') + '</p>' +
					'<p class="mut" style="margin-bottom:0">Only real visits: at least 5 seconds on the site, with scrolling, tapping or a second page. Bots, visitors you have hidden' + (H.skipTxt ? ', and visits from ' + esc(H.skipTxt) : '') + ' are left out. Nothing is sent on Shabbos or Yom Tov; what waited arrives with the next one. Each phone or computer is switched on separately.</p>';
			}
			var KN = {}; function load() { return Promise.all([H.api('push?id=' + encodeURIComponent(id)), H.api('alerts').catch(function () { return {}; })]).then(function (r) { (r[1].kinds || []).forEach(function (k) { KN[k.id] = k.n; }); draw(r[0]); }); }
			if (!can) { box.innerHTML = '<span class="mut">' + (H.C.inAdmin ? 'Open ' + esc(H.C.host || 'Chabad Stats') + ' (or the installed app) on the phone or computer where you want notifications, and switch them on there.' : 'This browser cannot show notifications. On an iPhone or iPad, first add Chabad Stats to the Home Screen (Share → Add to Home Screen) and open it from there.') + '</span>'; return; }
			load().catch(function () { box.innerHTML = '<span class="mut">Could not check notifications.</span>'; });
			box.addEventListener('change', function (e) { if (id && (/^pn-[faz]$/.test(e.target.id) || e.target.dataset.pk || e.target.dataset.ps)) H.api('push/prefs', { method: 'POST', body: { id: id, prefs: prefs() } }).then(function () { H.toast('Saved'); }).catch(function () {}); });
			box.addEventListener('click', function (e) {
				var b = e.target.closest('button'); if (!b) return;
				if (b.id === 'pn-on') {
					b.disabled = true;
					var pr = prefs(); if (!pr.visits && !pr.alerts) pr = { visits: true, freq: 'now', alerts: true };
					window.CBV_PUSH_ON(H.api, pr).then(function (n) { id = n; H.toast('Notifications are on for this device'); return load(); })
						.catch(function (x) { H.toast(x.message || 'Could not turn notifications on'); b.disabled = false; });
				}
				if (b.id === 'pn-off') {
					H.api('push/unsubscribe', { method: 'POST', body: { id: id } }).then(function () { return navigator.serviceWorker.ready; }).then(function (reg) { return reg.pushManager.getSubscription(); })
						.then(function (sub) { return sub ? sub.unsubscribe() : null; }).then(function () { id = ''; try { localStorage.removeItem(KEY); } catch (x) {} return load(); }).catch(function () { load(); });
				}
				if (b.id === 'pn-test') H.api('push/test', { method: 'POST', body: { id: id } }).then(function () { H.toast('Sent. It should appear in a few seconds.'); }).catch(function (x) { H.toast(x.message || 'Could not send'); });
			});
		})();
		function save(extra) {
			var body = Object.assign({ op: 'save', alert_to: m.querySelector('#st-alert').value, report_to: m.querySelector('#st-rto').value, report_freq: m.querySelector('#st-freq').value, goals: s.goals || [], isp_alerts: isps, report_sites: {} }, extra || {});
			sites.forEach(function (k) { body.report_sites[k] = m.querySelector('#st-rs-' + k).checked ? 1 : 0; });
			return H.api('settings', { method: 'POST', body: body }).then(function () { H.toast('Saved'); });
		}
		place(m); alerts(m);
		m.addEventListener('click', function (e) {
			var b = e.target.closest('button'); if (!b) return;
			if (b.id === 'st-save') save();
			if (b.dataset.idel != null) { isps.splice(+b.dataset.idel, 1); m.querySelector('#st-isps').innerHTML = ispRows(); }
			if (b.id === 'st-iadd') { var v = m.querySelector('#st-inew').value.trim(); if (!v) return; var asn = /^(AS)?\d+$/i.test(v) ? +v.replace(/\D/g, '') : 0; isps.push({ asn: asn, name: asn ? '' : v }); m.querySelector('#st-inew').value = ''; m.querySelector('#st-isps').innerHTML = ispRows(); }
			if (b.id === 'st-test') { b.disabled = true; save().then(function () { return H.api('settings', { method: 'POST', body: { op: 'testreport', site: m.querySelector('#st-tsite').value } }); }).then(function (j) { H.toast(j.ok ? 'Test report sent to ' + j.to : 'Could not send (Shabbos, Yom Tov or a mail error)'); b.disabled = false; }).catch(function (e) { H.toast(e.message); b.disabled = false; }); }
			if (b.id === 'st-newkey') { var n = prompt('Name for this key (who/what uses it)', 'API key'); if (!n) return; H.api('settings', { method: 'POST', body: { op: 'newkey', name: n } }).then(function (j) { prompt('Copy your API key now — it is shown only once:', j.key); H.render(); }); }
			if (b.dataset.hdel) { H.api('settings', { method: 'POST', body: { op: 'unhide_ip', ip: b.dataset.hdel } }).then(function (j) { H.setHide(j.hide_ips); H.toast(b.dataset.hdel + ' is shown again'); H.render(); }); }
			if (b.id === 'st-hadd') { var ip = m.querySelector('#st-hnew').value.trim(); if (!ip) return; H.api('settings', { method: 'POST', body: { op: 'hide_ip', ip: ip } }).then(function (j) { H.setHide(j.hide_ips); H.toast(ip + ' is now hidden'); H.render(); }).catch(function (e) { H.toast(e.message || 'That is not an IP address'); }); }
			if (b.dataset.kdel) { if (!confirm('Delete this API key? Anything using it stops working.')) return; H.api('settings', { method: 'POST', body: { op: 'delkey', id: b.dataset.kdel } }).then(function () { H.render(); }); }
		});
	});
	var base = s.api_base;
	return H.head('Alerts, Reports & API', 'Settings for everyone who uses Chabad Stats') + '<div class="cbv-body-in">' +
		'<section class="cbv-card"><header><h3>Visitor alerts</h3></header><div class="inner">' +
		'<p class="mut" style="margin-top:0">Turn on “Email me when this visitor comes back” in a visitor’s label (tag icon), or alert on everyone from a network below. At most one email per visit. Nothing is sent on Shabbos or Yom Tov; it waits and goes out afterwards (see Shabbos, Yom Tov and your place).' + (s.queued ? ' <b>' + s.queued + ' alert(s) waiting.</b>' : '') + '</p>' +
		'<label class="mut" style="font-size:13px">Send alerts to</label><br><input class="cbv-in" id="st-alert" value="' + esc(s.alert_to) + '" style="width:100%;max-width:420px">' +
		'<p style="margin:14px 0 4px;font-weight:600">Alert me about visitors from these networks</p><div id="st-isps">' + ispRows() + '</div>' +
		'<div class="cbv-tools"><input class="cbv-in" id="st-inew" placeholder="Network name (e.g. a university) or AS number"><button class="cbv-btn" id="st-iadd">Add network</button></div></div></section>' +

		(window.CBTOUR ? '<section class="cbv-card" style="margin-top:16px"><header><h3>Tour</h3></header><div class="inner"><button class="cbv-btn" type="button" data-cbtour>Take the tour again</button></div></section>' : '') +
		'<section class="cbv-card" style="margin-top:16px"><header><h3>Notifications on this device</h3></header><div class="inner" id="st-push"><span class="mut">Checking…</span></div></section>' +

		'<section class="cbv-card" style="margin-top:16px"><header><h3>Shabbos, Yom Tov and your place</h3></header><div class="inner cbv-form" id="st-place"><span class="mut">Reading…</span></div></section>' +
		'<section class="cbv-card" style="margin-top:16px"><header><h3>What to tell me about</h3></header><div class="inner cbv-form" id="st-al"><span class="mut">Reading…</span></div></section>' +

		'<section class="cbv-card" style="margin-top:16px"><header><h3>Email reports</h3></header><div class="inner">' +
		'<p class="mut" style="margin-top:0">One email per site. Weekly reports go out Monday ~8 AM (Monday to Sunday); daily ones skip Shabbos and Yom Tov (the next one covers the days left out).' + (s.last_report ? ' Last sent ' + esc(H.fdm(s.last_report * 1000)) + '.' : '') + '</p>' +
		'<div class="cbv-tools"><label>How often <select class="cbv-sel" id="st-freq">' + ['weekly', 'daily', 'monthly', 'off'].map(function (f) { return '<option value="' + f + '"' + (s.report_freq === f ? ' selected' : '') + '>' + f.charAt(0).toUpperCase() + f.slice(1) + '</option>'; }).join('') + '</select></label></div>' +
		'<p style="margin:12px 0 4px"><label class="mut" style="font-size:13px">Send to (commas between addresses)</label><br><input class="cbv-in" id="st-rto" value="' + esc(s.report_to) + '" style="width:100%;max-width:420px"></p>' +
		'<p style="margin:12px 0 4px;font-weight:600">Sites</p>' + sites.map(function (k) { return '<label style="display:inline-flex;gap:6px;align-items:center;margin:2px 14px 2px 0"><input type="checkbox" id="st-rs-' + k + '"' + (s.report_sites[k] ? ' checked' : '') + '>' + esc(s.sites[k]) + '</label>'; }).join('') +
		'<div class="cbv-tools" style="margin-top:12px"><select class="cbv-sel" id="st-tsite">' + sites.map(function (k) { return '<option value="' + k + '">' + esc(s.sites[k]) + '</option>'; }).join('') + '</select><button class="cbv-btn" id="st-test">Send me a test report now</button></div></div></section>' +

		'<p style="margin:16px 0"><button class="cbv-btn pri" id="st-save">Save settings</button></p>' +

		'<section class="cbv-card" style="margin-top:16px"><header><h3>API access</h3><button class="cbv-btn" id="st-newkey">New API key</button></header><div class="inner">' +
		'<p class="mut" style="margin-top:0">Read-only JSON for other tools. Send the key in an <code>X-CBV-Key</code> header (or <code>?key=</code>). Keys are stored only as a hash.</p>' +
		((s.api || []).length ? '<table class="cbv-tbl"><thead><tr><th>Name</th><th>Key</th><th>Created</th><th>Last used</th><th></th></tr></thead><tbody>' + s.api.map(function (k) { return '<tr><td>' + esc(k.name) + '</td><td><code>' + esc(k.hint) + '</code></td><td>' + esc(H.fdm(k.at * 1000)) + '</td><td>' + (k.used ? esc(H.fdm(k.used * 1000)) : '–') + '</td><td><button class="cbv-btn" data-kdel="' + esc(k.id) + '">Delete</button></td></tr>'; }).join('') + '</tbody></table>' : '<p class="mut">No keys yet.</p>') +
		'<table class="cbv-tbl" style="margin-top:10px"><thead><tr><th>Endpoint (GET)</th><th>What</th></tr></thead><tbody>' +
		'<tr><td><code>' + esc(base) + 'projects</code></td><td>Page views per site: today, yesterday, this month, total</td></tr>' +
		'<tr><td><code>' + esc(base) + 'report?site=' + esc(sites[0] || '') + '&amp;from=…&amp;to=…</code></td><td>Report numbers (daily traffic, pages, sources, conversions, devices…)</td></tr>' +
		'<tr><td><code>' + esc(base) + 'visits?site=all&amp;from=…&amp;to=…</code> or <code>&amp;last24=1</code></td><td>Every session with pages, referrer, location, device, IP/ISP, label</td></tr>' +
		'<tr><td><code>' + esc(base) + 'bots?site=all&amp;from=…&amp;to=…</code></td><td>Bot hits on this website</td></tr></tbody></table>' +
		'<p class="mut" style="font-size:12.5px">Sites: ' + sites.map(function (k) { return '<code>' + k + '</code> = ' + esc(s.sites[k]); }).join(', ') + ', <code>all</code>.</p></div></section>' +
		(s.asn ? '<p class="mut" style="font-size:12px">Network database: ' + (s.asn.rows || 0).toLocaleString() + ' ranges, updated ' + esc(H.fdm(s.asn.at * 1000)) + ' (weekly).</p>' : '') + (H.C.ver ? '<p class="cbv-ver">Version ' + esc(H.C.ver) + '</p>' : '') + '</div>';
};


/* Conversions → Goals & Actions. Saves the goals and leaves every other setting as it is. */
window.CBV_GOALS = function (s, H) {
	var esc = H.esc, goals = (s.goals || []).map(function (g) { return Object.assign({}, g); }), cfg = null;
	function goalRows() {
		return goals.map(function (g, i) {
			return '<tr><td><input class="cbv-in" data-g="n" data-i="' + i + '" value="' + esc(g.n) + '" style="width:100%"></td>' +
				'<td><select class="cbv-sel" data-g="t" data-i="' + i + '"><option value="event"' + (g.t === 'event' ? ' selected' : '') + '>Event name is</option><option value="url"' + (g.t === 'url' ? ' selected' : '') + '>Page address contains</option></select></td>' +
				'<td><input class="cbv-in" data-g="m" data-i="' + i + '" value="' + esc(g.m) + '" style="width:100%" autocapitalize="none"></td><td><button class="cbv-btn" data-gdel="' + i + '">Remove</button></td></tr>';
		}).join('');
	}
	function worth() { return goals.filter(function (g) { return g.id; }).map(function (g) { return '<tr><td>' + esc(g.n) + '</td><td class="n">$ <input class="cbv-in num" type="number" min="0" step="any" data-w="' + esc(g.id) + '" value="' + esc((cfg.values || {})[g.id] || '') + '" aria-label="Value of ' + esc(g.n) + '"></td></tr>'; }).join(''); }
	H.after(function (m) {
		H.api('intel-config').then(function (j) { cfg = j.config || {}; m.querySelector('#gl-w').innerHTML = '<table class="cbv-tbl nosort"><thead><tr><th>Goal</th><th class="n">Worth</th></tr></thead><tbody>' + worth() + '</tbody></table>'; }).catch(function () { m.querySelector('#gl-w').innerHTML = '<p class="mut">Not available on this server.</p>'; });
		var take = function (e) { var t = e.target; if (t.dataset.g) goals[+t.dataset.i][t.dataset.g] = t.value; };
		m.addEventListener('input', take); m.addEventListener('change', take);
		m.addEventListener('click', function (e) {
			var b = e.target.closest('button'); if (!b) return;
			if (b.dataset.gdel != null) { goals.splice(+b.dataset.gdel, 1); m.querySelector('#st-goals').innerHTML = goalRows(); }
			if (b.id === 'st-gadd') { goals.push({ id: '', n: '', t: 'url', m: '' }); m.querySelector('#st-goals').innerHTML = goalRows(); }
			if (b.id === 'gl-ok') {
				b.disabled = true;
				H.api('settings', { method: 'POST', body: { op: 'save', alert_to: s.alert_to, report_to: s.report_to, report_freq: s.report_freq, isp_alerts: s.isp_alerts || [], report_sites: s.report_sites || {}, goals: goals } }).then(function (j) {
					var w = {}; Array.prototype.forEach.call(m.querySelectorAll('[data-w]'), function (i) { if (+i.value > 0) w[i.dataset.w] = +i.value; });
					return (cfg ? H.api('intel-config', { method: 'POST', body: { values: Object.assign({}, cfg.values || {}, Object.keys(cfg.values || {}).reduce(function (o, k) { o[k] = 0; return o; }, {}), w) } }) : Promise.resolve()).then(function () { return H.api('settings'); });
				}).then(function (n) { H.setGoals(n.goals || goals); H.toast('Saved'); H.render(); }, function (x) { H.toast(x.message); b.disabled = false; });
			}
		});
	});
	return H.head('Goals & Actions', 'What counts as a conversion', '', 'A goal is a completed thing: a form that was confirmed, a donation, or a page such as “thank you”. Which clicks count as a meaningful action is under Settings → Visit Classification.') + '<div class="cbv-body-in"><section class="cbv-card"><header><h3>Goals</h3><button class="cbv-btn" id="st-gadd">Add goal</button></header><div class="inner">' +
		'<p class="mut" style="margin-top:0">Recorded by themselves: <b>donation</b> (' + ((window.CBV || {}).alone ? 'when your donation system reports it to the server' : 'told by the server when the payment is complete') + '), <b>form</b> (after the form’s own confirmation), <b>download</b>, <b>outbound</b>. Or use “Page address contains”, e.g. <code>/thank-you</code>.</p>' +
		'<div class="cbv-scroll"><table class="cbv-tbl nosort"><thead><tr><th>Name</th><th>Type</th><th>Match</th><th></th></tr></thead><tbody id="st-goals">' + goalRows() + '</tbody></table></div></div></section>' +
		'<section class="cbv-card" style="margin-top:14px"><header><h3>What a goal is worth to you</h3></header><div class="inner"><p class="mut" style="margin-top:0">Optional. Donations always count with their own amount.</p><div id="gl-w"></div></div></section><p><button class="cbv-btn pri" id="gl-ok">Save goals</button></p></div>';
};
/* Turns notifications on for this device; gives back its id. Used by the switch in Settings and by the screen that asks (app.js, pushAsk). */
window.CBV_PUSH_ON = function (api, prefs) {
	function b64(k) { var p = (k + '===='.slice((k.length + 3) % 4 + 1)).replace(/-/g, '+').replace(/_/g, '/'), r = atob(p), a = new Uint8Array(r.length); for (var i = 0; i < r.length; i++) a[i] = r.charCodeAt(i); return a; }
	return Notification.requestPermission().then(function (perm) {
		if (perm !== 'granted') throw new Error('Notifications were not allowed. You can allow them in the browser’s settings.');
		return Promise.all([navigator.serviceWorker.ready, api('push?id=')]);
	}).then(function (r) { return r[0].pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(r[1].key) }); })
		.then(function (sub) { return api('push/subscribe', { method: 'POST', body: { sub: sub.toJSON(), prefs: prefs } }); })
		.then(function (j) { try { localStorage.setItem('cbv_push_id', j.id); } catch (x) {} return caches.open('cbv-push').then(function (c) { return c.put('/push-secret', new Response(j.secret)); }).then(function () { return j.id; }); });
};
