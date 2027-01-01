---
title: "Discover and Rediscover Your Music"
linkTitle: "Discover & Rediscover"
weight: 12
description: >
  Community plugins that build mixes and playlists from your listening, your files, or ListenBrainz recommendations
---

A large library is easy to stop exploring. You play the same albums, and the rest of the collection goes quiet. Several
community projects help with this. They do not all work the same way, so it helps to start from what you want:

| I want to...                                                         | Try                                                                     | Ideas come from                   |
|----------------------------------------------------------------------|-------------------------------------------------------------------------|-----------------------------------|
| Hear favourites I have not played in months                          | [NaviBeat Mixes](#navibeat-mixes) (Rediscover, Weekly Discovery)        | My own listening history          |
| Get fresh mixes every day, built from my own habits                  | [NaviBeat Mixes](#navibeat-mixes) (time-of-day mixes, Daily Mix, radios) | My own listening history          |
| Start from one song and hear more that _sounds_ like it              | [AudioMuse-AI](#audiomuse-ai) (Instant Mix, similar songs)              | The audio in my own files         |
| Search by mood or audio clip, or get daily mood mixes                | [Undertone](#undertone) (Vibe Search, Vibe Mixes, Instant Mix)          | The audio in my files and history |
| Get recommendations based on what other listeners play              | [ListenBrainz playlist importer](#listenbrainz-playlist-importer)      | ListenBrainz, an outside service  |
| Build simple rules myself, with no plugin                            | [Smart Playlists](#no-plugin-smart-playlists)                           | Rules I write                     |

{{% alert color="warning" title="Third-Party Projects" %}}
All the plugins on this page are developed and maintained by the community, **not** by the Navidrome team. They run in
Navidrome's [plugin sandbox](/docs/usage/features/plugins/#security), but you should still review each project's
documentation and source code before installing it. Report problems with a plugin in its own repository.
{{% /alert %}}

## Discovery and rediscovery

These tools fall into two groups. The difference matters for privacy, for setup, and for what you can expect.

- **Rediscovery** uses only what is already on your server: your play counts, your stars and ratings, and the audio
  in your files. Your listening data stays on your server, unless you turn on an optional sharing feature such as
  NaviBeat's Wrapped sharing. The result is music you already own, brought back to the front.
  [NaviBeat Mixes](#navibeat-mixes), [AudioMuse-AI](#audiomuse-ai) and [Undertone](#undertone) work this way.
- **External discovery** asks an outside service what you might like. That service knows what many other people
  listen to, so it can point you to music you would not find from your own history. You must share your listening
  with that service first. The [ListenBrainz playlist importer](#listenbrainz-playlist-importer) works this way.

{{% alert title="Navidrome plays only what is in your library" %}}
None of these tools download or stream music from anywhere else. A playlist in Navidrome can only hold songs that
are in your library. External discovery picks _which_ of your songs to suggest. To hear music you do not own, use
the recommendation service's own website, then add the music to your library yourself.
{{% /alert %}}

All four projects are [Navidrome plugins](/docs/usage/features/plugins/). The install steps are the same for each:
download the `.ndp` file, put it in your plugins folder, then enable and configure the plugin in **Settings > Plugins**.
See [Installing Plugins](/docs/usage/features/plugins/#installing-plugins) for details. Make sure plugins are enabled
in your configuration (they are by default):

```toml
Plugins.Enabled = true
```

The playlists these plugins create are ordinary Navidrome playlists. They show in the web UI and in every Subsonic
client, with nothing to install on the client.

## Rediscover your library

### NaviBeat Mixes

[NaviBeat Mixes](https://github.com/nenadjokic/navibeat-mixes) builds a set of personal playlists for each user, from
how that user actually listens. It uses only data from your Navidrome server, and it needs no outside service.

Some of the playlists it can create:

- **Rediscover**: songs you starred, or played many times, that you have not played for at least a month.
- **Weekly Discovery**: songs you own, played once or twice, then forgot.
- **Morning, Afternoon, Evening, Night**: what you usually play at that time of day.
- **Daily Mix**, **Artist Radio**, **Genre Radio** and **decade mixes**: built around your top artists, genres and
  decades. Their contents rotate every week, so you hear a different part of your library.
- **New Music**, **On Repeat**, **Your Essentials** and **Your Loved Songs**.

Every mix is optional. You can turn off the ones you do not want in the plugin settings.

**Example:** you starred a lot of music two years ago, but you now listen mostly to new albums. Turn on NaviBeat
Mixes and open the **Rediscover** playlist the next day. It holds the old favourites you have left alone longest. The
playlists refresh every night, so you can pin them in your client and come back to them.

{{< imgproc navibeat-morning-mix Fit "1200x1200" >}}
A NaviBeat Mixes "Morning" playlist in the Navidrome web UI. The description says the mix is still learning.
Screenshot from the <a href="https://github.com/nenadjokic/navibeat-mixes">NaviBeat Mixes</a> project.
{{< /imgproc >}}

**Set it up:**

1. Download the `.ndp` file from the [releases page](https://github.com/nenadjokic/navibeat-mixes/releases). Each
   release has a file for each supported Navidrome version. The project's README says which file to pick and how to
   name it.
2. Install it, then open it in **Settings > Plugins**.
3. In the plugin's **Users Permission** card, select **Allow all users** or tick each user who should get mixes.
   A user who is not selected here gets no playlists. Navidrome does not let you enable the plugin until you
   select at least one user.
4. Enable the plugin.

**Limitations:**

- The time-of-day mixes need a few weeks of listening before they are personal. Until then they use your most
  played music, and the playlist description says so.
- A mix needs at least 10 songs. A user with very little listening history may get few or no playlists, and
  Rediscover stays empty until enough songs qualify.
- On slow hardware, a long library scan can make plugin calls time out. See the project's README for tuning options.
- The optional "Wrapped" sharing feature sends a small summary to `navibeat.app`. It is off by default.

### AudioMuse-AI

[AudioMuse-AI](/docs/usage/integration/audiomuse/) analyzes the sound of your music files (tempo, energy, timbre and
more) to find songs that _sound_ alike. It works from your own files, so it finds matches even for obscure or
unreleased music that no outside database knows about.

Use it when you want to explore from a starting point:

- **Instant Mix** in the Navidrome web UI: open any song's context menu and get a queue of songs that sound similar.
- **Similar songs and artist radio** in Subsonic clients, through the standard similar-songs and related-artists
  endpoints.

**Example:** you hear a song you had forgotten about and you like its mood. Select **Instant Mix** on it. The queue
holds songs from across your library with a similar sound, even from artists you rarely play.

{{< imgproc instant-mix Fit "1200x1200" >}}
Instant Mix in the song context menu of the Navidrome web UI.
{{< /imgproc >}}

**Limitations:**

- AudioMuse-AI is a separate service. You run it next to Navidrome, usually with Docker, and it needs its own
  database.
- It must analyze your library before it can find matches. The first analysis of a large library takes a long time.
- It does not look at your listening history. It answers "what sounds like this song?", not "what do I like?".

See the full [AudioMuse-AI setup guide](/docs/usage/integration/audiomuse/) for installation and troubleshooting.

### Undertone

[Undertone](/docs/usage/integration/undertone/) combines audio embeddings with your listening history in a single CPU-only Docker container (SQLite, no external database or GPU). It uses the open Apache-2.0 [vibe-embed](https://huggingface.co/Divi19/vibe-embed) model to embed your library locally.

Use it when you want both text/clip vibe search and personal mood mixes:

- **Playlist Builder** in the Undertone web UI: describe a mood in plain text (including exclusions like "no vocals") or upload an audio clip, preview tracks and save playlists straight to Navidrome.
- **Automatic per-user mixes**: **Undertone Vibe Mix** (multi-mood mixes built from your taste clusters) and **Undertone Rediscover** (unplayed tracks matching your taste) refresh on a schedule.
- **Instant Mix and sonic similarity**: powers Instant Mix, similar songs and OpenSubsonic `sonicSimilarity` endpoints directly inside Navidrome and compatible Subsonic clients.

**Limitations:**

- Undertone runs as a separate Docker container next to Navidrome (requires Navidrome 0.62 or newer).
- It must embed your library on first run (roughly 1 song per second on 4 CPU threads) before search and mixes cover all tracks.

See the full [Undertone setup guide](/docs/usage/integration/undertone/) for installation and troubleshooting.

### No plugin: Smart Playlists

Navidrome's built-in [Smart Playlists](/docs/usage/features/smart-playlists/) can do simple rediscovery with no
plugin at all. For example, this playlist holds 50 random loved songs that you have not played in six months:

```json
{
  "name": "Forgotten Favourites",
  "all": [
    { "is": { "loved": true } },
    { "notInTheLast": { "lastPlayed": 180 } }
  ],
  "sort": "random",
  "limit": 50,
  "refreshDelay": "1d"
}
```

Smart Playlists follow fixed rules that you write. The plugins above use more signals and change their contents
for you over time.

## Discover with outside recommendations

### ListenBrainz playlist importer

[ListenBrainz](https://listenbrainz.org/) is an open music service run by the MetaBrainz Foundation. It records what
you listen to, and it creates recommendation playlists from your history and from what similar listeners play.
The [ListenBrainz playlist importer](https://github.com/kgarner7/navidrome-listenbrainz-daily-playlist) plugin copies
those playlists into Navidrome every day, for each user you configure.

It can import:

- **Daily Jams** (`daily-jams`) and **Weekly Jams** (`weekly-jams`): music you are likely to enjoy, based on your
  history. To get Daily Jams, follow the [`troi-bot`](https://listenbrainz.org/user/troi-bot/) user on ListenBrainz.
- **Weekly Exploration** (`weekly-exploration`): music that ListenBrainz thinks is new to you.
- Any other ListenBrainz playlist, by its playlist ID.

**Example:** set up the plugin for your user with the `weekly-exploration` source. Each week, a "Weekly Exploration"
playlist appears in Navidrome. It holds the songs from your ListenBrainz recommendations that are in your library,
including songs you may have added and never played.

{{< imgproc listenbrainz-weekly-exploration Fit "1200x1200" >}}
A ListenBrainz Weekly Exploration playlist, imported into Navidrome by the plugin.
{{< /imgproc >}}

**Set it up:**

1. Create a [ListenBrainz](https://listenbrainz.org/) account for each user.
2. Send your listens to ListenBrainz, so it has history to work from. The easiest way is Navidrome's built-in
   [ListenBrainz scrobbling](/docs/usage/features/scrobbling/#listenbrainz).
3. Download `listenbrainz-daily-playlist.ndp` from the
   [releases page](https://github.com/kgarner7/navidrome-listenbrainz-daily-playlist/releases), install it, then open
   it in **Settings > Plugins**.
4. Select the users in the plugin's user permission card, and the libraries those users need in its library
   permission card. Navidrome does not let you enable the plugin until both are set.
5. Enable the plugin.
6. In the plugin settings, add one entry for each user: the Navidrome username, the ListenBrainz username, and the
   playlists to import. Set the hour of the day when the plugin fetches the playlists.

**Limitations:**

- Recommended songs that you do not own are left out, so imported playlists can be much shorter than on
  ListenBrainz. Navidrome matches each song by its MusicBrainz ID (MBID) first, then by title and artist. Matching
  by title and artist is less exact, so tagging your library with
  [MusicBrainz Picard](https://picard.musicbrainz.org/) gives the best results. See
  [Tagging Guidelines](/docs/usage/library/tagging/).
- ListenBrainz needs some listening history before its recommendations are useful.
- Your listening data goes to ListenBrainz, an outside service. The plugin itself only talks to
  `api.listenbrainz.org`.
- If a playlist with the same name already exists for that user, the plugin overwrites it. Use names that are only
  for imported playlists.
- The optional "Generate playlist" feature builds a playlist on your server, but it is experimental and slow on
  large libraries.

## Comparison

|                           | NaviBeat Mixes                  | AudioMuse-AI                     | Undertone                                | ListenBrainz playlist importer           |
|---------------------------|---------------------------------|----------------------------------|------------------------------------------|------------------------------------------|
| Type                      | Rediscovery                     | Rediscovery                      | Rediscovery                              | External discovery                       |
| Based on                  | Your plays, stars and ratings   | The sound of your files          | Audio embeddings and listening history   | ListenBrainz recommendations             |
| Data leaves your server   | No (optional Wrapped sharing)   | No                               | No (model downloaded once from HF)       | Yes, your listens go to ListenBrainz     |
| Extra service to run      | None                            | AudioMuse-AI stack               | Single Undertone container (SQLite)      | None (needs a ListenBrainz account)      |
| What you get              | Up to 23 playlists per user     | Instant Mix and similar songs    | Vibe search, mood mixes and Instant Mix  | Imported playlists per user              |
| Works on day one          | Partly; some mixes need weeks   | After the first analysis         | After the first indexing pass            | After ListenBrainz has your history      |
| Library needs             | Nothing special                 | Nothing special                  | Nothing special (Navidrome 0.62+)        | MBID tags help                           |
| Project                   | [GitHub](https://github.com/nenadjokic/navibeat-mixes) | [GitHub](https://github.com/NeptuneHub/AudioMuse-AI) | [GitHub](https://github.com/Divi19/Undertone) | [GitHub](https://github.com/kgarner7/navidrome-listenbrainz-daily-playlist) |

You can use these tools together. For example, NaviBeat Mixes for daily listening, AudioMuse-AI for "more like
this", and ListenBrainz for a weekly outside view.

To find more community plugins, see [Finding Plugins](/docs/usage/features/plugins/#finding-plugins).
