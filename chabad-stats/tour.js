/* The tour: a short walk through the app the first time the app is opened on a device.
 * Any button with data-cbtour starts it again. Nothing is sent anywhere; that it was seen is kept in this browser.
 * A step: [ where to point (the first one on the screen; '' = the middle), title, text ]. A step whose place is not on the screen is left out. */
(function () {
	'use strict';
	var W = window, D = document, APP = W.CBS ? 'line' : W.CBM ? 'mail' : W.CBV && !W.CBV.inAdmin ? 'stats' : '';
	if (!APP || D.body.classList.contains('wp-admin')) return;
	var PHONE = function () { return W.innerWidth < 760; };
	var A = {
		line: { c: '#1b6b4f', ready: 'button[data-tab=msgs]', nice: '.hm-ck', steps: function () { return [
			['', 'Welcome to Chabad Line', 'Calls, texts and voicemails of your Chabad House number, all in one place. Here is a one-minute tour.'],
			['button[data-tab=home]', 'Home: start here', 'Everyone who is waiting for you: texts to answer, missed calls and new voicemails. Press a name to open it.'],
			['.hm-ck', 'Done? Press the check', 'If no answer is needed, press the check and the person leaves the list.'],
			['button[data-tab=recents]', 'Phone', 'All calls and voicemails. When somebody calls, you can open the call, watch what they hear and pick up.'],
			['button[data-tab=msgs]', 'Messages', 'Text from your Chabad House number. People don’t see your own number.'],
			['button[data-tab=people]', 'Contacts', 'Press a person to see their calls, texts and details together.'],
			['button[data-tab=menu]', 'Call Flow', 'What callers hear, and what each number they press does.'],
			['[data-a=find]', 'Search', 'Find any person or conversation.'],
			['[data-a=menu]', 'Menu and settings', 'Everything else is here, also your notifications.']
		]; } },
		mail: { c: '#8a1538', ready: '.cbm-nav[data-box=activity], .cbm-tab[data-box=activity]', splash: '#cbm-splash', steps: function () { return [
			['', 'Welcome to Chabad Mail', 'Your email, and what happens after you press Send. Here is a one-minute tour.'],
			['#cbm-new, #cbm-fab', 'Write an email', 'It goes out from your own address, like always. Chabad Mail tells you when it is opened or a link is clicked.'],
			['.cbm-nav[data-box=inbox], .cbm-tab[data-box=inbox]', 'Inbox', 'The mail of all your connected accounts, in one list.'],
			['.cbm-nav[data-box=activity], .cbm-tab[data-box=activity]', 'Activity', 'Start here every day: every open, click and reply, newest first. It shows you who to call today.'],
			['.cbm-nav[data-box=sent], .cbm-tab[data-box=sent]', 'Tracked', 'Every email you sent, and who opened it or clicked.']
		].concat(PHONE() ? [
			['#cbm-menu', 'The menu', 'More is in here: follow-ups, your contacts, who reads your emails the most, reports and settings.']
		] : [
			['.cbm-nav[data-box=followups]', 'Follow-ups', 'Ask for a reminder when you write, and an email nobody answered shows up here.'],
			['.cbm-nav[data-box=people]', 'Engagement', 'Who reads your emails the most, and who became less active.'],
			['.cbm-nav[data-box=thisweek]', 'Upcoming', 'Birthdays in the next 7 days, a good reason to write.'],
			['#cbm-settings', 'Settings', 'Your accounts, signature and notifications are down here.']
		]); } },
		stats: { c: '#1a4480', ready: '.cbv-head', splash: '#cbv-splash', steps: function () { return [
			['', 'Welcome to Chabad Stats', 'See who visits your website and what they do there. Here is a one-minute tour.'],
			['.cbv-sitepick', 'Your websites', 'Look at all your websites together, or pick one.'],
			['.cbv-scope', 'Real people only', 'On “Human”, bots are left out of the numbers.']
		].concat(PHONE() ? [
			['.cbv-menu', 'The menu', 'Visitor Activity: every visit, step by step. Live Visitors: who is there now. Session Replays: watch a visit like a movie. Heatmaps: where people press. It is all in here.']
		] : [
			['.cbv-nav[data-v=summary]', 'Overview', 'The whole picture on one page.'],
			['.cbv-nav[data-v=activity]', 'Visitor Activity', 'Every visit: where the person came from, and each page they looked at.'],
			['.cbv-nav[data-v=realtime]', 'Live Visitors', 'Who is on your website right now.'],
			['.cbv-nav[data-v=replays]', 'Session Replays', 'Watch a visit like a movie: the mouse, the scrolling, every page. Passwords and card numbers are hidden.'],
			['.cbv-nav[data-v=heatmaps]', 'Heatmaps', 'See where people press, and how far down they read.']
		]).concat([['[data-find]', 'Search', 'Find any page or report.']]); } }
	}[APP];
	var KEY = function () { return 'cb-tour-' + APP + (W.CBTOUR_ID || ''); };
	function seen(v) { try { if (v) localStorage.setItem(KEY(), '1'); return localStorage.getItem(KEY()); } catch (e) { return '1'; } }
	function at(sel) { var l = sel ? D.querySelectorAll(sel) : []; for (var i = 0; i < l.length; i++) { var r = l[i].getBoundingClientRect(); if (r.width > 8 && r.height > 8 && r.left >= 0 && (r.top < 0 || r.bottom > W.innerHeight)) { l[i].scrollIntoView({ block: 'nearest' }); r = l[i].getBoundingClientRect(); } if (r.width > 8 && r.height > 8 && r.left >= 0 && r.right <= W.innerWidth + 1 && r.top >= 0 && r.bottom <= W.innerHeight + 1 && getComputedStyle(l[i]).visibility !== 'hidden') return l[i]; } return null; }
	function on(v) { W.CBTOUR_ON = v; try { D.dispatchEvent(new CustomEvent('cbtour', { detail: v })); } catch (e) {} } // the notification question waits for this

	var box = null;
	function start() {
		if (box) return; on(true);
		var steps = A.steps().filter(function (s) { return !s[0] || at(s[0]); }), i = 0, back = D.activeElement;
		box = D.createElement('div'); box.id = 'cbt';
		box.innerHTML = '<style>#cbt{position:fixed;inset:0;z-index:2147483000;font:15px/1.5 "Google Sans",Roboto,"Open Sans",-apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif;text-align:start}#cbt *{box-sizing:border-box}#cbt-h{position:fixed;border-radius:14px;box-shadow:0 0 0 3px #fff,0 0 0 9999px rgba(15,18,24,.62);transition:left .25s,top .25s,width .25s,height .25s;pointer-events:none}' +
			'#cbt-c{position:fixed;width:340px;max-width:calc(100vw - 24px);padding:20px;border-radius:18px;background:#fff;color:#444;box-shadow:0 12px 40px rgba(0,0,0,.35)}#cbt-c h2{margin:0 0 6px;padding:0;font:600 19px/1.3 inherit;font-family:inherit;color:#1f1f1f;letter-spacing:0}#cbt-c p{margin:0;font-size:15px;line-height:1.5;color:#444}#cbt-f{display:flex;align-items:center;gap:6px;margin-top:16px}#cbt-f span{flex:1;font-size:13px;color:#666}' +
			'#cbt-f button{min-height:42px;padding:0 14px;border:0;border-radius:21px;background:none;color:' + A.c + ';font:600 15px/1 inherit;font-family:inherit;cursor:pointer}#cbt-f .n{padding:0 20px;background:' + A.c + ';color:#fff}#cbt-f button:focus-visible{outline:3px solid #1f1f1f;outline-offset:2px}@media(prefers-reduced-motion:reduce){#cbt-h{transition:none}}</style>' +
			'<div id="cbt-h"></div><div id="cbt-c" role="dialog" aria-modal="true" aria-labelledby="cbt-t" aria-describedby="cbt-x"><h2 id="cbt-t"></h2><p id="cbt-x"></p><div id="cbt-f"><span></span><button type="button" class="s"></button><button type="button" class="n"></button></div></div>';
		D.body.appendChild(box);
		var q = function (s) { return box.querySelector(s); }, hole = q('#cbt-h'), card = q('#cbt-c'), prev = q('.s'), next = q('.n');
		function place() {
			var t = at(steps[i][0]), w = W.innerWidth, h = W.innerHeight, cw = card.offsetWidth, ch = card.offsetHeight, x = (w - cw) / 2, y = (h - ch) / 2, g = 16;
			if (!t) { hole.style.cssText = 'left:50%;top:50%;width:0;height:0;box-shadow:0 0 0 9999px rgba(15,18,24,.62)'; }
			else {
				var r = t.getBoundingClientRect(), p = 5; hole.style.cssText = 'left:' + (r.left - p) + 'px;top:' + (r.top - p) + 'px;width:' + (r.width + 2 * p) + 'px;height:' + (r.height + 2 * p) + 'px';
				if (r.bottom + g + ch < h - 12) { y = r.bottom + g; x = r.left + r.width / 2 - cw / 2; } else if (r.top - g - ch > 12) { y = r.top - g - ch; x = r.left + r.width / 2 - cw / 2; } else { y = r.top + r.height / 2 - ch / 2; x = r.right + g + cw < w ? r.right + g : r.left - g - cw; }
				if (r.right < w / 3 && r.width < w / 3 && r.right + g + cw < w - 12 && !PHONE()) { x = r.right + g; y = r.top + r.height / 2 - ch / 2; } // beside the menu on the left
			}
			card.style.left = Math.max(12, Math.min(x, w - cw - 12)) + 'px'; card.style.top = Math.max(12, Math.min(y, h - ch - 12)) + 'px';
		}
		function show() {
			var s = steps[i], last = i === steps.length - 1; q('#cbt-t').textContent = s[1]; q('#cbt-x').textContent = s[2]; q('#cbt-f span').textContent = (i + 1) + ' of ' + steps.length;
			prev.textContent = i ? 'Back' : 'Skip'; next.textContent = last ? 'Done' : i ? 'Next' : 'Start'; place(); next.focus();
		}
		function end() { if (!box) return; seen(1); box.remove(); box = null; D.removeEventListener('keydown', key, true); W.removeEventListener('resize', place); on(false); try { back.focus(); } catch (e) {} }
		function go(n) { i += n; if (i >= steps.length) return end(); if (i < 0) i = 0; show(); }
		function key(e) {
			e.stopPropagation();
			if (e.key === 'Escape') { e.preventDefault(); end(); } else if (e.key === 'ArrowRight') go(1); else if (e.key === 'ArrowLeft' && i) go(-1);
			else if (e.key === 'Tab') { e.preventDefault(); (D.activeElement === next ? prev : next).focus(); }
		}
		prev.onclick = function () { if (i) go(-1); else end(); }; next.onclick = function () { go(1); };
		box.addEventListener('click', function (e) { e.stopPropagation(); });
		D.addEventListener('keydown', key, true); W.addEventListener('resize', place); show();
	}
	/** Waits until the app is there and nothing is open on it. */
	function soon() {
		var t0 = Date.now(), t1 = 0; on(true);
		(function look() {
			if (box) return;
			var busy = (A.splash && D.querySelector(A.splash)) || D.visibilityState !== 'visible' || !at(A.ready) || D.querySelector('.sms-dlg, .cbm-dlg, .cbv-dlg-bg, .cbv-rp-bg');
			if (!busy && !t1) t1 = Date.now();
			if (!busy && (!A.nice || at(A.nice) || Date.now() - t1 > 4000)) return start(); // gives the list a moment to fill
			if (Date.now() - t0 > 20000 && D.visibilityState === 'visible') return on(false); // not now: the next time the app opens
			setTimeout(look, 300);
		})();
	}
	W.CBTOUR = function () { // from the first screen of the app
		if (APP === 'line') { if (location.hash) location.hash = ''; setTimeout(function () { var h = D.querySelector('button[data-tab=home]'); if (h) h.click(); }, 300); }
		if (APP === 'mail') { var m = D.querySelector('.cbm.drawer'); if (m) D.getElementById('cbm-menu').click(); } // closes the menu on a phone
		if (APP === 'stats') location.hash = '#/summary';
		on(true); setTimeout(soon, 700);
	};
	D.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('[data-cbtour]')) { e.preventDefault(); W.CBTOUR(); } });
	// opened by a notification or a link to one person, call or visit: no tour over it
	if (!seen() && !/^#(c|call|after)\/|^#\/?visitor/.test(location.hash) && !/[?&](to|thread|open)=/.test(location.search)) soon();
})();
