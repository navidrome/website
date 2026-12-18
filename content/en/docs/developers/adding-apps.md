---
title: "Adding Client Apps to the Catalog"
linkTitle: "Adding Client Apps"
weight: 25
description: >
  How to add or update an app in the Compatible Client Apps catalog
---

Want to list your app in the [Compatible Client Apps](/apps/) catalog? This guide explains how to submit your app or update an existing entry.

## Prerequisites

- Your app must support the [OpenSubsonic](https://opensubsonic.netlify.app/), [Subsonic](https://subsonic.org/pages/api.jsp), or Navidrome API
- Your app must meet one of these availability requirements (**apps that do not meet either will not be accepted**):
  - Open source: the repository must have at least **15 stars** (GitHub, GitLab, Codeberg, or any Gitea/Forgejo host)
  - Closed source: the app must be publicly available on the Apple App Store, Google Play, the Microsoft Store or the Roku Channel Store for at least **2 months**, and have at least **10 ratings** there (ratings, not written reviews). The Microsoft Store and the Roku Channel Store need only the 2 months, because Windows and Roku users rarely rate apps. Apple counts ratings for each country on its own. The check uses the country in your App Store link, or the US when the link has no country
- Your app must not be part of another ecosystem that includes its own music server. The catalog lists apps for people who run Navidrome
- Your entry (description, keywords, links and screenshots) must not mention or link to piracy, or to tools that get music illegally. This includes the \*arr tools, such as Lidarr, Aurral or Octo-Fiesta. Our apologies to the authors of these projects, but Navidrome respects artists and encourages users to support the musicians they love
- Images must be in WebP format, max 1200px (PNG/JPEG needs to be [converted](https://www.navidrome.org/docs/developers/adding-apps/#processing-images))
- You'll need a GitHub account to submit a pull request

## Quick Start

1. Fork the [navidrome/website](https://github.com/navidrome/website) repository
2. Create a folder for your app in `assets/apps/` using kebab-case (e.g., `my-awesome-app`)
3. Add an `index.yaml` file with your app's metadata
4. Add a thumbnail image and optional gallery screenshots
5. Convert (or resize) images if needed:
    ```bash
    npm run convert:images my-awesome-app
    ```
6. Validate your entry using the provided scripts:
    ```bash
    npm run validate:app my-awesome-app
    ```
7. Submit a pull request

## Folder Structure

Each app has its own folder under `assets/apps/`:

```
assets/apps/
  my-app/
    index.yaml        # App metadata (required)
    thumbnail.webp    # App thumbnail (required)
    screen1.webp      # Gallery screenshot (optional)
    screen2.webp      # Gallery screenshot (optional)
```

## Creating index.yaml

Use the template at [`assets/apps/_template/index.yaml`](https://github.com/navidrome/website/blob/master/assets/apps/_template/index.yaml) as a starting point.

### Required Fields

| Field                   | Description                                               |
|-------------------------|-----------------------------------------------------------|
| `name`                  | Display name of your app                                  |
| `url`                   | Official app website or homepage                          |
| `platforms`             | At least one platform (see below)                         |
| `api`                   | Supported API: `OpenSubsonic`, `Subsonic`, or `Navidrome` |
| `description`           | Brief description (1-2 sentences)                         |
| `screenshots.thumbnail` | Filename of thumbnail image (must NOT be a logo)          |
| `pricing`               | Pricing model: `free`, `freemium`, `trial`, or `paid` (see below) |

### Optional Fields

| Field                 | Description                                                       |
|-----------------------|-------------------------------------------------------------------|
| `repoUrl`             | Repository URL (GitHub, GitLab) - used for release date tracking  |
| `isOpenSource`        | Whether the source code is publicly available (see below)         |
| `keywords`            | Additional search terms (max 6) - not displayed on app card       |
| `screenshots.gallery` | Array of additional screenshot filenames                          |
| `platforms.*.store`   | Platform-specific store URLs                                      |

### Pricing

The `pricing` field controls the badge shown on the app card and the "Free Only" filter:

| Value      | Meaning                                        | Badge shown        |
|------------|------------------------------------------------|--------------------|
| `free`     | No cost at all                                 | none               |
| `freemium` | Free to download, has in-app purchases         | `In-App Purchases` |
| `trial`    | Purchase required, but a free trial is offered | `Free Trial`       |
| `paid`     | Purchase required                              | `Paid`             |

The "Free Only" filter matches `free` and `freemium` apps, since both can be used without paying. `trial` and `paid` apps are hidden, because they must be bought to keep using them.

### Open Source vs Repository URL

The `repoUrl` field is used to fetch the app's last release date. If your app has a GitHub or GitLab repository, include it for accurate "last updated" information.

The `isOpenSource` field controls whether the app displays an open source badge and appears in the "Open Source Only" filter:

- If `repoUrl` is set and `isOpenSource` is **omitted** → app is treated as open source (default)
- If `repoUrl` is set and `isOpenSource` is **`false`** → app is NOT treated as open source
- If `repoUrl` is not set → app is NOT treated as open source (regardless of `isOpenSource`)

**Use `isOpenSource: false`** when your app has a GitHub/GitLab repository for releases or issue tracking, but the source code is not publicly available under an open source license.

### Supported Platforms

- `android` - Google Play Store
- `ios` - Apple App Store  
- `macos` - macOS (optionally with Mac App Store link)
- `tvos` - Apple TV (optionally with App Store link)
- `windows` - Windows
- `linux` - Linux
- `freebsd` - FreeBSD
- `web` - Web browser
- `docker` - Docker container (optionally with Docker Hub link)
- `other` - CLI tools, other platforms

An App Store link opens the iPhone version of the app, unless it selects a platform. Add
`?platform=mac` to the `macos` link and `?platform=tv` to the `tvos` link, for example
`https://apps.apple.com/app/my-app/id123456789?platform=mac`.

### Example index.yaml

```yaml
name: My Music App
url: https://example.com/my-app
repoUrl: https://github.com/example/my-app  # Optional - used for release tracking
# isOpenSource: false  # Uncomment if repo exists but source code is not public

platforms:
  android:
    store: https://play.google.com/store/apps/details?id=com.example.myapp
  ios:
    store: https://apps.apple.com/app/my-app/id123456789
  web: true
  linux: true

api: OpenSubsonic

description: A beautiful music player with offline support and gapless playback.

screenshots:
  # This is the image shown in the main catalog page. Must not be a logo or icon
  thumbnail: thumbnail.webp
  gallery:
    - screen1.webp
    - screen2.webp

keywords:
  - dlna
  - chromecast
  - carplay
  - android auto
```

## Image Guidelines

### Thumbnail (Required)

- **Max size**: 1200×1200px
- **Aspect ratio**: Square preferred
- **Format**: WebP (PNG/JPEG needs to be converted)

### Gallery Images (Optional)

- **Max size**: 1200×1200px
- **Aspect ratio**: Any
- **Format**: WebP (PNG/JPEG needs to be converted)
- **File size**: Keep under 500KB per image

### Processing Images

If your images don't meet the guidelines, run the conversion script:

```bash
npm run convert:images my-app
```

This automatically converts images to WebP format, resizes them to max 1200px, and optimizes file sizes.

## Validating Your Entry

Before submitting, validate your app entry:

```bash
npm run validate:app my-app
```

The validation checks:
- YAML syntax and structure
- Required fields are present
- APIs are correctly specified
- The folder name is kebab-case
- Image files exist and are WebP, max 1200px, and under 500KB
- App Store links for macOS and Apple TV select the right platform
- URLs are valid and reachable
- `index.yaml` does not name a known piracy tool, such as Lidarr, Aurral or Octo-Fiesta
- Closed source apps have an App Store or Google Play listing that is at least 2 months old and has at least 10 ratings, or a Microsoft Store or Roku Channel Store listing that is at least 2 months old

## Updating an Existing App

To update an existing app entry:

1. Find the app folder in `assets/apps/`
2. Modify the `index.yaml` or replace images as needed
3. Run validation and submit a pull request

## Using the Navidrome name and logo

If you want to use "Navidrome" in your app's name or show the Navidrome logo in your app, read the [name and logo guidelines](/brand/) first.

## Questions?

If you have questions about adding your app, please [open an issue](https://github.com/navidrome/website/issues) on GitHub.
