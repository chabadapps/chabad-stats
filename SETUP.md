# Setting up Chabad Stats

This guide is written for **Claude** (or a web person) to follow on the Chabad institution's own website. It takes a few minutes; most of it happens by itself.

There are two versions. Use one:

- **With WordPress** (`chabad-stats.zip`): a plugin. Steps 1 to 9.
- **Without WordPress** (`chabad-stats-standalone.zip`, [jump there](#without-wordpress)): on its own address like `stats.yoursite.org`, with PHP and one MySQL database.

> **Claude:** work through the steps in order. Before each step that changes the live site, say in one line what you are about to do. Take a backup first. Report what passed and what didn't at the end.

---

## What it needs (with WordPress)

| Needed | Check |
|---|---|
| WordPress 6.0+ (a single site, not a multisite network) | `wp core version` |
| PHP 8.0+ with `openssl`, `zlib` and `zip` | `php -v`, `php -m` |
| MySQL 5.7+ / MariaDB 10.3+ | |
| Pretty permalinks (anything but "Plain") | Settings → Permalinks |
| HTTPS | for the phone app and notifications |
| About 1 GB of free space | location files (135 MB) and recordings |

## 1. Back up

```bash
cd /path/to/wordpress
wp db export ~/backup-before-chabad-stats-$(date +%F).sql
```

## 2. Install

Upload `chabad-stats.zip` in **Plugins → Add New → Upload Plugin** and activate it, or:

```bash
wp plugin install /path/to/chabad-stats.zip --activate
```

This makes its database tables, a private folder for recordings (outside the public part of the website when the host allows it), and puts the tracker on the site's pages. The city and provider files are downloaded a minute later.

## 3. Go through the checklist

Open **wp-admin → Chabad Stats → Sites & Setup**. The checklist at the top shows what is still missing. Set the time zone to your **city** (Settings → General): days, reports and Shabbos follow it.

If the site uses a caching plugin, clear its cache once. Then open the site in a private window and reload the checklist: it should say page views are recorded. Staff who are signed in are left out.

**Then set your place.** In the app: **Settings → Alerts, Reports & API → your place**. Choose your city, when Shabbos starts for you (minutes before sunset) and when it ends. Nothing is sent on Shabbos and Yom Tov, by the times of your place. As long as no place is set, nothing is sent from Friday 1 PM until Saturday midnight, and the same around Yom Tov, so that it is never too short. Reports can also show the Jewish calendar.

## 4. Choose what is recorded

Under **What is recorded**:

- **What replays show of forms** starts as *Nothing that is typed*. Leave it so unless you have a reason. *What is typed* means names, phone numbers and notes are visible in replays to everyone who can open Chabad Stats. Passwords, card numbers and codes are hidden either way.
- **Never record these parts of a page:** a CSS selector for anything private on the page itself, such as a member list.
- **A page where only its use should be counted** (a private form, for example): add `data-cbs-mode="use"` to the tag on that page. Nothing is recorded there but that the page was used and for how long. On WordPress, a small filter does it: `add_filter( 'cbv_private_page', function ( $p ) { return $p || is_page( 'my-private-form' ); } );`
- A part of a page marked `data-cbs-private` is left out of what is measured about the page. To hide it in replays too, put it in the box above.
- Pages behind a sign-in (member or donor pages) show their contents in replays. Use the box above, or switch replays off.

## 5. Add your other sites

Type a site's address under **Add another site**. If it is not this WordPress, copy its tag and paste it before `</body>` on every page of that site.

## 6. Give it its own address (recommended)

Right after installing, the app is at `yoursite.org/stats`. We recommend `stats.yoursite.org` instead. Do it before you install the phone app or share links.

1. In the hosting panel, add the subdomain `stats` with its **document root set to the same folder as the WordPress site** (Plesk: Websites & Domains → Add Subdomain; cPanel: Domains → Create A New Domain). **Sites & Setup → Own address** shows the folder. It must be the same folder, not a new empty one.
2. Turn on **HTTPS** for it. If your DNS is somewhere else, such as where you bought the domain, add a record for `stats` there, the same as the website's.
3. **Chabad Stats → Sites & Setup → Own address:** type it and press **Check and use this address**. If the address doesn't reach this website yet, nothing changes and the page says so.

From then on `yoursite.org/stats` sends people there, already signed in. Links you shared earlier keep working. Nothing else of the website answers on that address. The button in the same place switches back.

Can't add a subdomain? `yoursite.org/stats` works the same way.

## 7. Put it on your phone

Open `stats.yoursite.org` (or `yoursite.org/stats`) and sign in with WordPress. **Android:** Chrome → ⋮ → Install app. **iPhone:** Safari → Share → Add to Home Screen. Then ☰ → Settings → Alerts, Reports & API → **Notifications on this device**. The app also asks by itself the first time.

**Settings → Signed-In Devices** lists every phone and computer that opened Chabad Stats and can sign one out. A device that came in through WordPress is then signed out of WordPress too.

## 8. Emails

**Settings → Alerts, Reports & API:** who gets the weekly report and the visitor alerts (at first the website's admin address). Press **Send me a test report now**. If it doesn't arrive, the website itself can't send email; an SMTP plugin fixes that.

## 9. Tell your visitors

Say in your privacy policy that visits are recorded. Suggested wording is in **Settings → Privacy → Policy Guide**. Some places require consent before recording (the EU and UK, and some US states have rules about session replays). If yours does, switch off **Record this WordPress site** and let your consent tool load the tag shown there after the visitor agrees.

---

## Set up what counts as success

All of this is optional. The app works without it.

**Forms.** A form counts as sent only after it confirms it. Gravity Forms, Contact Form 7, WPForms, Elementor and thank-you pages are recognized by themselves. For any other form, your page can say so:

```js
document.dispatchEvent(new CustomEvent('cbs:form-success', { detail: { form: 'rsvp' } }));
document.dispatchEvent(new CustomEvent('cbs:form-error',   { detail: { form: 'rsvp' } }));
```

Without either, pressing Send is shown as an attempt, not as a sent form.

A confirmed form is counted as **Registration Completed** or as **Form Sent (confirmed)**. It is a registration when its name or its page's address has a word like *register*, *RSVP*, *reserve* or *enroll*, or when its page is in the content group Events. A form named *contact*, *newsletter* or the like never is. Change the words, or choose for one form, under **Settings → Visit Classification**.

**Success points.** Many good visits end without a form: someone wanted the address or the time of a class and found it. Mark such a part of a page, and a visit that had it on screen long enough can count as a *potentially successful information visit*. Under **Settings → Visit Classification**, name a page, an element's id or a CSS selector (up to 20 for each site), or put it in the page itself:

```html
<div data-cbs-success="Opening hours">Sunday 9 to 1</div>
<span data-cbs-copy="address">1 Example Street</span>
```

`data-cbs-copy` counts when someone copies that part. Only its name is kept, never the copied text.

**Goals, funnels, content groups, purposes and calculators** are in the app under **Conversions** and **Settings → Visit Classification**. The content groups and the words for purposes are a general start; change them to fit your pages.

### Donations

A gift counts as confirmed when your server says it was completed. What only a web page reports is listed as "Gift reported, not verified": it is not in the totals and reaches no goal.

- **GiveWP** (WordPress version): nothing to do. Its completed gifts are confirmed by themselves, and gifts that were given back are taken out.
- **Another donation system on the same server:** when it says a payment is complete, its own code calls

  ```php
  cbv_gift_report( 'yoursite', array( 'amount' => 36, 'currency' => 'USD', 'txn' => 'the payment number' ), $visitor_ip, $visitor_browser );
  ```

  `yoursite` is the key of the website in Chabad Stats (Sites & Setup shows it, like `saa`). The address and browser of the giver are optional; with the address, the gift is put with their visit.
- **A donation system somewhere else** (a payment company's webhook, another website): make a gift key under **Sites & Setup → Donations from another system**. Its server then sends

  ```
  POST https://stats.yoursite.org/wp-json/cbv/v1/api/gift
  X-CBV-Key: your gift key
  Content-Type: application/json

  {"site": "www.yoursite.org", "amount": 36, "currency": "USD", "txn": "the payment number", "status": "completed", "ip": "the giver's address"}
  ```

  The key is shown once, and is separate from the read-only API key. Keep it on the server. Never put it in a web page: anybody could then report gifts.

Send a gift only after checking with the payment company that it was paid. The same payment number is counted once, however often it is sent. Don't send test payments.

**Only a thank-you page?** `cbStats.track('donation', {amount: 18})` still works, and shows the gift as reported, not verified.

## AI Analysis (optional, off by default)

**Settings → AI Analysis** can have Claude (by Anthropic) put a journey or a period into words, or answer a question about your numbers. Everything else in the app works without it: purposes, outcomes and journeys come from rules on your own server.

- **You need your own Claude account and key** from Anthropic, which bills you. The key is kept encrypted on your server and is never shown again.
- **What is sent:** totals of the reports, or the measured steps of one visit (page titles, times, what was clicked). A question is sent as you wrote it, without labelled names, email addresses, phone numbers and IP addresses.
- **What is never sent:** recordings, IP addresses, places, names, labels, notes, what was typed in forms, and search words. The screen has a button that shows exactly what would be sent.
- **Cost:** the app shows an estimate from list prices and stops at a monthly limit you set ($5 at first). The bill of your Claude account is what counts, so set a limit there too.
- If your privacy policy says that nothing is sent to others, change it before you turn this on.

## What is kept, and for how long

| | |
|---|---|
| Recordings | 30 days, or what you chose in Setup |
| Clicks and scroll depth for heatmaps | 90 days |
| Which parts of pages were on screen | 90 days in detail, then only daily totals |
| Signs of trouble (errors, rapid clicks) | 180 days |
| Visits, page views, forms and gifts | until you remove the site or the app |

---

## Optional

**A real timer.** Reports and alerts run on WordPress's timer, which only runs when someone visits. On a quiet site add a cron job:

```bash
*/5 * * * * cd /path/to/wordpress && wp cron event run --due-now >/dev/null 2>&1
```

**Google search words.** Install Google's **Site Kit** plugin and connect Search Console in it. The Keywords report then fills in by itself.

**Your own events.** On any recorded page: `cbStats.track('camp-video', {part: 2})`. Add it as a goal under **Conversions → Goals & Actions** with type *Event name is*. Don't put names or other private things in it.

**Your site's own search.** The Site Search report reads the search words from the page address (`?s=`, `?q=` and the like). A site whose search works without a new address can report how many results it found with the filter `cbv_search_results`.

**Private words in page addresses.** The values of things like `token`, `key`, `password` and `code` in an address are never kept. Searches you don't want listed can be left out by word under **Settings → Visit Classification → Site search**. Don't put names or email addresses into page addresses: those are kept.

**Cloudflare.** Works without any setting. With Cloudflare's "Add visitor location headers" on, its city is used instead of the file.

**Chabad Mail** on the same site: its team login opens Chabad Stats too.

**Updating from 3.0.** Back up, upload the new version and choose **Replace current with uploaded** (without WordPress: see Updating below). The new tables are added by themselves and nothing old is removed. Older visits stay as they were measured. Clear your site's cache once, so pages load the new tracker. Then set your place (step 3).

**Another folder for recordings:** `define( 'CBV_DATA', '/full/path' );` in wp-config.php before activating. It must be writable by PHP and not reachable from the web.

## Without WordPress

The same Chabad Stats, on its own. It answers at its own address (like `stats.yoursite.org`) and brings its own sign-in, settings and timer. The websites you track can be of any kind.

**What it needs:** PHP 8.0+ with `mysqli`, `openssl`, `curl`, `mbstring`, `zlib`, `zip` and `json` (the installer checks); one **empty MySQL 5.7+ or MariaDB 10.3+ database** and a user with all rights on it; an address of its own with **HTTPS**; about 1 GB of free space. Oracle's free server works too if it has these ([two things to do there first](#on-a-free-oracle-server)). Apache and LiteSpeed use the `.htaccess` in the zip; for nginx use `nginx.conf.example`. It can't live in a folder like `yoursite.org/stats/`.

1. **Make the address.** In the hosting panel add a subdomain, e.g. `stats.yoursite.org`, with its own **new, empty** document root folder (Plesk: Websites & Domains → Add Subdomain; cPanel: Domains → Create A New Domain). Turn on HTTPS. Most hosting panels add the DNS record and offer a free Let's Encrypt certificate (Plesk: SSL/TLS Certificates; cPanel: SSL/TLS Status). If your DNS is somewhere else, such as where you bought the domain, add a record for `stats` there, the same as the website's.
2. **Make the database.** Plesk: Databases → Add Database; cPanel: MySQL Databases. Note the database name, user and password.
3. **Put the files there.** Unzip `chabad-stats-standalone.zip` and upload what is inside its `chabad-stats/` folder, including the hidden `.htaccess`, into the document root (so `index.php`, `cron.php`, `sa/`, `data/` and the inner `chabad-stats/` are directly in it). From a shell: `unzip chabad-stats-standalone.zip && cp -r chabad-stats/. /path/to/docroot/`.
4. **Open the address right away** (`https://stats.yoursite.org`). The install page asks for the name of your Chabad house, the time zone, the first website to track, your name, email and a password (at least 10 characters), and the database. It writes `config.php`. Keep that file private: it has the database password and the secret key.
5. **Put the tag on your website.** Go to **Sites & Setup** (`stats.yoursite.org/admin/`), copy the site's tag and paste it before `</body>` on every page. **Every site needs its tag, WordPress sites too**: there, use a "footer code" box. Then open the website and reload the checklist: it should say page views are recorded.
6. **Go through the rest of Sites & Setup:** the checklist, your other sites, what is recorded, the time zone and the name. Step 4 above explains the recording choices.
7. **Email.** Under **Email**, fill in your mail server (host, port, security, user, password, from address) and send yourself a test. Without it, reports and alerts go out through the server's own mail, which often lands in spam.
8. **Who can sign in.** Add each person with their email and a password. Everyone signs in at `stats.yoursite.org/login`. A forgotten password is reset with a link by email, or from the command line in that folder: `php cron.php password you@example.org`.
9. **Timer.** Reports, alerts and clean-up run after visits. For exact timing, add a server cron job (Plesk: Scheduled Tasks; cPanel: Cron Jobs):
   ```bash
   * * * * * php /path/to/docroot/cron.php >/dev/null 2>&1
   ```
   then change `CBV_SA_HTTP_CRON` from `true` to `false` in `config.php`.

Then put it on your phone (step 7 above) from `stats.yoursite.org`.

**What is different from the WordPress version**

- **Donations** from GiveWP are not counted by themselves. Your donation system reports them with a gift key; see [Donations](#donations).
- **Google search words** (Search Console) and the **Bots** report are not in it.
- **Privacy policy:** it can't add wording for you. Suggested: *"We keep our own records of visits to this website: the pages viewed, the link that brought you here, your device and browser, your IP address and the city it points to. We measure how long a page is used and which parts of it are on screen. We may also record how a page is used (scrolling, clicks and movements) so we can improve it. What is typed into forms is not recorded. These records are kept on our own server and are not sold or given to advertisers."* Leave out the sentence about recording if replays are off, and the one about forms if you chose to show what is typed. Step 9 above, about consent, applies here too.

**Where recordings are:** in a folder named `chabad-stats-data-` and random letters, beside the document root when the host allows it, otherwise inside `data/`.

**Updating:** back up the files and the database, then replace everything except `config.php` and `data/`. Leave any `chabad-stats-data-…` folder alone.

**Removing:** take the tag off your websites, then delete the folder, its `chabad-stats-data-…` folder and the database.

## Good to know (both versions)

These are the things that most often get in the way.

- **Something looks off?** **Settings → Tracking Health** checks each site, the collector, storage, timers, email and notifications, and can follow a test visit step by step.
- **Check that it records.** Open your website in a private window, click around for a minute, and look at **Live Visitors** in the app. The visit should be there, and its recording a little later.
- **Clear caches after adding the tag:** a caching plugin and your host's cache can keep old copies of your pages without it.
- **Speed plugins** that delay, combine or minify scripts can stop the tag. Leave `t.js` and `recorder.js` out of them.
- **A website made by a program or template:** put the tag in the template or footer file, not in the finished pages, or the next build removes it.
- **Security plugins and host firewalls:** a recording sends a small piece every few seconds, and the app asks for a lot at once. If visits stop halfway or the app shows errors (429 or 403), leave the Chabad Stats address out of the rate limit.
- **A content security policy** on your website has to allow the Chabad Stats address under `script-src` and `connect-src`.
- **Your own visits:** open your visit in the app, press the tag icon and choose to hide that visitor. Do it on each device. Or add your office's IP address under **Never record these IP addresses**.
- **Ad blockers and "do not track":** some visitors are never recorded, so the real numbers are a little higher.
- **Forms on your website should send with POST.** A form that sends with GET puts what people typed into the page's address, and page addresses are recorded.
- **No referrer** on a visit means the person typed the address or used a bookmark. That is normal.
- **City and region** are a best guess from the IP address. On a phone they can be a different city.
- **Human, All tracked, Automated.** The switch at the top says which visits a report counts. *Human* has visits with signs of a person: a confirmed form or gift, a click on a phone, email or directions link, a visitor you named, or a page in use for 5 seconds or more. The others are under Activity Reports → **Unclassified Visits**, each with the reason. Visits from before version 4.0 have fewer signs, and their active time shows "not measured".
- **Attention** counts a click on a part of a page only after that part had been on screen for a second. Heatmaps count every click.
- **Several tabs are one visit.** The time in two open tabs is never counted twice.
- **The same IP address is not the same person.** Visits are joined only when the browser or the link itself says so. Anything less is marked "possibly".
- **Many visits from one far place** in a short time are usually bots. Add the place under **Leave visits from these places out**.
- **You don't need Cloudflare.** Visitors' addresses, cities and providers are worked out on your own server.
- **Backups.** Back up the database, the recordings folder and (without WordPress) `config.php`. Keep a copy somewhere other than this server.
- **Space.** Recordings are the big part. If the disk fills up, keep them for fewer days.

**Only if you use Cloudflare:** don't cache anything on the Chabad Stats address, and clear Cloudflare's cache after adding the tag. If the app shows errors, leave that address out of any rate limiting rule (Security → WAF → Rate limiting rules) and bot challenges.

## If something is wrong

| What you see | Do this |
|---|---|
| No visits | View the page source and look for `chabad-stats/t.js`. Not there: clear the cache, or the theme has no `wp_footer()`. There: open the browser's network tab and look for `c.php` or `cbv/v1/c`; a security plugin may block both. |
| The own address is refused | The subdomain points to another folder, has no HTTPS yet, or its DNS record is new (it can take an hour). |
| `yoursite.org/stats` is "not found" | Permalinks are "Plain", or the web server does not send unknown addresses to WordPress. Use wp-admin → Chabad Stats meanwhile. |
| Everyone has the same IP address | The site is behind a proxy that is not Cloudflare and does not pass the visitor's address. Ask the host to pass `X-Forwarded-For`. |
| No cities | Sites & Setup → Download the city and provider files now. |
| Without WordPress: every page but the first is "not found" | The hidden `.htaccess` was not uploaded, or the server is nginx (use `nginx.conf.example`). |

## Taking it off (WordPress)

Deactivate the plugin: recording stops and everything is kept. To delete the records too, tick **Delete everything recorded if this plugin is ever deleted** in Setup, save, and then delete the plugin.

## Easy addresses, and Cloudflare

Recommended addresses, because they are easy to remember: `mail.yoursite.org` for Chabad Mail, `stats.yoursite.org` for Chabad Stats and `line.yoursite.org` for Chabad Line. If one is already used, for example `mail.` for your webmail, leave it alone and pick another, like `email.`.

If your domain is at Cloudflare (the free account is enough), Claude can do that part for you:

1. **Make a token with full access** (recommended, so Claude doesn't get stuck halfway). On dash.cloudflare.com: **My Profile → API Tokens → Create Token → Create Custom Token**. Under *Permissions* add the **Account** and **Zone** permissions Claude needs, each with **Edit**. At least these Zone ones: DNS, Zone, Zone Settings, SSL and Certificates, Cache Rules, Cache Purge, Zone WAF. Under *Account Resources* choose your account, and under *Zone Resources* choose **All zones**. Leave out *Billing*, which none of this needs. Use a token and not the *Global API Key*: a token can be deleted by itself at any time. If you want to give less, choose **Specific zone → your domain**; that is enough for these apps.
2. **Keep it on the server**, in a file only you can read. It is shown once. Put it there yourself instead of pasting it into a chat:
   ```bash
   mkdir -p ~/.cloudflare && chmod 700 ~/.cloudflare
   read -rsp "Token: " T && printf %s "$T" > ~/.cloudflare/token && chmod 600 ~/.cloudflare/token; unset T
   ```
   Then tell Claude the token is in `~/.cloudflare/token`.
3. **Ask for a wildcard.** One DNS record, type A, name `*`, pointing at the server's IP address, with the proxy (orange cloud) on. Every address you didn't set up separately then reaches your server, so a new app needs no DNS change. Addresses that already have their own record stay as they are.
4. **The server still has to know each address:** add the subdomain there, with its own folder and HTTPS. A free Cloudflare *Origin Certificate* for `yoursite.org` and `*.yoursite.org` covers all of them, as long as the proxy stays on.

Whoever has this token controls your domain, so never put it in a file that visitors can open, in GitHub or in an email. To take the access back, delete the token on the same Cloudflare page.

## On a free Oracle server

A new Oracle Cloud server needs two things that other hosting usually has already. It also has no hosting panel, and you don't need one: Claude can set up the web server, PHP, the database and HTTPS directly.

**1. Open it to visitors.** A new server is closed to the internet, except for signing in to it (SSH). So the app can be installed correctly and its address still doesn't open. There are two locks, and both have to be opened for ports 80 and 443:

- **At Oracle:** Networking → Virtual cloud networks → your network → your subnet → its **security list** → **Add ingress rules**. Source `0.0.0.0/0`, protocol TCP, destination ports `80,443`.
- **On the server itself.** Ubuntu from Oracle blocks these ports too:
  ```bash
  sudo iptables -I INPUT 1 -p tcp -m multiport --dports 80,443 -j ACCEPT
  sudo netfilter-persistent save
  ```
  On Oracle Linux:
  ```bash
  sudo firewall-cmd --permanent --add-service=http --add-service=https
  sudo firewall-cmd --reload
  ```

Don't remove the rule for port 22, or you lock yourself out, and never open the database port (3306). Then point `stats.yoursite.org` at the server's public IP address with an A record where your DNS is, turn on HTTPS, and open the address from a phone that is not on your Wi-Fi.

If the DNS is at Cloudflare, set **SSL/TLS** there to **Full (strict)** once the server has its own certificate. "Flexible" can make the page reload forever.

**2. Email can't go out the usual way.** Oracle blocks port 25, which servers use to send email by themselves ([Oracle's notice](https://docs.oracle.com/en-us/iaas/releasenotes/changes/f7e95770-9844-43db-916c-6ccbaf2cfe24/index.htm)). This matters for the weekly report, alerts and password resets. Use a mail service instead: SMTP2GO (`mail.smtp2go.com`, port 2525) or Amazon SES (port 587). Without WordPress, fill it in under **Email**. With WordPress, use an SMTP plugin.

## Tips for Claude (or another AI)

Learned while building and changing this app. Read the steps above first.

**How to work**

- **Ask first:** which websites they have, what each is built with (WordPress, a builder, plain pages), who hosts them, and which donation form they use. Every Chabad house is different, so don't assume WordPress or any one service.
- **Go one step at a time, in plain words.** Say what you will change and how to undo it. Check that each step worked before the next, because several changes at once hide which one broke something.
- **Back up what you are about to change**, not only the database: the theme or footer file you paste the tag into counts too.
- **Keep a CHANGES.md outside the app's folder** listing every file you changed and why. An update replaces the app's files, and your changes have to be put back.
- **Read a file again right before you edit it.** Another person or another AI chat may have changed the site since you last looked, and saving your older copy erases their work.

**Testing**

- **Use a normal browser window to test recording.** Automated browsers are skipped on purpose (`navigator.webdriver`, or "headless" in the browser name), so a robot test shows no visit even when all is well.
- **On WordPress, sign out or use a private window.** Staff who can edit posts are not recorded unless that is switched on.
- **Label your test visit and hide it** rather than deleting records, so the owner's numbers stay clean and nothing real is lost.
- **When you finish testing, end only the session you made.** Signing out every session signs the owner out too.
- **Use made-up visitors in screenshots** and anything you share. The real screens show IP addresses, places and names from labels.

**Phones**

- **Choose the final address before anyone installs the app.** An installed app belongs to its address and has to be installed again after a move.
- **On an iPhone, notifications work only from the Home Screen app**, not from a Safari tab. Add it to the Home Screen first, then switch them on.
- **If Android will not reinstall right after an uninstall, restart the phone** before changing anything on the server. The phone is often still finishing the removal.

**Changing the app**

- **Measure before you speed something up.** If each screen is slow on WordPress, time an app request with and without the other plugins: loading them all usually costs more than the reports do.
- **Keep it compact and check it at phone width.** Short rows, one tap to see the people behind a number, and everything inside the app worked better than big cards and new tabs.
- **Give new screens their own CSS names.** General names like `.card` or `.notice` clash with WordPress's admin styles.
- **Attach click handlers once.** Screens are redrawn often, and adding a handler at every redraw makes one tap open two popups.
- **Keep the Shabbos and Yom Tov pause in anything you add.** Ask `cbv_quiet_now()` before sending anything. It follows the place in Settings, and the wide window when none is set.
- **Say only what was measured.** A click on a phone link is not a call, a part on screen was not surely read, and a purpose is "apparent".
