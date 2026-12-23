---
title: "Plugins"
linkTitle: "Plugins"
date: 2026-01-31
weight: 60
description: >
  Extend Navidrome's functionality with community-developed plugins
aliases:
  - /docs/usage/plugins/
---

Navidrome supports a plugin system that allows you to extend its functionality with community-developed extensions. Plugins run in a secure WebAssembly sandbox, providing isolation from the main application while enabling powerful customizations.

{{% alert color="info" %}}
Plugins are developed by the community. While they run in a secure sandbox, you should always review a plugin's documentation and source code before installation.
{{% /alert %}}

## What Plugins Can Do

Plugins can extend Navidrome in several ways:

- **Metadata Agents**: Fetch artist biographies, album information, and images from external sources
- **Scrobblers**: Send your listening history to external services beyond the built-in Last.fm and ListenBrainz support
- **Scheduled Tasks**: Run periodic background tasks
- **Event Handlers**: React to events like playback or websocket events
- **Login**: [Sign in with a plugin](/docs/usage/features/plugins/#signing-in-with-a-plugin)

Each plugin declares which capabilities it provides, and you can enable only the plugins you need.

## Finding Plugins

Community-developed plugins can be found on GitHub using the [`navidrome-plugin`](https://github.com/topics/navidrome-plugin) topic.

For plugins that build mixes and recommendation playlists, see [Discover and Rediscover Your Music](/docs/usage/integration/discover-music/).

When evaluating a plugin, consider:

- **Repository activity**: Check when the plugin was last updated
- **Documentation**: Look for clear installation and configuration instructions
- **Issues and discussions**: Review any reported problems or user feedback
- **Source code**: Plugins are open source, so you can review the code before installing

{{% alert color="warning" title="Third-Party Code" %}}
Unless otherwise stated, plugins are **not** developed or maintained by the Navidrome team. Install plugins only from sources you trust, and review the plugin's permissions and documentation carefully.
{{% /alert %}}

## Installing Plugins

1. **Download the plugin**: Go to the plugin's GitHub repository and download the `.ndp` file from the Releases page.

2. **Place in plugins folder**: Copy the `.ndp` file to your plugins directory:
   - Default location: `<DataFolder>/plugins`
   - Custom location: Set `Plugins.Folder` in your configuration

3. **Rescan for plugins**: Click the "Rescan" button in the Plugins section of the web UI, or if you have `Plugins.AutoReload = true` configured, the plugin will be detected automatically.

4. **Enable the plugin**: Go to the Navidrome web UI, navigate to the Plugins section in the admin area, and enable the plugin.

5. **Configure the plugin**: Some plugins require additional configuration. Check the plugin's documentation for required settings.

{{% alert %}}
Prefer the command line? Rescanning, enabling, disabling, and configuring plugins can also be done from the CLI. See the [`plugin` command reference](/docs/usage/admin/cli/plugin/).
{{% /alert %}}

## Server Configuration

The following configuration options control the plugin system:

<div class="config-options">

| In config file       | As an env var            | Description                                                                 | Default Value            |
|----------------------|--------------------------|-----------------------------------------------------------------------------|--------------------------|
| Plugins.Enabled      | `ND_PLUGINS_ENABLED`     | Enable the plugin system                                                    | `true`                  |
| Plugins.Folder       | `ND_PLUGINS_FOLDER`      | Directory where plugin (`.ndp`) files are stored                            | `"<DataFolder>/plugins"` |
| Plugins.AutoReload   | `ND_PLUGINS_AUTORELOAD`  | Watch plugins folder for changes and reload automatically                   | `false`                  |
| Plugins.LogLevel     | `ND_PLUGINS_LOGLEVEL`    | Log level for plugins (`error`, `warn`, `info`, `debug`, `trace`)           | _Inherit from LogLevel_  |
| Plugins.CacheSize    | `ND_PLUGINS_CACHESIZE`   | Size of WebAssembly compilation cache                                       | `"200MB"`                |

</div>

### Example Configuration

```toml
[Plugins]
Enabled = true
Folder = "/path/to/plugins"    # Optional: custom plugins folder
AutoReload = true              # Useful during development/testing
LogLevel = "debug"             # Enable detailed plugin logging
CacheSize = "200MB"            # WASM compilation cache size
```

Or using environment variables (useful for Docker):

```bash
ND_PLUGINS_ENABLED=true
ND_PLUGINS_FOLDER=/data/plugins
ND_PLUGINS_AUTORELOAD=true
ND_PLUGINS_LOGLEVEL=debug
```

## Managing Plugins in the Web UI

Once plugins are installed, you manage them through the Navidrome web interface:

{{< imgproc plugins-manage Fit "900x900" />}}

### Viewing Installed Plugins

Navigate to the Plugins section in the admin area to see all installed plugins. Each plugin shows its name, description, version, and current status.

{{< imgproc plugins-list Fit "900x900" />}}

### Enabling and Disabling Plugins

Toggle individual plugins on or off. Disabled plugins remain installed but won't run.

### Configuring Plugin Settings

Many plugins have configurable options. Click on a plugin to view and modify its settings. The available options depend on what the plugin supports - check the plugin's documentation for details on each setting.

{{< imgproc plugins-details Fit "900x900" />}}

### User Access

Some plugins are user-scoped, meaning they operate on a per-user basis (like scrobblers). For these plugins, you need to configure which users have access:

- **All users**: Grant access to every user
- **Specific users**: Select individual users who can use the plugin

{{< imgproc plugins-user-permission Fit "700x700" />}}

### Library Access

Plugins that interact with your music library may need library access configured:

- **All libraries**: Grant access to all libraries
- **Specific libraries**: Select which libraries the plugin can access

{{< imgproc plugins-library-permission Fit "700x700" />}}

### Signing In With a Plugin

A login plugin adds a "Sign in with ..." button to the login page.
The [OIDC Login plugin](https://github.com/navidrome/oidc-plugin) works with any OpenID Connect provider,
including Authelia, Authentik, Keycloak and Nextcloud. See its README for setup instructions.

Create the first admin on the first-time setup page. A login plugin cannot create the first user.
Only users on the plugin's user list can sign in with it, unless you select **Allow all users**.
To hide the password form, set `HidePasswordLogin = true`.

Plugin logins work only in the web UI. Subsonic and Jellyfin clients still need a Navidrome username and password.
Users whose accounts the plugin creates get a random password. They can set their own password on their user page.

On the installed plugin's page, the **Login Permission** card has two settings. Both are off by default.
With both off, only users already linked to the plugin can sign in with it.

- **Link existing users**: On the first login, Navidrome uses the existing account with the same username.
- **Create new users**: On the first login, Navidrome creates a user if the username is available.
  This user is never an admin. This setting requires **Allow all users** and has no effect if `AutoCreateUsers` is `false`.

{{% alert color="warning" title="Link existing users" %}}
Turn this on only if you trust the usernames of every account at the login provider.
Anyone who can choose a username there can take over the Navidrome account with that name, including an admin account.
{{% /alert %}}

### Limiting Network Access

For plugins with HTTP or WebSocket access, open the **Network Permission** card on the plugin page.
Turn on **Limit network access** (off by default) and enter **Allowed hosts (one per line)**.
Use a host name, a wildcard such as `*.example.com`, an IP address or a CIDR range. Omit the scheme and port.
If any entry is invalid, Navidrome refuses the change.

Both the list and the plugin's manifest must allow the host. This applies to HTTP requests, redirects and
WebSocket connections. An empty list blocks all network access while the limit is on.
Turning the limit off keeps the list.

### Database Size Limit

A plugin can request a private SQLite database at `<DataFolder>/plugins/<plugin id>/sqlite.db`.
Other plugins cannot read it. The plugin specifies the size it needs. The default is `1MB` if it does not specify a size.

On the plugin page, admins can set a lower or higher **Size limit** in the **Database Permission** card,
for example `512KB` or `2GB`. Leave it empty to use the plugin's limit.
At the limit, the plugin can still read and delete data but cannot write more.
Lowering the limit below the current size does not delete data.

## Security

### WebAssembly Sandbox

All plugins run inside a WebAssembly (WASM) sandbox provided by the [Extism](https://extism.org/) runtime. This means:

- Plugins cannot directly access your filesystem (except explicitly granted library paths)
- Network access is restricted to hosts declared in the plugin's manifest
- Plugins are isolated from each other and from Navidrome's internal systems

### Permission System

Each plugin declares the permissions it needs in its manifest:

- **HTTP access**: Which external hosts the plugin can contact
- **Storage**: Whether the plugin can store persistent data
- **Library access**: Whether the plugin needs to read your music files
- **User access**: Whether the plugin operates on a per-user basis
- **Login**: Whether users can sign in with the plugin
- **Database**: Whether the plugin needs a private SQLite database

Review these permissions before enabling a plugin to understand what it can access.

### Network Access to Local Services

A plugin can only open HTTP and WebSocket connections to the hosts listed in its manifest. Starting with version 0.64.0,
Navidrome checks the IP address when the connection opens, not only the host name. A host name in the manifest, like
`api.example.com`, never allows a connection to a non-public address (private, loopback, link-local or shared, including the `100.64.0.0/10` range used by Tailscale), even if that name resolves
to one. This blocks a plugin from reaching your local network through DNS tricks or redirects.

To reach a service on your local network, the plugin manifest must list its IP address or a CIDR range, like
`192.168.1.50` or `192.168.0.0/16`, or allow all hosts with `"*"`. Plugins that let you type the service address in
their settings, like [AudioMuse-AI](/docs/usage/integration/audiomuse/), usually use `"*"`.

If a plugin worked before 0.64.0 and now cannot reach a service on your network, ask its author to update the manifest.

### Best Practices

- Only install plugins from trusted sources
- Review the plugin's source code if you have concerns
- Start with plugins disabled and enable them one at a time
- Monitor your logs after enabling new plugins
- Keep plugins updated to get security fixes

## Troubleshooting

### Plugin Not Appearing

- Verify the `.ndp` file is in the correct plugins folder
- Check that `Plugins.Enabled = true` in your configuration
- Click the "Rescan" button in the Plugins section to detect new plugins
- Check logs for any errors during plugin discovery

### Plugin Won't Enable

- Check the Navidrome logs for error messages
- Verify all required permissions are configured (users, libraries)
- Ensure the plugin's configuration requirements are met
- Try setting `Plugins.LogLevel = "debug"` for more detailed logs
- If the logs show `HTTP request ... is not allowed`, the plugin uses an HTTP call that Navidrome 0.64.0 removed. Update the plugin, or ask its author for a version built with the current plugin SDK

### Configuration Issues

- Refer to the plugin's documentation for required settings
- Check that configuration values match the expected format
- Look for validation errors in the logs

### Checking Logs

Enable debug logging for plugins to troubleshoot issues:

```toml
[Plugins]
LogLevel = "debug" # or "trace" for more verbosity
```

Plugin-related log messages will contain `plugin=<plugin-name>` in them, making it easy to filter and identify issues.
