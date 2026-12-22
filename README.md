<p align="center">
  <img src="docs/branding/icon.png" width="96" alt="SimpleStreamRec icon">
</p>

<h1 align="center">SimpleStreamRec: automatic live stream recorder for Windows</h1>

<p align="center">
  Free, open-source Twitch, YouTube and Kick recorder. It watches your channels from the system tray
  and records each live stream to your PC when it starts. yt-dlp and FFmpeg are included.
</p>

<p align="center">
  <sub>Formerly DB Live Downloader (originally Live Downloader)</sub>
</p>

<p align="center">
  <a href="https://github.com/daviblro/live-downloader/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/daviblro/live-downloader?label=download"></a>
  <a href="https://github.com/daviblro/live-downloader/releases"><img alt="Downloads" src="https://img.shields.io/github/downloads/daviblro/live-downloader/total"></a>
  <a href="https://github.com/daviblro/live-downloader/actions/workflows/validate.yml"><img alt="Build status" src="https://github.com/daviblro/live-downloader/actions/workflows/validate.yml/badge.svg?branch=main"></a>
  <img alt="Platform: Windows 10 and 11" src="https://img.shields.io/badge/platform-Windows%2010%20%7C%2011-0078D4">
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-green"></a>
</p>

<p align="center">
  <img src="docs/branding/simplestreamrec-overview.png" width="860" alt="SimpleStreamRec recording a live stream while watching other channels">
</p>

## Download

**[Download the latest SimpleStreamRec for Windows](https://github.com/daviblro/live-downloader/releases/latest)**

1. Download the file ending in `_x64-setup.exe` and run it. It normally needs no administrator access.
2. Open **SimpleStreamRec** from the Start menu.
3. Select **Add stream** and paste a channel URL, such as `https://www.twitch.tv/example`.

There is nothing else to install or set up. After that, the app updates itself from this repository.

**Requirements:** Windows 10 or 11, 64-bit.

The installer has no code-signing certificate yet, so Windows SmartScreen may warn about an unknown publisher. Check that
you downloaded it from this repository, then select **More info › Run anyway**.

## Features

- **Auto-record streams**: checks your channels on a schedule and starts recording when one goes live.
- **Twitch, YouTube, Kick** and the other live sites that [yt-dlp](https://github.com/yt-dlp/yt-dlp) supports.
- **Several recordings at once**, with a limit you choose. Other live channels wait in a queue for a free slot.
- **Recovers from interruptions**: if a stream drops, it is checked again within seconds and continues in a new file.
  Stopped recordings are kept as playable `.ts` files.
- **Runs in the background** from the system tray, and can start with Windows.
- **Recordings page** to play, find, rename and delete files. Deleted files go to the Recycle Bin.
- **Live status**: elapsed time, recorded size, low disk space warnings, and the reason a channel needs attention.
- **Notifications**, light and dark themes, English and Brazilian Portuguese.
- **Private**: your watch list and recordings stay on your PC. No ads, no account.

## FAQ

**Is SimpleStreamRec free?** Yes. It is open source under the MIT License, with no ads or paid tier.

**How do I record a Twitch stream automatically?** Add the channel URL once and leave the app running, even only in the
tray. It records each new broadcast by itself.

**Can it record YouTube live streams?** Yes. Add the channel's `/live` address, such as
`https://www.youtube.com/@example/live`, or the URL of one livestream.

**Does it record from the beginning of the stream?** It records from the moment it finds the stream live. Set a shorter
check interval in **Settings** to miss less of the start.

**Do I need a Twitch account?** No. Connecting one is optional and only adds channel profile pictures.

**Where are the recordings saved?** In your Downloads folder by default. You can change the folder in **Settings**.

**What happens when I close the window?** The app keeps recording from the system tray. Use **Exit SimpleStreamRec** in
the tray menu to stop it completely.

**I had DB Live Downloader or Live Downloader installed. What changes?** Only the name and icon. SimpleStreamRec is the
same app: the update replaces the old version and keeps your watch list, settings, recordings and Twitch connection.

## Build from source

With Node.js 24, pnpm and the Rust MSVC toolchain on Windows:

```powershell
pnpm install --frozen-lockfile
pnpm sidecars:fetch
pnpm dev:tauri
```

SimpleStreamRec is written in Rust and TypeScript with Tauri 2 and React. See
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for how it works and [docs/RELEASING.md](docs/RELEASING.md) for builds,
signing and releases.

## Reporting a problem

[Open an issue](https://github.com/daviblro/live-downloader/issues/new/choose) with the app version, the streaming site
and the error message. Report security problems privately, as described in [SECURITY.md](SECURITY.md).

## License

SimpleStreamRec is released under the [MIT License](LICENSE): use, change and share it freely. The installer also
includes separate programs under their own licenses: yt-dlp (Unlicense) and FFmpeg (GPL version 3). See the
[third-party notices](THIRD_PARTY_NOTICES.md).

---

Only record streams you have permission to capture. SimpleStreamRec is an independent project and is not affiliated
with Twitch, YouTube or Kick.
