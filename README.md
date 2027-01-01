# Chabad Stats

See who visits your Chabad institution's websites, how they found you and what they did. It runs on your own server, as a WordPress plugin or on its own without WordPress.

**[Download](https://github.com/chabadapps/chabad-stats/releases/latest)** · **[See more pictures](https://www.chabadapps.com/stats/)** · **[Setup guide](SETUP.md)**

![Overview](docs/summary.jpg)

## Who it's for

Chabad institutions with a website of any kind. You can track several sites in one place, WordPress or not. Someone has to install it: a web person, or Claude following the setup guide.

## What it does

This is version 4.0.

**Visits**

- **Every visit:** pages, time in use, city, device and internet provider. Several open tabs are one visit, and time is never counted twice.
- **People apart from programs.** One switch shows Human, All tracked or Automated visits, each with the reason.
- **Visitor profiles:** earlier visits of the same browser, first and latest source, your notes and tags.
- **Recordings** you can watch from any step, with marks for pages, clicks, forms and trouble, and share by link. What people type is hidden unless you change that; passwords and card numbers always are.

**Pages**

- **Heatmaps** for computers, tablets and phones: clicks, how far people scroll, and which parts were on screen while the page was in use.
- **Website Issues:** script errors, missing pages, clicks that do nothing and rapid clicking.
- **Page speed** as your visitors had it, and what people search for on your site.

**What came of it**

- **Conversions:** gifts and forms count only when they are confirmed. What is not certain is shown apart.
- **Successful Exits:** visits that ended with something useful, like a click on your phone number or your address on screen, without filling in a form. What is likely and what is confirmed are shown apart.
- **Apparent purpose, journeys and funnels**, by rules you can read and change.
- **Sources:** search, social, ads, email, AI chatbots and other websites. All your sites are in one list, and a visitor who follows a link from one to another shows as one visit.
- **Short links** for flyers and QR codes, with dates and campaign names.

**For you**

- **Weekly email report**, alerts, and a phone app with notifications. Nothing is sent on Shabbos and Yom Tov, by the times of your place.
- **Compare with the same time in the Jewish year**, so Chanukah is compared with Chanukah.
- **Tracking Health** says when something stops being recorded.
- **Signed-In Devices:** every phone and computer that opened the app, with a way to sign one out.
- **A short tour** the first time the app opens.
- **Light and dark**, favorites, saved filters, keyboard shortcuts and your own dashboards.
- **AI Analysis**, optional and off by default: Claude puts a journey or a period into words, with your own key.

## Claude adapts it to what you use

In the WordPress version, donations are counted from GiveWP. Any other donation system can report its gifts with a key ([how](SETUP.md#donations)). On another donation or form tool, or not on WordPress? Tell Claude: "Adapt Chabad Stats to the donation and form tools we use." Keep a note of your changes, because an update can overwrite them.

## Pictures

| | |
|---|---|
| ![Every visit](docs/activity.jpg) | ![Watching a visit](docs/replay.jpg) |
| Every visit | Watch what a visitor saw and did |

![Heatmap](docs/heatmap.jpg)

*The sites, visitors and numbers in these pictures are made up.*

## What you need

- **With WordPress:** WordPress 6 or newer (not a multisite network) and PHP 8 or newer.
- **Without WordPress:** PHP 8 or newer, an empty MySQL or MariaDB database, and its own address, like stats.yoursite.org.
- **Both:** https, and about 1 GB of free space.

## Install

1. Download `chabad-stats.zip` from the [latest release](https://github.com/chabadapps/chabad-stats/releases/latest).
2. Back up your website.
3. In WordPress, go to **Plugins → Add New → Upload Plugin**, choose the file and activate it.
4. Open **Chabad Stats → Sites & Setup**. It starts recording that site right away.

Not using WordPress? Download `chabad-stats-standalone.zip` and see [SETUP.md](SETUP.md#without-wordpress). Google search words and the Bots report are only in the WordPress version.

**Using Claude or another AI?** Give it the folder and ask it to read [SETUP.md](SETUP.md) first. At the end are tips for the AI, from what we learned while making this app.

## Setup

1. Go through the checklist at the top of the page.
2. Choose what is recorded.
3. Add your other sites. Ones that aren't on this WordPress need one line pasted in. Without WordPress, every site needs it.
4. **Give it its own address (recommended):** **stats.yoursite.org** instead of yoursite.org/stats. Add the subdomain at your web host, then type it under **Own address** on the same page. The version without WordPress always has its own address.
5. Open Chabad Stats at that address and install it on your phone.

Details are in [SETUP.md](SETUP.md).

## Privacy and where data is stored

- Visits are in your own database. Recordings are in a private folder on your server and are deleted after 30 days, unless you change that.
- Which parts of pages were on screen is kept in detail for 90 days, then only as daily totals. [The whole list](SETUP.md#what-is-kept-and-for-how-long).
- What people type is not in the recordings unless you change that. Passwords and card numbers never are.
- Visits and recordings are not sent to an outside statistics service. City and provider are looked up on your server.
- AI Analysis is off. If you turn it on, report totals or the steps of a visit go to Anthropic with your own key, never recordings, IP addresses, names or places. Costs shown are estimates.
- The app loads its charts, map and replay player from public services when you open it.
- Visitors whose browser asks not to be tracked are left out, unless you change that.
- **Tell your visitors.** Say in your privacy policy that visits are recorded. The WordPress version suggests wording, and [SETUP.md](SETUP.md#without-wordpress) has it for the other one. Some places require consent first.

## Updating

It doesn't update itself. Back up, then upload the new version the same way and choose **Replace current with uploaded**. From 3.0 to 4.0, your records and settings stay, and the new tables are added by themselves. Without WordPress, replace everything except `config.php` and `data/`, and leave any `chabad-stats-data-…` folder alone.

## Help

Email [apps@chabadbuffalo.com](mailto:apps@chabadbuffalo.com). Please don't send passwords or visitors' details.

## License

GPL v2 or later. See [LICENSE](LICENSE). You may use it, change it and pass it on; versions you pass on must stay open too.

Uses rrweb (MIT), the MaxMind reader (Apache 2.0) and Open Sans (OFL); their notices are in `chabad-stats/lib/`. Location data by [DB-IP](https://db-ip.com) and [GeoNames](https://www.geonames.org) (CC BY 4.0).
