---
title: "External Integrations (A.K.A. Agents)"
linkTitle: "External Integrations (Agents)"
date: 2017-01-04
weight: 10
description: >
  Configure Navidrome to get information and images from external services
aliases:
  - /docs/usage/external-integrations/
---

Navidrome uses external services (through **agents**) to enrich your music library with artist biographies, images, album covers, similar artists, and more. Multiple agents can be configured, and they are tried in priority order. If one fails or returns no results, the next one is tried.

## How Agents Work

The `Agents` [config option](/docs/usage/configuration/options/#:~:text=Agents) controls which agents are enabled and in what order. It accepts a comma-separated list of agent names.

The default is `"deezer,listenbrainz"`, meaning Deezer is tried first, then ListenBrainz. The `lastfm` agent is not in the default list. To use it, see [Last.fm](#lastfm). A built-in `local` agent is always appended automatically as a final fallback.

To disable a specific agent, either remove it from the `Agents` list or set its individual `*.Enabled` option to `false`. To disable **all** external integrations at once, set `EnableExternalServices` to `false`.

## ListenBrainz

ListenBrainz provides metadata based on MusicBrainz data and community listening statistics. It works best when your music files have MusicBrainz IDs in their tags.

**Provides:** Artist URLs, similar artists, top songs, similar songs

**Configuration:** Enabled by default, no setup required for metadata. To disable it, set `ListenBrainz.Enabled` to `false`.

ListenBrainz also supports [scrobbling](/docs/usage/features/scrobbling#listenbrainz), which requires per-user authorization.

## Deezer

Deezer's public API doesn't require API keys or authentication, making it the simplest external integration.

**Provides:** Artist images, artist biographies, similar artists, top songs, album covers

Navidrome uses a Deezer cover only if the album title and artist name match those in your library, ignoring case.

**Configuration:** Enabled by default, no setup required. To disable it, set `Deezer.Enabled` to `false` in your [configuration file](/docs/usage/configuration/options#configuration-file) or set the environment variable `ND_DEEZER_ENABLED` to `false`.

## Last.fm

Last.fm provides the broadest set of metadata among the built-in agents.

**Provides:** Artist biographies, artist images, similar artists, top songs, album covers, similar songs

**Configuration:** Requires API keys. Set the
[config options](/docs/usage/configuration/options/#:~:text=LastFM.ApiKey*-,ND_LASTFM_APIKEY,-Last.fm%20API)
`LastFM.ApiKey` and `LastFM.Secret`. You can obtain these values by creating an API account in Last.fm.

{{% alert color="warning" title="Last.fm Pro required for metadata" %}}
Starting December 1, 2026, Last.fm API keys from free accounts can only be used for scrobbling.
To fetch metadata from Last.fm, the account that owns your Navidrome server’s API key must have Last.fm Pro.
Creating a new API key also requires Last.fm Pro. Existing keys keep scrobbling without Pro.
For this reason, `lastfm` is not in the default `Agents` list.
See the [official announcement](https://support.last.fm/t/api-update-pro-will-not-be-required-to-use-scrobbling-methods/121188).
{{% /alert %}}

To create the API account:

1. Go to https://www.last.fm/api/account/create and create an API account. Only the _Application Name_ field is mandatory:
<p align="center">
<img width="500" src="/screenshots/lastfm-create-account.webp">
</p>

2. After submitting the form, you can get the _API Key_ and _Shared Secret_ from the _Account Created_ page:
<p align="center">
<img width="500" src="/screenshots/lastfm-account-created.webp">
</p>

3. Copy the values above to your [configuration file](/docs/usage/configuration/options#configuration-file) as `LastFM.ApiKey` and `LastFM.Secret` (or set them as environment variables `ND_LASTFM_APIKEY` and `ND_LASTFM_SECRET`)
4. To fetch metadata from Last.fm (Pro accounts only), add `lastfm` to the `Agents` option, for example `Agents = "deezer,lastfm,listenbrainz"` (or `ND_AGENTS`). You don't need this step for scrobbling.
5. After the configuration is done, you can set up [scrobbling](/docs/usage/features/scrobbling/#lastfm) for your user.

Last.fm can be completely disabled by setting `LastFM.Enabled` to `false`.

## Local Agent

The `local` agent is always active and serves as the final fallback. It provides top songs based on your own library's play counts and ratings. No external service is contacted.

## Extending with Plugins

Navidrome's external metadata capabilities can be extended through [plugins](/docs/usage/features/plugins#finding-plugins). Plugins can provide additional metadata agents for artist and album information and images, lyrics providers, and scrobblers. See the [Plugins documentation](/docs/usage/features/plugins) for more information.

One example is [AudioMuse-AI](/docs/usage/integration/audiomuse/), which provides similar songs and artists based on sonic analysis of your own files, powering Instant Mix and similar-song features without relying on external metadata services.
