---
title: "Linux Install"
linkTitle: "Linux"
date: 2017-01-05
description: >
  Steps to install on Ubuntu Linux (and other Debian based distros)
aliases:
  - /docs/installation/ubuntu-linux
---

{{% pageinfo %}}
**NOTE:** These instructions were created for the Ubuntu distribution, and even though they contain specific Ubuntu/Debian instructions (ex: `apt`) the concepts are generic enough and can be applied on most Linux distributions, even on those not based on Debian (ex: CentOS and OpenSUSE)
{{% /pageinfo %}}

{{% alert color="warning" title="Important note" %}}
The following steps have been tested on KGARNER7's MACHINE! WHICH IS: Ubuntu 18.04 and should work on all version 16.04 and above as well as other Debian based distros. Throughout these instructions the commands will have placeholders for the user (`<user>`) and group (`<group>`) you want to run Navidrome under and the music folder path (`<library_path>`). If you are using an existing media library ensure the user has permissions to the media library.
{{% /alert %}}

## Install Navidrome Using Pre-built Binary

To install Navidrome on a Linux system using a .deb file, you can follow a streamlined process that leverages the convenience of Debian package management. This method simplifies the installation by eliminating the need to manually download and extract binaries.

Before you begin, ensure that your system is up to date and that you have ffmpeg installed, as it is a requirement for Navidrome to function properly.

```bash
sudo apt update
sudo apt upgrade
```

### Download the .deb File

