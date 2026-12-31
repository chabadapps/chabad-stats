# Chabad Stats

See who visits your Chabad institution's websites, how they found you and what they did. It runs on your own server, as a WordPress plugin or on its own without WordPress.

**[Download](https://github.com/chabadapps/chabad-stats/releases/latest)** · **[See more pictures](https://www.chabadapps.com/stats/)** · **[Setup guide](SETUP.md)**

![Summary](docs/summary.jpg)

## Who it's for

Chabad institutions with a website of any kind. You can track several sites in one place, WordPress or not. Someone has to install it: a web person, or Claude following the setup guide.

## What it does

- **Every visit:** pages, time, city, device and internet provider.
- **Real visits apart from the rest.** Likely bots and visits under 5 seconds are on their own list, each with the reason. Summary counts only real ones, with one box for everyone.
- **Recordings** of visits you can watch and share by link. Drag the bar, or go 5 seconds back or forward. What people type is hidden unless you change that.
- **Heatmaps** of where people click and how far they scroll.
- **Where visitors came from:** search, social, ads, email, AI chatbots and other websites.
- **All your sites in one list.** A visitor who goes from one to another shows as one visit.
- **Goals:** donations (GiveWP by itself; other tools with one added line), forms, downloads and clicks to other sites.
- **Short links** for flyers and QR codes that count each click.
- **Weekly email report**, and alerts when a visitor you named comes back.
- **Phone app** with notifications, quiet on Shabbat.

## Claude adapts it to what you use

In the WordPress version, donations are counted from GiveWP. On another donation or form tool, or not on WordPress? Tell Claude: "Adapt Chabad Stats to the donation and form tools we use." Keep a note of your changes, because an update can overwrite them.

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
- Visits and recordings are not sent to an outside statistics service. City and provider are looked up on your server.
- The app loads its charts, map and replay player from public services when you open it.
- Visitors whose browser asks not to be tracked are left out, unless you change that.
- **Tell your visitors.** Say in your privacy policy that visits are recorded. The WordPress version suggests wording, and [SETUP.md](SETUP.md#without-wordpress) has it for the other one. Some places require consent first.

## Updating

It doesn't update itself. Back up, then upload the new version the same way and choose **Replace current with uploaded**. Without WordPress, replace everything except `config.php` and `data/`, and leave any `chabad-stats-data-…` folder alone.

## Help

Email [apps@chabadbuffalo.com](mailto:apps@chabadbuffalo.com). Please don't send passwords or visitors' details.

## License

GPL v2 or later. See [LICENSE](LICENSE). You may use it, change it and pass it on; versions you pass on must stay open too.

Uses rrweb (MIT), the MaxMind reader (Apache 2.0) and Open Sans (OFL); their notices are in `chabad-stats/lib/`. Location data by [DB-IP](https://db-ip.com) and [GeoNames](https://www.geonames.org) (CC BY 4.0).
