---
title: "Navidrome v0.65.0: Security fixes, player keys and better album grouping"
linkTitle: "v0.65.0"
date: 2026-11-29
description: "Upgrade for ten security fixes, revocable player keys, per-library album grouping, improved Recently Added sorting and three new themes."
slug: navidrome-v0-65-0
author: Navidrome
release: "v0.65.0"
release_url: "https://github.com/navidrome/navidrome/releases/tag/v0.65.0"
# Publish only the files the page uses (the audio), not the narration, notes or audio.json.
build:
  publishResources: false
---

{{< release-audio >}}

**This release includes security fixes; please upgrade as soon as you can.** Navidrome v0.65.0 also brings revocable sign-in keys for music players, album grouping settings for each library, and a Recently Added list that puts newly discovered music first. There are three new themes, an official Docker Hub repository, and fixes for playback, playlists and downloads.

## Security fixes

This release fixes ten reported vulnerabilities, along with additional security hardening:

- **Reverse-proxy sign-in:** People using reverse-proxy authentication were at risk of unauthorized account changes and data access. Requests from other websites can no longer use that sign-in. [Advisory](https://github.com/navidrome/navidrome/security/advisories/GHSA-3hm7-69hm-4hf2)
- **Unsafe artwork:** Servers with non-image content disguised as artwork in their music folders could serve pages that ran in Navidrome's browser context. Artwork is now served with safer restrictions. [Advisory](https://github.com/navidrome/navidrome/security/advisories/GHSA-p925-5546-cm9h)
- **User account creation:** An administrator-created account could interfere with database queries. User IDs are now handled safely. [Advisory](https://github.com/navidrome/navidrome/security/advisories/GHSA-gx9x-2w9v-v2xp)
- **Oversized playlists and requests:** Large playlist uploads and other requests could exhaust server memory. Playlist imports are now limited to 32 MiB and 50,000 entries, and other affected requests also have limits. [Advisory](https://github.com/navidrome/navidrome/security/advisories/GHSA-m3j8-3976-825c)
- **Jellyfin connection messages:** A signed-in user could exhaust server memory through oversized messages. Message sizes are now limited. [Advisory](https://github.com/navidrome/navidrome/security/advisories/GHSA-gp4g-w3gv-xx8j)
- **Radio image file deletion:** An administrator could cause files outside the radio image folder to be deleted. Radio image handling now prevents this. [Advisory](https://github.com/navidrome/navidrome/security/advisories/GHSA-qr9q-rh4p-x3wh)
- **Radio image permissions:** Non-admin users could change or delete radio cover images. These changes now require administrator permission before any files are touched. [Advisory](https://github.com/navidrome/navidrome/security/advisories/GHSA-8957-8hcp-m77v)
- **Jukebox library access:** When non-admin users had jukebox access, they could expose track metadata from libraries they were not allowed to see. Jukebox now respects their library access. [Advisory](https://github.com/navidrome/navidrome/security/advisories/GHSA-mr2v-g4gx-px4m)
- **Gravatar privacy:** Servers using Gravatar could reveal other users' email hashes and confirm their usernames. Avatar requests now answer only for the signed-in user. [Advisory](https://github.com/navidrome/navidrome/security/advisories/GHSA-p6mr-46rr-2q46)
- **Plugin storage limits:** Plugins could exceed their storage allowance. The limit now accounts for all stored keys as well as their contents. [Advisory](https://github.com/navidrome/navidrome/security/advisories/GHSA-f5v9-r3r2-225c)
- **Oversized lyrics files:** External lyrics files larger than 1 MiB are now ignored with a warning, preventing them from exhausting server memory. [#6576](https://github.com/navidrome/navidrome/pull/6576)
- **Artist search privacy:** Searches restricted to one library no longer return artists found only in another library. [#6415](https://github.com/navidrome/navidrome/pull/6415)
- **Secrets in debug output:** Last.fm credentials and the Prometheus password are now hidden in debug configuration output. [#6233](https://github.com/navidrome/navidrome/pull/6233)

The release notes mark the advisories as draft at the time of writing. Their links become accessible when published; the fixes are already included.

## Before you upgrade

- **Last.fm is no longer a default metadata source.** Last.fm is changing free API keys to support scrobbling only. Scrobbling is unaffected. If your key still supports metadata and you want to keep using it, add `lastfm` back to `Agents`. [#6571](https://github.com/navidrome/navidrome/pull/6571)
- **Recently Added now uses discovery time.** Albums and songs are ordered by when Navidrome first found them. To use file creation or modification dates instead, set `RecentlyAddedBy` to `birth` or `modtime`. The old `RecentlyAddedByModTime` option is deprecated; an existing `true` value still maps to `modtime`. [#6545](https://github.com/navidrome/navidrome/pull/6545)
- **New libraries get improved album grouping.** Mixed-format albums are less likely to split into separate albums. Existing libraries keep their grouping and album IDs. To apply the new default to an existing library, clear its **Album grouping** override in library settings; this triggers a full rescan of that library. [#6473](https://github.com/navidrome/navidrome/pull/6473)
- **Movement numbers and counts need a full scan.** Run one if you want this newly supported information to appear for existing files. [#6357](https://github.com/navidrome/navidrome/pull/6357)
- **Ratings must be between 0 and 5.** Clients sending ratings outside that range will now have them rejected rather than stored. [#6413](https://github.com/navidrome/navidrome/pull/6413)
- **Short tracks are skipped for Last.fm scrobbling by default.** Songs lasting 30 seconds or less are not scrobbled. Set `LastFM.MinScrobbleDuration` to `0` if you want all songs scrobbled. [#5992](https://github.com/navidrome/navidrome/pull/5992)

## Sign in to players with revocable keys

Compatible OpenSubsonic players can now sign in with their own key instead of your password. Each player can have a separate key, and you can revoke any key at any time. [#6219](https://github.com/navidrome/navidrome/pull/6219)

## Organize each library your way

Each library can now use its own album and track grouping settings. In the library edit screen, choose the global settings, folder-based grouping or a custom rule, without re-tagging your files. Only the library whose setting changes gets a full rescan. [#6252](https://github.com/navidrome/navidrome/pull/6252)

Recently Added now puts music Navidrome has just discovered at the top, even when the files themselves are old. The song list's **Date added** column also matches the date used for sorting. [#6545](https://github.com/navidrome/navidrome/pull/6545), [#6555](https://github.com/navidrome/navidrome/pull/6555)

## More ways to browse and personalize

The album list has a new **Played** filter to help you browse by listening history. [#6207](https://github.com/navidrome/navidrome/pull/6207)

Three themes join the selection: **Solarized Light**, **Solarized Dark** and **Cave**. [#6280](https://github.com/navidrome/navidrome/pull/6280), [#6374](https://github.com/navidrome/navidrome/pull/6374)

{{< release-media id="pr6280-1" alt="Album grid in the Solarized Light theme" >}}

{{< release-media id="pr6374-1" alt="Album grid in the Cave theme" >}}

A new **Date Format** setting lets dates follow either your interface language or your browser's format. The share player also gains a volume control, so listeners can adjust the level directly. [#6263](https://github.com/navidrome/navidrome/pull/6263), [#6451](https://github.com/navidrome/navidrome/pull/6451)

## Radio in Jellyfin-compatible players

Your internet radio stations are now available as Live TV radio channels through Jellyfin-compatible clients. [#6528](https://github.com/navidrome/navidrome/pull/6528)

## An official Docker Hub home

Docker images are now published at **`navidrome/navidrome`**. The existing `deluan/navidrome` and GHCR images still receive the same images and tags, so there is no need to switch immediately. [#6327](https://github.com/navidrome/navidrome/pull/6327)

## Smoother everyday listening

- **Resume your queue:** The saved queue plays again after reopening the browser, and the player remembers its play mode across reloads. [#6524](https://github.com/navidrome/navidrome/pull/6524), [#6433](https://github.com/navidrome/navidrome/pull/6433)
- **Edit playlists more reliably:** Removing a song now removes the correct visible entry. Adding an artist to a playlist also includes albums where they share the album-artist credit. [#6468](https://github.com/navidrome/navidrome/pull/6468), [#6241](https://github.com/navidrome/navidrome/pull/6241)
- **Play DSD on more clients:** DSD conversion uses a more compatible sample rate for players that do not declare a limit, and a separate issue with incorrectly converted DSD files is fixed. [#6367](https://github.com/navidrome/navidrome/pull/6367)
- **Download in the format you chose:** Explicit download formats now take priority over player conversion settings, and downloads of newly converted tracks no longer break because of an estimated file size. [#6446](https://github.com/navidrome/navidrome/pull/6446), [#6449](https://github.com/navidrome/navidrome/pull/6449)
- **Keep local listening counts:** Plays are recorded locally even when external scrobbling is disabled for that player. [#6387](https://github.com/navidrome/navidrome/pull/6387)
- **Get lyrics more reliably:** Lyrics requests are faster, and external lyrics files can be found when their filenames use a different Unicode representation. [#6535](https://github.com/navidrome/navidrome/pull/6535), [#6062](https://github.com/navidrome/navidrome/pull/6062)

## Credits

[@deluan](https://github.com/deluan) contributed player-key authentication, per-library grouping, date and player improvements, Docker publishing, and many of the fixes covered here. Player-key authentication builds on earlier work by [@amCap1712](https://github.com/amCap1712).

Thank you to [@daviddavo](https://github.com/daviddavo) for the Played filter, [@Rucolastico](https://github.com/Rucolastico) for the Solarized themes, [@tcarrondo](https://github.com/tcarrondo) for Cave, [@timonet7](https://github.com/timonet7) for the Last.fm duration setting, and [@ump45nose](https://github.com/ump45nose) for rating validation and library-scoped search fixes.

Thanks also to [@chrisdebian](https://github.com/chrisdebian) for playlist removal fixes, [@DawidKrynski](https://github.com/DawidKrynski) for co-credited artist handling, [@junkerderprovinz](https://github.com/junkerderprovinz) for DSD playback improvements, [@kgarner7](https://github.com/kgarner7) for local play counts and the plugin storage fix, [@mrsobakin](https://github.com/mrsobakin) for faster lyrics requests, and [@56steve](https://github.com/56steve) for lyrics filename matching.

Thank you to the security researchers who reported these vulnerabilities responsibly: [@dylanzonix](https://github.com/dylanzonix), [@fonsow](https://github.com/fonsow), [@espro](https://github.com/espro), [@hwi-yong](https://github.com/hwi-yong), [@chrisdebian](https://github.com/chrisdebian), [@thaidn](https://github.com/thaidn), [@senti-man](https://github.com/senti-man), [@d3do-23](https://github.com/d3do-23), [@Hama1cco](https://github.com/Hama1cco) and [@kgarner7](https://github.com/kgarner7).

## Support Navidrome ❤️ {#support-navidrome}

Navidrome is free and open source, and releases like this one happen thanks to the support of
some **awesome people**. Want to be one of them? You can back the project on
[Open Collective](https://opencollective.com/navidrome), or support the lead developer on
[Ko-fi](https://ko-fi.com/deluan).

Don't want to set up and run Navidrome yourself? One of our
[hosting partners](/docs/installation/managed/) can run it for you, and part of what you pay
goes to the project.

For technical details, such as API, plugin and command line changes, read the
[full release notes on GitHub](https://github.com/navidrome/navidrome/releases/tag/v0.65.0).
