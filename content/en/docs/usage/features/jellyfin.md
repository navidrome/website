---
title: "Jellyfin Clients (Experimental)"
linkTitle: "Jellyfin clients"
weight: 70
description: >
  Connect Jellyfin music clients, like Finamp and Jellify, to Navidrome
---

You can use music apps made for [Jellyfin](https://jellyfin.org/) to play your Navidrome library. You do not need a Jellyfin
server.

We test with [Finamp](https://github.com/jmshrv/finamp), [Jellify](https://github.com/Jellify-Music/App), and
[Feishin](https://github.com/jeffvli/feishin). Other Jellyfin music clients may work too.

{{% alert color="warning" title="Experimental" %}}
This feature is new, and some parts of a client may not work yet. If you find a problem, see
[Troubleshooting](#troubleshooting).
{{% /alert %}}

## Turn on the Jellyfin API

1. Add this line to your [configuration file](/docs/usage/configuration/options/#configuration-file):

   ```toml
   Jellyfin.Enabled = true
   ```

   Or set this environment variable:

   ```bash
   ND_JELLYFIN_ENABLED=true
   ```

2. Restart Navidrome.

The address for Jellyfin clients is the address of your server with `/jellyfin` at the end, for example
`http://192.168.1.10:4533/jellyfin`. If you set a `BaseUrl`, the path goes after it, for example
`https://example.com/music/jellyfin`.

## Connect a client

1. In the client, add a new server.
2. Enter the server address with `/jellyfin` at the end.
3. Log in with your Navidrome username and password. Navidrome API keys do not work in Jellyfin clients.

### Log in with Quick Connect {#quick-connect}

With Quick Connect, you do not need to type your password on the new device. It is on by default.

1. In the client, choose **Quick Connect**. The client shows a 6-digit code.
2. In the Navidrome web UI, open the user menu (top right) and click **Quick Connect**. You can also use a Jellyfin client
   where you are already logged in.
3. Type the code. Navidrome shows the app and the device that asked for it.
4. Check that this is your app and your device, then approve. The client logs in with your user.

A code works one time only. It expires after 10 minutes, or when Navidrome restarts.

To turn off Quick Connect, set this option:

```toml
Jellyfin.QuickConnect = false
```

### Show users on the login screen {#login-screen-user-list}

Some clients can show a list of users on the login screen, so you tap a name and type only the password. Anyone who can reach
your server can see this list without a login, so Navidrome shows no users by default. To show some users, list their usernames:

```toml
Jellyfin.ExposedPublicUsers = "alice, bob"
```

### Log out of all clients {#sessions}

A client stays logged in until you log out, or until your password or username changes. If you lose a device, change your
password in Navidrome. This logs out all your Jellyfin clients.

## Change the settings of a client

Each client that connects shows up in the Navidrome web UI, in the user menu, under **Players & API keys**. There you can:

- Set a transcoding format or a maximum bit rate for that client. This has no effect when the client asks for the original
  file. For example, Finamp plays the original file until you turn on transcoding in the Finamp settings. For Finamp, use the
  `mp3` or `aac` format.
- Choose if its plays are sent to Last.fm, ListenBrainz, and other external services.

Two devices with the same app and the same device name share these settings.

## Find the server automatically {#finding-the-server-on-your-network}

Some clients can find the server on your local network, so you do not need to type the address. This is off by default, because
a Jellyfin server on the same machine uses the same port. To turn it on, set this option:

```toml
Jellyfin.AutoDiscovery = true
```

Navidrome then listens on UDP port 7359. If another program already uses that port, Navidrome logs a warning and keeps
running without discovery.

Navidrome sends the client the address in your `BaseUrl`, if it has a host. If not, it sends its own IP address and `Port`. If
clients find the server but cannot connect to it, set `BaseUrl` to the address that clients must use.

{{% alert color="warning" %}}
Keep UDP port 7359 on your local network. Do not forward it from the internet.
{{% /alert %}}

### Docker

Clients find the server with a broadcast message. On Linux, Docker does not send broadcast messages to a container in
the default (bridge) network mode, even if you publish port 7359. You must use host networking:

```yaml
services:
  navidrome:
    image: navidrome/navidrome:latest
    network_mode: host
    environment:
      ND_JELLYFIN_ENABLED: "true"
      ND_JELLYFIN_AUTODISCOVERY: "true"
    # ...keep your user, volumes and other settings
```

With the `docker` command line tool, use `--network host`.

With host networking, Docker ignores the `ports` section. Navidrome uses the ports of the host directly: `4533` for the
web UI and API, and UDP `7359` for discovery.

If you cannot use host networking, do not turn on this option, and type the server address in the client.

## Use a reverse proxy with its own login

If your reverse proxy asks users to log in before they reach Navidrome, Jellyfin clients cannot connect. They do not support
[externalized authentication](/docs/usage/integration/authentication/). Configure your proxy to let requests to `/jellyfin/*`
pass without that login. If your `BaseUrl` has a path, put it first, for example `/music/jellyfin/*`. Navidrome then checks
the login of the client itself, so each user needs a Navidrome password or [Quick Connect](#quick-connect).

## What works

- **Libraries.** Each Navidrome library that you can access shows up as a music library in the client.
- **Browsing and search.** Artists, albums, songs, genres, and playlists. Clients can filter by year and record label.
- **Favorites and ratings** for songs, albums, artists, and playlists.
- **Playlists.** Create, rename, reorder, add and remove songs, change the cover, and delete.
- **Streaming**, with transcoding and ReplayGain.
- **Lyrics**, from the same sources as the web UI.
- **Play counts and scrobbling** to Last.fm, ListenBrainz, and scrobbler plugins.
- **Instant Mix** from a song, album, artist, playlist, or genre.
- **Internet radio.** Your Navidrome radio stations show up as Live TV radio channels, in clients that support them. Plays of a
  station are not scrobbled.
- **Sonic similarity.** With a plugin such as [AudioMuse-AI](/docs/usage/integration/audiomuse/), some clients, like
  [Symfonium](https://symfonium.app/), can find songs that sound similar.

Each client supports only some of these features.

## Known limitations

- Video, live TV (except internet radio), and the Jellyfin dashboard are not available.
- You cannot add, remove, or reorder songs in [smart playlists](/docs/usage/features/smart-playlists/), or in playlists that
  Navidrome keeps in sync with a file.
- In Jellify, you cannot remove or reorder songs in a playlist. Use another client or the Navidrome web UI.
- The list of genres shows the genres of all your libraries, even when you open only one library.
- Ratings have 5 stars. If a client uses a scale from 0 to 10, Navidrome rounds the value.
- Clients do not see changes in the library immediately. You may need to refresh the client.
- If you set `EnableDownloads = false`, Feishin cannot play songs through the Jellyfin API, unless you turn on transcoding in
  Feishin. Some clients, like Finamp, can still save songs, because they use the same address to play and to save.

## Configuration options

See the `Jellyfin.*` options in the [list of configuration options](/docs/usage/configuration/options/).

## Troubleshooting

**The client does not find the server.** Check that the address ends with `/jellyfin`. Then open
`<address>/System/Info/Public` in a browser, for example `http://192.168.1.10:4533/jellyfin/System/Info/Public`. If you do not
see a short text with the name of your server, check that `Jellyfin.Enabled` is `true`, and that you restarted Navidrome.

**You cannot log in, but the password is correct.** After 5 login requests in 20 seconds, Navidrome blocks new ones for a short time.
Wait a minute and try again. See [Limit login attempts](/docs/usage/admin/security/#limit-login-attempts).

**A screen or a feature does not work.** The client may need something that Navidrome does not support yet:

1. Set `LogLevel = "debug"` and restart Navidrome.
2. Use the feature in the client again.
3. Look for lines with `Jellyfin API: unhandled route` in the Navidrome log.
4. [Open an issue](https://github.com/navidrome/navidrome/issues) with the name of the client and these lines.

If you develop a client, see the [Jellyfin API page for developers](/docs/developers/jellyfin-api/).
