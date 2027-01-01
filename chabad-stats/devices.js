/* "Signed-in devices" in Settings (devices.php). CBDEV(box, {get, post}) draws the list into box. */
(function () {
	var css = '.cbdev{text-align:start}.cbdev p{margin:0;padding:14px 0;opacity:.75;font-size:14px;line-height:1.45}.cbdev .r{padding:14px 0;border-top:1px solid rgba(128,128,128,.25)}.cbdev .r:first-child{border-top:0}' +
		'.cbdev .t{display:flex;gap:12px;align-items:flex-start;justify-content:space-between}.cbdev .t>div{min-width:0;overflow-wrap:anywhere}.cbdev b{display:block;font-size:15px;font-weight:600}.cbdev small{display:block;font-size:13px;line-height:1.5;opacity:.75}' +
		'.cbdev button.x{flex:0 0 auto;display:inline-block;width:auto;height:auto;min-height:38px;margin:0;padding:8px 14px;border:1px solid rgba(128,128,128,.5)!important;border-radius:19px;background:none;color:inherit!important;font:500 14px/1.3 inherit;font-family:inherit;cursor:pointer}.cbdev button.x.d{border-color:#c5221f!important;background:#c5221f!important;color:#fff!important}.cbdev button.x:disabled{opacity:.5}.cbdev .me{flex:0 0 auto;padding:4px 10px;border-radius:12px;background:rgba(40,160,80,.18);font-size:13px}.cbdev .q{display:flex;flex-wrap:wrap;gap:8px;padding-top:12px}.cbdev .q small{flex:1 0 100%}.cbdev .bad{color:#d93025;opacity:1}';
	function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
	function when(t) { var d = new Date(t * 1000), s = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); return (d.toDateString() === new Date().toDateString() ? 'today' : d.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })) + ', ' + s; }
	window.CBDEV = function (box, o) {
		if (!document.getElementById('cbdev-css')) { var s = document.createElement('style'); s.id = 'cbdev-css'; s.textContent = css; document.head.appendChild(s); }
		box.innerHTML = '<div class="cbdev"><p>Loading…</p></div>'; var e = box.firstChild, D = null, ask = '';
		function draw(bad) {
			var n = D.name; e.innerHTML = (bad ? '<p class="bad" role="alert">' + esc(bad) + '</p>' : '') + (D.items.length ? D.items.map(function (x) {
				return '<div class="r"><div class="t"><div><b>' + esc(x.dev) + '</b><small>' + esc([x.sys, x.inst ? 'installed app' : ''].filter(Boolean).join(', ')) + '</small><small>' + esc([x.place, x.isp, x.ip].filter(Boolean).join(' · ')) + '</small><small>' + esc(x.who) + (x.at ? ', signed in ' + esc(when(x.at)) : '') + '</small><small>' + (Date.now() / 1000 - x.last < 900 ? 'Used in the last few minutes' : 'Last used ' + esc(when(x.last))) + '</small></div>' +
					(x.me ? '<span class="me">This device</span>' : ask === x.id ? '' : '<button type="button" class="x" data-ask="' + x.id + '" aria-label="Sign out ' + esc(x.dev) + '">Sign out</button>') + '</div>' +
					(ask === x.id ? '<div class="q"><small>' + (x.wp ? 'This device came in through WordPress, so it is signed out of WordPress too.' : 'It stops getting ' + esc(n) + ' notifications too.') + '</small><button type="button" class="x d" data-go="' + x.id + '">Sign out of ' + esc(n) + '</button>' + '<button type="button" class="x" data-no="1">Cancel</button></div>' : '') + '</div>';
			}).join('') : '<p>No devices yet. A device shows here once it opens ' + esc(n) + '.</p>') + '<p>Devices that opened ' + esc(n) + '.' + (D.items.some(function (x) { return x.place; }) ? ' Places are approximate.' : '') + '</p>';
		}
		e.addEventListener('click', function (v) {
			var b = v.target.closest('button'); if (!b) return; v.preventDefault(); v.stopPropagation();
			if (b.dataset.ask || b.dataset.no) { ask = b.dataset.ask || ''; draw(); var f = e.querySelector('[data-go]'); if (f) f.focus(); return; }
			if (!b.dataset.go) return; [].forEach.call(e.querySelectorAll('button'), function (x) { x.disabled = true; });
			o.post({ id: b.dataset.go }).then(function (d) { D = d; ask = ''; draw(); }).catch(function (x) { ask = ''; draw(x.message); });
		});
		o.get().then(function (d) { D = d; draw(); }).catch(function (x) { e.innerHTML = '<p class="bad" role="alert">' + esc(x.message) + '</p>'; });
	};
})();