1. **Visit the Navidrome Releases Page**: Go to the [Navidrome releases page](https://github.com/navidrome/navidrome/releases) on GitHub to find the latest .deb package suitable for your system architecture (e.g., amd64 for 64-bit systems).

2. **Download the .deb File**: Use wget or your browser to download the .deb file. Replace navidrome_0.XX.X_linux_amd64.deb with the actual file name from the releases page.

```bash
wget https://github.com/navidrome/navidrome/releases/download/v0.XX.X/navidrome_0.XX.X_linux_amd64.deb
```

### Install and Configure

There are two ways to install the package, `apt` and `dpkg`. `apt` is the usual method because it will automatically determine dependencies and install them (ffmpeg).

Using `apt`:

```bash
sudo apt install ./navidrome_0.XX.X_linux_amd64.deb
```

Using `dpkg`:

Install the package and then resolve the dependencies:

```bash
sudo dpkg -i ./navidrome_0.XX.X_amd64.deb
sudo apt install -f
```

**Configuration File**: After installation, Navidrome MUST be configured to run. The default path for the configuration file is /etc/navidrome/navidrome.toml. Create and edit the file using nano directly.

```bash
sudo nano /etc/navidrome/navidrome.toml
```

Add/update the following line to specify your music library path:

```conf
MusicFolder = "/path/to/your/music/library"
```

If the MusicFolder is not set, that the default music path is `/opt/navidrome/music` and it will be running as user `navidrome`.

**Note**: This becomes your default library. You can add additional libraries through the web interface after installation. See the [Multi-Library documentation](/docs/usage/features/multi-library/) for more details.

For additional configuration options see the [configuration options page](https://www.navidrome.org/docs/usage/configuration/options/).

To change the systemd unit, see [Customize the systemd Unit](#customize-the-systemd-unit).

**Start the Navidrome Service**: Use systemctl to start the Navidrome service and set it to run on startup.

```bash
sudo systemctl enable --now navidrome
```

**Check Service Status**: Verify that Navidrome is running correctly.

```bash
sudo systemctl status navidrome
sudo journalctl -u navidrome -f
```

If everything is set up correctly, Navidrome will be accessible via web browser: http://localhost:4533.

## Migrate from manual installation to .deb Pre-built package

Migrating from a manually installed Navidrome instance to the new pre-built .deb package version can streamline updates and maintenance. This guide will walk you through the process of migrating your existing Navidrome setup on Linux to the .deb package version, specifically from the 0.54.1 release.

Before starting the migration, ensure you have:

- **Backup**: Always back up your current Navidrome configuration and music library. This includes the navidrome.toml configuration file and any other custom settings you may have.
- **System Update**: Make sure your system is up to date.

```bash
sudo apt update
sudo apt upgrade
```

### Remove Existing Program

First, stop the currently running Navidrome service to prevent any conflicts during the installation of the new package.

```bash
sudo systemctl stop navidrome.service
```

Navigate to the directory where your self-built Navidrome is located and remove the files. Be cautious not to delete your configuration or music library.

```bash
sudo rm -rf /opt/navidrome
```

### Installation

The machine is now clean and ready for installation. Follow the regular [Linux installation instructions](#install-navidrome-using-pre-built-binary) above. Just be sure to place the config file and database in appropriate locations (/etc/navidrome/navidrome.toml).

### Additional Considerations

- **Permissions**: Ensure that the user `navidrome` which is used by the program has the necessary permissions to access your music library.
- **Environment Variables**: If you had any custom environment variables set in your previous setup, make sure to configure them in the new setup as well.

## Manual installation on Linux

Navidrome can also be installed using a self-built binary. In order to do so, first ensure your system is up to date and install [ffmpeg](https://ffmpeg.org/download.html).

```bash
sudo apt update
sudo apt upgrade
sudo apt install vim ffmpeg
```

### Create Directory Structure

Create a directory to store the Navidrome executable and a working directory with the proper permissions.

```bash
sudo install -d -o <user> -g <group> /opt/navidrome
sudo install -d -o <user> -g <group> /var/lib/navidrome
```

### Get Navidrome

Download the latest release from the [releases page](https://github.com/navidrome/navidrome/releases), extract the contents to the executable directory, and set the permissions for the files. (Replace the URL below with the one from the releases page):

```bash
wget https://github.com/navidrome/navidrome/releases/download/v0.XX.X/navidrome_0.XX.X_linux_amd64.tar.gz -O Navidrome.tar.gz
sudo tar -xvzf Navidrome.tar.gz -C /opt/navidrome/
sudo chmod +x /opt/navidrome/navidrome
sudo chown -R <user>:<group> /opt/navidrome
```

### Create Configuration File

In the directory `/etc/navidrome` create a new file named `navidrome.toml` with the following settings.

```toml
MusicFolder = "<library_path>"
```

For additional configuration options see the [configuration options page](https://www.navidrome.org/docs/usage/configuration/options/).

### Install the Service

{{% alert title="Note" color="info" %}}
Running Navidrome as a regular user with `--user` is preferred: the unit then sandboxes it better
than when it runs as `root`.
{{% /alert %}}

Create the systemd unit, run by your user, and start it:

```bash
sudo /opt/navidrome/navidrome service install --user <user> --working-directory /var/lib/navidrome --configfile /etc/navidrome/navidrome.toml
sudo systemctl start navidrome
```

Check its status and logs:

```bash
sudo systemctl status navidrome
sudo journalctl -u navidrome -f
```

`service install` also enables the unit, so Navidrome starts on boot. The .deb and .rpm packages
create the same unit.

If the service has started correctly verify you can access [http://localhost:4533](http://localhost:4533).

## Customize the systemd Unit

Don't edit `/etc/systemd/system/navidrome.service`: reinstalling the service replaces it. Use a
drop-in file, which stays:

```bash
sudo systemctl edit navidrome
sudo systemctl restart navidrome
```

For example, to set a [configuration option](/docs/usage/configuration/options/):

```systemd
[Service]
Environment=ND_BASEURL=/navidrome
```

If `/etc/sysconfig/navidrome` exists and sets the same variable, its value wins, so change or remove it there.

If you use the [backup feature](/docs/usage/admin/backup/), create the backup folder and add it to
the `ReadWritePaths` allow-list, so Navidrome can write backups there:

```bash
sudo install -d -m 700 -o <user> -g <group> /path/to/backups
```

```systemd
[Service]
ReadWritePaths=/path/to/backups
```

### Optional Hardening

These are off by default because they break some setups. Copy this into your drop-in file and
uncomment the lines that fit yours:

```systemd
[Service]
# You can uncomment the following line if you don't have any media in /home/*.
# This will prevent Navidrome from ever reading/writing anything there.
#ProtectHome=yes

# You can uncomment the following line if you're not using the jukebox. This
# will prevent Navidrome from accessing any real (physical) devices.
#PrivateDevices=yes

# You can uncomment the following line if Navidrome doesn't need a supplementary
# group to read your music (for example, a group that gives access to a NAS mount).
# Navidrome will then see all other users and groups as `nobody`.
#PrivateUsers=yes

# You can uncomment the following line if you don't want Navidrome to be able to
# write anything on your filesystem outside of /var/lib/navidrome. Add any other
# folder it writes to (backups, LogFile) with ReadWritePaths.
#ProtectSystem=strict
```

### Troubleshooting

`code=killed, signal=SYS` in `systemctl status navidrome` means the unit blocked a system call. This
happens with a 32-bit Navidrome on a 64-bit system: use the build for your architecture, or add
`SystemCallArchitectures=` to your drop-in.

### Get the Latest Unit

If you created or edited `navidrome.service` yourself, for example with an older version of this
guide, first move your own settings into a drop-in with `sudo systemctl edit navidrome`.
`systemctl cat navidrome` shows what the current unit contains.

Updating Navidrome doesn't update the unit. To get the new one, reinstall the service with the same
options. Your drop-in files stay. For the .deb and .rpm packages:

```bash
sudo systemctl stop navidrome
sudo navidrome service uninstall
sudo navidrome service install --user navidrome --working-directory /var/lib/navidrome --configfile /etc/navidrome/navidrome.toml
sudo systemctl start navidrome
```

For a manual installation, use `/opt/navidrome/navidrome` and the options you installed it with.
