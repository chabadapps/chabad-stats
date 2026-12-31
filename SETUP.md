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

Open **wp-admin → Chabad Stats → Sites & Setup**. The checklist at the top shows what is still missing. Set the time zone to your **city** (Settings → General): days, reports and Shabbat follow it.

If the site uses a caching plugin, clear its cache once. Then open the site in a private window and reload the checklist: it should say page views are recorded. Staff who are signed in are left out.

## 4. Choose what is recorded

Under **What is recorded**:

- **What replays show of forms** starts as *Nothing that is typed*. Leave it so unless you have a reason. *What is typed* means names, phone numbers and notes are visible in replays to everyone who can open Chabad Stats.
- **Never record these parts of a page:** a CSS selector for anything private on the page itself, such as a member list.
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

Open `stats.yoursite.org` (or `yoursite.org/stats`) and sign in with WordPress. **Android:** Chrome → ⋮ → Install app. **iPhone:** Safari → Share → Add to Home Screen. Then ☰ → Project Config → Alerts, Reports & API → **Notifications on this device**.

## 8. Emails

**Project Config → Alerts, Reports & API:** who gets the weekly report and the visitor alerts (at first the website's admin address). Press **Send me a test report now**. If it doesn't arrive, the website itself can't send email; an SMTP plugin fixes that.

## 9. Tell your visitors

Say in your privacy policy that visits are recorded. Suggested wording is in **Settings → Privacy → Policy Guide**. Some places require consent before recording (the EU and UK, and some US states have rules about session replays). If yours does, switch off **Record this WordPress site** and let your consent tool load the tag shown there after the visitor agrees.

---

## Optional

**A real timer.** Reports and alerts run on WordPress's timer, which only runs when someone visits. On a quiet site add a cron job:

```bash
*/5 * * * * cd /path/to/wordpress && wp cron event run --due-now >/dev/null 2>&1
```

**Google search words.** Install Google's **Site Kit** plugin and connect Search Console in it. The Keywords report then fills in by itself.

**Your own events.** On any recorded page: `cbStats.track('camp-video', {part: 2})`. Add it as a goal in Settings with type *Event name is*.

**Cloudflare.** Works without any setting. With Cloudflare's "Add visitor location headers" on, its city is used instead of the file.

**Chabad Mail** on the same site: its team login opens Chabad Stats too.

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

- **Donations** from GiveWP are not counted by themselves. On the thank-you page people see after giving, after the tag, add:
  ```html
  <script>addEventListener('load', function () { if (window.cbStats) cbStats.track('donation', {amount: 18}); });</script>
  ```
  with the real amount, or without it: `cbStats.track('donation')`. Or make a goal for that page's address in the app's settings. Claude can connect it to the donation form you use.
- **Google search words** (Search Console) and the **Bots** report are not in it.
- **Privacy policy:** it can't add wording for you. Suggested: *"We keep our own records of visits to this website: the pages viewed, the link that brought you here, your device and browser, your IP address and the city it points to. We may also record how a page is used (scrolling, clicks and movements) so we can improve it. These records are kept on our own server and are not sold or given to advertisers."* Leave out the second sentence if replays are off. Step 9 above, about consent, applies here too.

**Where recordings are:** in a folder named `chabad-stats-data-` and random letters, beside the document root when the host allows it, otherwise inside `data/`.

**Updating:** back up the files and the database, then replace everything except `config.php` and `data/`. Leave any `chabad-stats-data-…` folder alone.

**Removing:** take the tag off your websites, then delete the folder, its `chabad-stats-data-…` folder and the database.

## Good to know (both versions)

These are the things that most often get in the way.

- **Check that it records.** Open your website in a private window, click around for a minute, and look at **Realtime** in the app. The visit should be there, and its recording a little later.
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
- **A visit counts as real** after 5 seconds with scrolling, tapping or a second page (new in 3.0). The rest are under Recent Activity → **Other Visits**, each with the reason, and don't notify. A new visit starts there and moves to Visitor Activity once it is found real. Without replays there is nothing to judge by, so only cloud computers and places you left out go there. Summary counts real visits; the other reports count all of them.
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

A new Oracle Cloud server needs two things that other hosting usually has already. It also has no control panel. You don't need one, but if you want a screen for websites, databases and backups, install it first, on the empty server: [HestiaCP](https://hestiacp.com/) is free and runs on Oracle's Arm servers (also open port 8083 for it), or Plesk with a license.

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
- **Keep the Shabbat pause in anything you add.** Notifications and emails stop from Friday 3 PM to the end of Saturday, in the app's time zone. This does not cover Yom Tov, so tell the owner, and add it if they want it.
