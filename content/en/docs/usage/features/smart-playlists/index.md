---
title: How to Use Smart Playlists in Navidrome (Beta)
linkTitle: Smart Playlists (Beta)
date: 2017-01-02
weight: 10
description: >
  Learn how to create and manage Smart Playlists in Navidrome, a dynamic way to organize and enjoy your music collection.
aliases:
  - /docs/usage/smartplaylists/
---

Smart Playlists in Navidrome offer a dynamic way to organize and enjoy your music collection. Each one is defined by
a set of rules, written as a JSON object. Navidrome picks the tracks that match the rules, and updates the list as
your library and listening history change.

A Smart Playlist can come from two places:

- **An imported `.nsp` file.** You write the rules in a file with a `.nsp` extension, and the library scan imports
  it. The file is the source of the rules. See [Importing Smart Playlists](#importing-smart-playlists).
- **A client app, such as Feishin.** The client sends the rules to Navidrome through its API, and Navidrome stores
  them in its database. Navidrome does not create a `.nsp` file for these playlists. See
  [Creating Smart Playlists using the UI](#creating-smart-playlists-using-the-ui).

Both kinds use the same rules, [fields](#fields) and [operators](#operators). Where they differ is how you edit
them. See [Editing Smart Playlists](#editing-smart-playlists).

{{% alert color="warning" title="Beta Feature" %}}
Smart Playlists are currently in beta and may have some limitations. Please report any issues or suggestions in the
[Navidrome GitHub discussions](https://github.com/navidrome/navidrome/discussions).
{{%/alert%}}

## Creating Smart Playlists

To create a Smart Playlist, you need to define a JSON object with specific [fields](#fields)
and [operators](#operators) that describe the criteria for selecting tracks. To import it, save the JSON object in a
`.nsp` file. Here are some examples to get you started:

### Example 1: Recently Played Tracks

This playlist includes tracks played in the last 30 days, sorted by the most recently played.

```json
{
  "name": "Recently Played",
  "comment": "Recently played tracks",
  "all": [{ "inTheLast": { "lastPlayed": 30 } }],
  "sort": "lastPlayed",
  "order": "desc",
  "limit": 100
}
```

### Example 2: 80's Top Songs

This playlist features top-rated songs from the 1980s.

```json
{
  "all": [
    { "any": [{ "is": { "loved": true } }, { "gt": { "rating": 3 } }] },
    { "inTheRange": { "year": [1981, 1990] } }
  ],
  "sort": "year",
  "order": "desc",
  "limit": 25
}
```

### Example 3: Favourites

This playlist includes all loved tracks, sorted by the date they were loved.

```json
{
  "all": [{ "is": { "loved": true } }],
  "sort": "dateLoved",
  "order": "desc",
  "limit": 500
}
```

### Example 4: All Songs in Random Order

This playlist includes all songs in a random order. Note: This is not recommended for large libraries.

```json
{
  "all": [{ "gt": { "playCount": -1 } }],
  "sort": "random"
  // limit: 1000 // Uncomment this line to limit the number of songs
}
```

### Example 5: Multi-Field Sorting

This playlist demonstrates multiple sort fields - songs from the 2000s, sorted by year (descending), then by rating (descending), then by title (ascending).

```json
{
  "name": "2000s Hits by Year and Rating",
  "all": [{ "inTheRange": { "year": [2000, 2009] } }],
  "sort": "-year,-rating,title",
  "limit": 200
}
```

### Example 6: Library-Specific Playlist

This playlist includes only high-rated songs from a specific library (useful in multi-library setups).

```json
{
  "name": "High-Rated Songs from Library 2",
  "all": [{ "is": { "library_id": 2 } }, { "gt": { "rating": 4 } }],
  "sort": "-rating,title",
  "limit": 100
}
```

### Example 7: Percentage-Based Limit

This playlist includes 10% of all loved tracks, selected randomly. Use `limitPercent` instead of `limit` to specify a percentage of matching tracks (1-100). A minimum of 1 track is always returned when there are matches.

```json
{
  "all": [{ "is": { "loved": true } }],
  "sort": "random",
  "limitPercent": 10
}
```

### Example 8: Recently Added Albums, in Album Order

Sorting by the track-level `dateadded` scatters an album's tracks, because each track has its own timestamp. Sorting by `albumdateadded` keeps the album together and puts the most recently added albums first, while `discnumber` and `tracknumber` order the tracks within each album.

```json
{
  "name": "Recently Added Albums",
  "all": [{ "inTheLast": { "albumdateadded": 30 } }],
  "sort": "-albumdateadded,album,discnumber,tracknumber"
}
```

{{% alert title="Why the extra `album` sort field?" color="info" %}}
An album's "date added" is the oldest file creation date among its tracks. If you copied or restored many albums at once, they can end up with the *exact* same timestamp — and when albums tie, the following sort fields (`discnumber`, `tracknumber`) apply across all of them, interleaving their tracks. Adding `album` breaks the tie so each album stays together.
{{% /alert %}}

### Example 9: Daily Mix (stable for a day)

This playlist picks 20 random tracks played in the last 30 days, and keeps the same track list for a full day
before re-evaluating. Without `refreshDelay`, a playlist like this would change after every song you play,
which breaks offline caches. See [Refreshing Playlists](#refreshing-playlists) for details.

```json
{
  "name": "Daily Mix",
  "all": [{ "inTheLast": { "lastPlayed": 30 } }],
  "sort": "random",
  "limit": 20,
  "refreshDelay": "1d"
}
```

For playlists that bring back forgotten favourites, and for community plugins that build mixes for you, see
[Discover and Rediscover Your Music](/docs/usage/integration/discover-music/).

## Creating Smart Playlists using the UI

Navidrome's web UI does not have a rule editor yet. We plan to add one in a future release.

If you want a graphical way to create Smart Playlists, you can use [Feishin](https://github.com/jeffvli/feishin/), a
desktop/web client for Navidrome that has a rule editor:

{{< imgproc feishin_nsp_editor Fit "2000x2000" />}}

Feishin sends the rules to Navidrome through its API. Navidrome stores them in its database, and the playlist is
available in the Navidrome UI and in other clients as soon as you save it. No `.nsp` file is created, and no library
scan is needed. The user who creates the playlist owns it.

## Importing Smart Playlists

Smart Playlists are imported the same way as regular (`.m3u`) playlists, during the library scan. Place your `.nsp`
files in any folder in your library or the path specified by the `PlaylistsPath` configuration. Navidrome will
automatically detect and import these playlists. The [`AutoImportPlaylists`](/docs/usage/configuration/options/)
configuration option must be `true`, which is the default.

An imported Smart Playlist has its **Auto-import** option enabled. While it is enabled, the library scan imports the
`.nsp` file again after you change it. If you turn off **Auto-import** for the playlist in the Playlists list, scans
ignore changes to its file.
Only admins see this toggle. If you are not an admin, you must ask one to turn it off, even for your own playlists.

## Managing Smart Playlists

### Visibility and Ownership

- Visibility: To make a Smart Playlist accessible to all users, set it to 'public'. When referencing a playlist
  from another `.nsp` file (with `inPlaylist` and `notInPlaylist`), the playlist must be accessible to the smart
  playlist's owner: owners can reference their own playlists (public or private), any user can reference public
  playlists, and admins can reference any playlist. See [Referencing Other Playlists](#referencing-other-playlists)
  for details.
- Ownership: Smart Playlists imported from `.nsp` files are owned by the first admin user. Smart Playlists created in
  a client are owned by the user who created them. An admin can change the ownership in the Playlists view to allow
  other users to manage them.

### User-Specific Playlists

Smart Playlists based on user interactions (e.g., play count, loved tracks) are automatically updated based on
the owner's interactions. If you want personalized playlists for each user, create separate `.nsp` files for each user
and assign ownership accordingly, or let each user create their own Smart Playlists in a client.

### Refreshing Playlists

The track list of a Smart Playlist is not fixed. Navidrome evaluates the rules again, and refreshes the
track list, when the UI or any Subsonic client accesses the playlist. This ensures that the playlist is up-to-date
when you view it. To avoid unnecessary load, there is a minimum delay between refreshes.
This delay can be adjusted by setting the
[`SmartPlaylistRefreshDelay`](/docs/usage/configuration/options/#:~:text=SmartPlaylistRefreshDelay) configuration option.
By default, this is set to `5s`, meaning that Smart Playlists refreshes are spaced at least 5 seconds apart.
You can adjust this value in the configuration file.

#### Per-Playlist Refresh Delay

You can override the global delay for an individual playlist by adding a `refreshDelay` to its `.nsp` file. The
playlist then keeps the same track list until that much time has passed since it was last evaluated. This is useful
for "daily mix" style playlists whose rules would otherwise reshuffle the tracks on every access, and it keeps the
track list stable for clients that cache playlists for offline playback.

```json
{
  "name": "Weekly Discoveries",
  "all": [{ "notInTheLast": { "lastPlayed": 90 } }],
  "sort": "random",
  "limit": 50,
  "refreshDelay": "1w"
}
```

The value is a duration string. Besides the standard units (`h`, `m`, `s`), `d` (days) and `w` (weeks) are also
supported, so values like `"12h"`, `"1d"`, `"1w"` or `"1d12h"` all work. The delay is a rolling window measured
from the last evaluation, not aligned to calendar days. When `refreshDelay` is not set, the global
`SmartPlaylistRefreshDelay` applies.

Editing the playlist's rules always takes effect on the next access, even if the refresh delay has not elapsed yet.
For a playlist created in a client, that is the next access after you save the rules. For an imported playlist, it
is the next access after the library scan imports the changed `.nsp` file.

<a id="editing-playlists"></a>

## Editing Smart Playlists

Where you edit the rules depends on where the playlist came from:

- **Imported from a `.nsp` file:** edit the file. Keep **Auto-import** enabled for the playlist, and the library
  scan imports the new rules. A client can also change the rules of an imported playlist, but while Auto-import is
  enabled, a later scan can import the file again and replace those changes. Navidrome never writes rule changes
  back to the `.nsp` file.
- **Created in a client, such as [Feishin](https://github.com/jeffvli/feishin/):** edit it in the client. The rules
  live only in Navidrome's database, so there is no file to edit, and the change applies as soon as you save it.

In both cases the list of tracks is read-only. Navidrome builds it from the rules, so you cannot add, remove or
reorder tracks by hand. Change the rules instead.

## Troubleshooting Common Issues

### Playlist Not Showing Up

If a Smart Playlist imported from a `.nsp` file is not showing up in the Navidrome UI, check the following:

- Check the logs for any errors during the library scan.
- Ensure the `.nsp` file is in the correct folder and has the correct permissions.
- Ensure the file is correctly formatted and does not contain any syntax errors. Tip: Use a JSON validator to check
  the file (ex: https://jsonlint.com/)
- Check the playlist's visibility and ownership settings.

### Referencing Other Playlists

When referencing another playlist (using the `inPlaylist` or `notInPlaylist` operators), ensure that the referenced
playlist is accessible to the smart playlist's owner:

- The owner can reference their own playlists, whether public or private.
- Any user can reference playlists that are set to 'public'.
- Admins can reference any playlist, regardless of owner or visibility.

This applies whether the referenced playlist is a regular or another Smart Playlist. If the referenced playlist is
not accessible, Navidrome logs a warning during the scan and the rule simply matches no tracks, rather than failing
the whole playlist.

### Special Characters in Conditions

If you encounter issues with conditions like `contains` or `endsWith`, especially with special characters like
underscores (`_`), be aware that these might be ignored in some computations. Adjust your conditions accordingly.

### Sorting by multiple fields

You can now sort by multiple fields by separating them with commas. You can also control the sort direction for each field by prefixing it with `+` (ascending, default) or `-` (descending).

Examples:

- `"sort": "year,title"` - Sort by year first (ascending), then by title (ascending)
- `"sort": "year,-rating"` - Sort by year (ascending), then by rating (descending)
- `"sort": "-lastplayed,title"` - Sort by last played date (descending), then by title (ascending)

The global `order` field can still be used and will reverse the direction of all sort fields.

`title`, `album`, `artist`, `albumartist` and `dateadded` sort the same way as in the song list in the web UI.
Upper and lower case do not matter. With `PreferSortTags = true`, Navidrome uses the sort tags in the files.
`dateadded` uses the date set by `RecentlyAddedBy`.

When `album`, `artist` or `albumartist` is the last or only sort field, songs on the same album stay in disc and
track order. A `-` before that field reverses disc and track order too.

### Deleting Users with Shared Smart Playlists

If you encounter issues deleting users with shared Smart Playlists, check if the playlists are used by other users.
See [this issue](https://github.com/navidrome/navidrome/issues/3180) for details.

## Additional Resources

### Fields

Here's a table of fields you can use in your Smart Playlists:

| Field                  | Description                              |
|------------------------|------------------------------------------|
| `title`                | Track title                              |
| `album`                | Album name                               |
| `hascoverart`          | Track has cover art                      |
| `tracknumber`          | Track number                             |
| `discnumber`           | Disc number                              |
| `year`                 | Year of release                          |
| `date`                 | Recording date                           |
| `originalyear`         | Original year                            |
| `originaldate`         | Original date                            |
| `releaseyear`          | Release year                             |
| `releasedate`          | Release date                             |
| `size`                 | File size                                |
| `compilation`          | Compilation album                        |
| `missing`              | Track file is missing                    |
| `explicitstatus`       | Explicit content status                  |
| `dateadded`            | Date added to library                    |
| `datemodified`         | Date modified                            |
| `discsubtitle`         | Disc subtitle                            |
| `comment`              | Comment                                  |
| `lyrics`               | Lyrics                                   |
| `sorttitle`            | Sorted track title                       |
| `sortalbum`            | Sorted album name                        |
| `sortartist`           | Sorted artist name                       |
| `sortalbumartist`      | Sorted album artist name                 |
| `albumcomment`         | Album comment                            |
| `catalognumber`        | Catalog number                           |
| `filepath`             | File path, relative to the MusicFolder   |
| `filetype`             | File type                                |
| `codec`                | Audio codec                              |
| `duration`             | Track duration                           |
| `bitrate`              | Bitrate                                  |
| `bitdepth`             | Bit depth                                |
| `samplerate`           | Sample rate                              |
| `bpm`                  | Beats per minute                         |
| `channels`             | Audio channels                           |
| `rgtrackgain`          | ReplayGain track gain (dB)               |
| `rgtrackpeak`          | ReplayGain track peak                    |
| `rgalbumgain`          | ReplayGain album gain (dB)               |
| `rgalbumpeak`          | ReplayGain album peak                    |
| `loved`                | Track is loved                           |
| `dateloved`            | Date track was loved                     |
| `lastplayed`           | Date track was last played               |
| `daterated`            | Date track was last rated                |
| `playcount`            | Number of times track was played         |
| `rating`               | Track rating                             |
| `averagerating`        | Average rating across all users          |
| `albumrating`          | Album rating (0-5)                       |
| `albumloved`           | Whether album is starred                 |
| `albumplaycount`       | Album total play count                   |
| `albumlastplayed`      | Album last play date                     |
| `albumdateloved`       | Date album was starred                   |
| `albumdaterated`       | Date album was rated                     |
| `albumdateadded`       | Date album was added to library          |
| `albumdatemodified`    | Date album was last updated              |
| `albumduration`        | Album total duration (seconds)           |
| `albumsongcount`       | Number of tracks in the album            |
| `albumsize`            | Album total size (bytes)                 |
| `artistrating`         | Artist rating                            |
| `artistloved`          | Whether artist is starred                |
| `artistplaycount`      | Artist total play count                  |
| `artistlastplayed`     | Artist last play date                    |
| `artistdateloved`      | Date artist was starred                  |
| `artistdaterated`      | Date artist was rated                    |
| `mbz_album_id`         | MusicBrainz Album ID                     |
| `mbz_album_artist_id`  | MusicBrainz Album Artist ID              |
| `mbz_artist_id`        | MusicBrainz Artist ID                    |
| `mbz_recording_id`     | MusicBrainz Recording ID                 |
| `mbz_release_track_id` | MusicBrainz Release Track ID             |
| `mbz_release_group_id` | MusicBrainz Release Group ID             |
| `library_id`           | Library ID (for multi-library filtering) |

##### Notes

- Dates must be in the format `"YYYY-MM-DD"`.
- Booleans must not be enclosed in quotes. Example: `{ "is": { "loved": true } }`.
- Boolean fields: `hascoverart`, `compilation`, `missing`, `loved`, `albumloved`, `artistloved`.
- `filepath` is relative to your music library folder. Ensure your paths are correctly specified without the `/music`
  prefix (or whatever value you set in `MusicFolder`).
- Numeric fields like `library_id`, `year`, `tracknumber`, `discnumber`, `size`, `duration`, `bitrate`, `bitdepth`, `samplerate`, `bpm`, `channels`, `playcount`, `rating`, `averagerating`, `albumduration`, `albumsongcount`, `albumsize`, and the ReplayGain fields (`rgtrackgain`, `rgtrackpeak`, `rgalbumgain`, `rgalbumpeak`) support numeric comparisons (`gt`, `lt`, `inTheRange`, etc.).
- **Multi-Library**: Smart Playlists can include songs from multiple libraries if the user has access to them. Use the `library_id` field to filter songs from specific libraries.
- **Album & Artist Fields**: Fields prefixed with `album` or `artist` (e.g., `albumrating`, `artistplaycount`) filter tracks based on their parent album or artist properties. This lets you create playlists like "tracks from highly-rated albums" or "tracks from frequently-played artists". `albumdateadded`, `albumdatemodified`, `albumduration`, `albumsongcount` and `albumsize` describe the album itself rather than your listening history, so they are the same for every track on an album — which is what makes them useful as a sort key (see [Example 8](#example-8-recently-added-albums-in-album-order)).

##### Special Fields

- `random`: Used for random sorting (e.g., `"sort": "random"`)

##### MusicBrainz Fields

The following fields contain MusicBrainz IDs that can be used to create playlists based on specific MusicBrainz entities:

- `mbz_album_id`: Filter by specific MusicBrainz album
- `mbz_album_artist_id`: Filter by specific MusicBrainz album artist
- `mbz_artist_id`: Filter by specific MusicBrainz artist
- `mbz_recording_id`: Filter by specific MusicBrainz recording
- `mbz_release_track_id`: Filter by specific MusicBrainz release track
- `mbz_release_group_id`: Filter by specific MusicBrainz release group

##### Custom Tags

Any tags imported from the music files, that are not listed above, can be also used as fields in your Smart Playlists.
Check the [complete list of tags](https://github.com/navidrome/navidrome/blob/master/resources/mappings.yaml) imported
by navidrome. You can also add your own custom tags to your music files and use them in your Smart Playlists.
Check the [Custom Tags](/docs/usage/configuration/custom-tags) for more information.

### Operators

Here's a table of operators you can use in your Smart Playlists:

| Operator        | Description              | Argument type                     |
|-----------------|--------------------------|-----------------------------------|
| `is`            | Equal                    | String, Number, Boolean           |
| `isNot`         | Not equal                | String, Number, Boolean           |
| `gt`            | Greater than             | Number                            |
| `lt`            | Less than                | Number                            |
| `contains`      | Contains                 | String                            |
| `notContains`   | Does not contain         | String                            |
| `startsWith`    | Starts with              | String                            |
| `endsWith`      | Ends with                | String                            |
| `inTheRange`    | In the range (inclusive) | Array of two numbers or dates     |
| `before`        | Before                   | Date (`"YYYY-MM-DD"`)             |
| `after`         | After                    | Date (`"YYYY-MM-DD"`)             |
| `inTheLast`     | In the last              | Number of days                    |
| `notInTheLast`  | Not in the last          | Number of days                    |
| `inPlaylist`    | In playlist              | Playlist condition (see below)    |
| `notInPlaylist` | Not in playlist          | Playlist condition (see below)    |
| `isMissing`     | Field is absent or empty | Boolean (see below)               |
| `isPresent`     | Field has a value        | Boolean (see below)               |

The nature of the field determines the argument type. For example, `year` and `tracknumber` require a number,
while `title` and `album` require a string.

### Checking for Missing or Present Tags

The `isMissing` and `isPresent` operators let you match tracks based on whether a field has any value at all,
regardless of what that value is. They are supported for:

- **Tag fields**, such as `genre`, `mood`, or any [custom tag](/docs/usage/configuration/custom-tags)
- **Role fields**, such as `composer` or `conductor`
- **Numeric fields** where Navidrome stores no value when the tag is absent: the ReplayGain fields
  (`rgtrackgain`, `rgtrackpeak`, `rgalbumgain`, `rgalbumpeak`), `bpm`, and `bitdepth` (a missing bit depth
  also matches lossy formats such as MP3, which have no bit depth)
- **Text fields**, where an empty value also counts as missing: `album`, `comment`, `lyrics`, `catalognumber`,
  `discsubtitle`, `albumcomment`, `explicitstatus`, `sorttitle`, `sortalbum`, `sortartist`, `sortalbumartist`,
  and the [MusicBrainz ID fields](#musicbrainz-fields) (`mbz_album_id`, `mbz_album_artist_id`, `mbz_artist_id`,
  `mbz_recording_id`, `mbz_release_track_id`, `mbz_release_group_id`)

Each takes a single field mapped to a boolean. The boolean inverts the check, so `isMissing` and `isPresent` are
mirror images of each other:

```json
{ "all": [{ "isMissing": { "genre": true } }] }
```

The example above matches tracks that have no `genre` tag. The following all describe the opposite condition
(tracks that *do* have a `genre` tag):

```json
{ "isMissing": { "genre": false } }
{ "isPresent": { "genre": true } }
```

The `inPlaylist` and `notInPlaylist` operators take a condition object with the playlist's `id`:

```json
{ "inPlaylist": { "id": "dVX0hgcj4JJFjTs66xpEqI" } }
```

To get a playlist's ID, navigate to the playlist in the Navidrome UI
and check the URL. The ID is the last part of the URL after the `/playlists/` path:

{{< imgproc playlist_url Fit "1000x1000" />}}

Here's a complete example of a Smart Playlist that includes all tracks from another playlist, shuffled randomly:

```json
{
  "all": [{ "inPlaylist": { "id": "dVX0hgcj4JJFjTs66xpEqI" } }],
  "sort": "random",
  "limit": 50
}
```

Alternatively, the `inPlaylist` and `notInPlaylist` operators can take a `path` argument, which can either be 
absolute or relative to your playlist. This allows your smart playlists to be transferable between servers.

```json
{ "inPlaylist": { "path": "../other_playlist.nsp" } }
```

Here's an example of building a smart playlist out of multiple more focused playlists. Keep all the rules under a
single top-level group (`all` or `any`) and nest a group when you need to mix the two logics: a top-level `any` and
`all` cannot be combined at the same level.

```json
{
  "name": "Overplayed Favorites",
  "comment": "Most Played Favorites Played Within Last 4yr",
  "public": true,
  "all": [
    { "inPlaylist": { "path": "most-played-favorites.nsp" } },
    { "notInPlaylist": { "path": "favorites-not-played-in-4-yrs.nsp" } }
  ],
  "sort": "playCount, lastPlayed"
}
```
