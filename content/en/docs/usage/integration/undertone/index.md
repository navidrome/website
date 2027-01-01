---
title: "Undertone"
linkTitle: "Undertone"
weight: 16
description: >
  Single-container, CPU-only vibe search, multi-mood daily mixes and sonic similarity for Navidrome
---

[Undertone](https://github.com/Divi19/Undertone) is a self-hosted music discovery and recommendation sidecar that embeds the audio of your library locally on CPU using the Apache-2.0 [vibe-embed](https://huggingface.co/Divi19/vibe-embed) ONNX model (trained on Creative Commons and public-domain music). It stores everything in a single SQLite database with no PostgreSQL, Redis or GPU required.

It integrates with Navidrome through a WebAssembly [plugin](/docs/usage/features/plugins/) (`undertone.ndp`). Once set up, you get:

- **Instant Mix and similar songs** in the Navidrome web UI and Subsonic clients through `MetadataAgent` (`getSimilarSongs`/`getSimilarSongs2`)
- **OpenSubsonic `sonicSimilarity` endpoints** (`getSonicSimilarTracks` and `findSonicPath`) for clients that support sonic similarity
- **Automatic playlists** written directly to Navidrome for each user: **Undertone Vibe Mix** (multi-mood mixes built from your listening clusters), **Undertone Rediscover** (unplayed tracks matching your taste) and any saved prompt playlists from the Undertone web UI
- **Web UI** on port `7878` with natural-language vibe search (including negations like "no vocals"), audio-clip search, Taste Clusters and an interactive 2D Vibe Map

{{% alert color="warning" title="Third-Party Project" %}}
Undertone and its Navidrome plugin are developed and maintained by the community, **not** by the Navidrome team. Review the project documentation and source code before installing, and report issues in the [Undertone repository](https://github.com/Divi19/Undertone).
{{% /alert %}}

To compare Undertone with other community tools for exploring your library, see [Discover and Rediscover Your Music](/docs/usage/integration/discover-music/).

## Requirements

- **Navidrome 0.62 or newer** (required for the plugin task queue and `sonicSimilarity` support).
- Docker and Docker Compose (`linux/amd64` or `linux/arm64`) with about 2 GB of free RAM.
- Navidrome and Undertone must be able to reach each other over the network.

## Step 1: Configure Navidrome

Enable plugins and list `undertone` first in `ND_AGENTS` so Navidrome uses Undertone for Instant Mix and Similar Songs (OpenSubsonic `sonicSimilarity` does not require `ND_AGENTS`, as Navidrome picks the first plugin with that capability automatically):

```yaml
services:
  navidrome:
    image: navidrome/navidrome:latest
    ports:
      - "4533:4533"
    environment:
      - ND_PLUGINS_ENABLED=true
      - ND_AGENTS=undertone,lastfm,deezer
    volumes:
      - ./data:/data
      - /path/to/music:/music:ro
```

Restart Navidrome after changing these settings.

## Step 2: Install the plugin

1. Download `undertone.ndp` from the [Undertone releases page](https://github.com/Divi19/Undertone/releases/latest).
2. Copy `undertone.ndp` into your Navidrome plugins folder (`<DataFolder>/plugins` by default).
3. Restart Navidrome or click **Rescan** on the **Settings > Plugins** page.

## Step 3: Configure plugin settings and permissions

In the Navidrome web UI, open **Settings > Plugins**, select **undertone** and configure:

- **Undertone Sidecar URL**: the address where Navidrome can reach Undertone, for example `http://undertone:7878`.
- **Shared Plugin Secret**: any long random string. You will use this exact same value for `SERVER_API_KEY` in Undertone.

Then configure permissions and enable the plugin:

1. Under **Users Permission**, turn on **Allow all users** (or pick specific users).
2. Under **Libraries Permission**, grant access to the music libraries Undertone should index.
3. Enable the plugin.

## Step 4: Create a Navidrome service account

Create a **non-admin** Navidrome user dedicated to Undertone (for example `undertone-service`) and grant it access to your music libraries. Undertone uses this account only for streaming previews, fetching cover art and downloading tracks when direct file paths are unavailable. You will pass its credentials as `NAVIDROME_USER` and `NAVIDROME_PASSWORD`.

## Step 5: Deploy Undertone with Docker Compose

Create a `docker-compose.yml` using `ghcr.io/divi19/undertone:1.0.1` on port `7878`:

```yaml
services:
  undertone:
    image: ghcr.io/divi19/undertone:1.0.1
    container_name: undertone
    user: "1000:1000"
    ports:
      - "7878:7878"
    environment:
      - SERVER_TYPE=navidrome
      - SERVER_URL=http://navidrome:4533
      - SERVER_API_KEY=<same secret as Shared Plugin Secret>
      - NAVIDROME_USER=<non-admin service account>
      - NAVIDROME_PASSWORD=<service account password>
      - MUSIC_PATH_MAP=/music:/music
      - SYNC_ON_START=true
      - SCHEDULE_CRON=0 4 * * *
      - INDEX_THREADS=2
    volumes:
      - /path/to/your/music:/music:ro
      - ./vibe-data:/data
    restart: unless-stopped
```

Start the container with `docker compose up -d`, then open `http://<your-server>:7878` and sign in with your regular Navidrome account. The **Status & Doctor** page shows indexing progress (roughly 1 song per second on 4 CPU threads on first run).

## Optional: Direct file reads for faster indexing

By default Navidrome hides real filesystem paths from Subsonic clients, so Undertone falls back to streaming each song once as a 192 kbps MP3 during initial indexing. On a trusted home network you can set `ND_SUBSONIC_DEFAULTREPORTREALPATH=true` on Navidrome and match `MUSIC_PATH_MAP` to your mounted `:ro` music directory so Undertone reads your local audio files directly without transcoding.

## Troubleshooting

- **Instant Mix or Similar Songs not using Undertone**: verify `ND_AGENTS=undertone,lastfm,deezer` is set on Navidrome and that you restarted Navidrome after adding it.
- **`401 Unauthorized` in logs**: confirm **Shared Plugin Secret** in Navidrome matches `SERVER_API_KEY` in Undertone.
- **No tracks showing up for a user**: confirm the user and their libraries are enabled in the plugin's **Users Permission** and **Libraries Permission** cards, and check **Status & Doctor** in the Undertone web UI.
