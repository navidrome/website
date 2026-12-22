---
title: Security Considerations
linkTitle: Security Considerations
date: 2017-01-02
weight: 20
description: >
  Information on how to making your installation more secure
aliases:
  - /docs/usage/security/
---


## Permissions

**You should NOT run Navidrome as `root`**. 
Ideally you should have it running under its own user and enable the `EnforceNonRootUser` configuration option.
Navidrome only needs read-only access to the Music Folder, and read-write permissions to the Data Folder.

## Encrypted passwords
To be able to keep compatibility with the Subsonic API and its clients, Navidrome needs to store user's passwords in its database. By default, Navidrome
encrypts the passwords in the DB with a shared encryption key, just for the sake of obfuscation as this key can be easily found in the codebase.

This key can be overridden by the config option `PasswordEncryptionKey`. Once this option is set and Navidrome is restarted, it will re-encrypt all passwords with this new key. This is a one-time only configuration, and after this point the config option cannot be changed anymore or else users won't be able to authenticate.

## Network configuration

Even though Navidrome comes with an embedded, full-featured HTTP server, you should seriously consider running it
behind a reverse proxy (Ex: Caddy, Nginx, Traefik, Apache) for added security, including setting up SSL.
There are tons of good resources on the web on how to properly setup a reverse proxy.

When using Navidrome in such configuration, you may want to prevent Navidrome from listening to all IPs configured
in your computer, and only listen to `localhost`. This can be achieved by setting the `Address` flag to `localhost`.

### Client IP behind a reverse proxy

Navidrome uses the client IP in its logs and for the [login rate limit](#limit-login-attempts) (`AuthRequestLimit`).
Behind a reverse proxy, all requests come from the proxy, so Navidrome must read the client IP from a header that the proxy sets.

Navidrome reads these headers only when the request comes from a proxy listed in `ExtAuth.TrustedSources`.
For all other requests, it uses the address of the peer that connected to it.

By default, Navidrome uses the first of these that holds a valid IP:

1. `X-Forwarded-For`, read from right to left, skipping the addresses listed in `ExtAuth.TrustedSources`
2. `X-Real-IP`
3. `True-Client-IP`
4. The address of the peer

A proxy passes on any header that it does not set itself, so clients can send these headers too.
The default order is safe only when your proxy sets `X-Forwarded-For`. Caddy's `reverse_proxy` does this by default.
With nginx, add this line:

```nginx
proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
```

If your proxy sets only one header, set the `ClientIPHeader` option to its name. Navidrome then reads only that header.
If the header is missing or does not hold a valid IP, Navidrome uses the peer address, and does not try other headers.
For example, if nginx sets only `X-Real-IP`:

```nginx
proxy_set_header X-Real-IP $remote_addr;
```

```toml
ClientIPHeader = "X-Real-IP"
```

If you set `ClientIPHeader` to `X-Forwarded-For` (in any case), Navidrome reads it from right to left, as above.

Without `ExtAuth.TrustedSources`, `ClientIPHeader` has no effect, and Navidrome logs a warning at startup.
If `ClientIPHeader` is not a valid header name, Navidrome does not start.

{{% alert color="warning" title="Important" %}}
Setting `ExtAuth.TrustedSources` also turns on [externalized authentication](#externalized-authentication),
because `ExtAuth.UserHeader` defaults to `Remote-User`. If you set `ExtAuth.TrustedSources` only to get the real
client IP, also set `ExtAuth.UserHeader` to an empty value:

```toml
ExtAuth.TrustedSources = "172.18.0.0/16"
ExtAuth.UserHeader = ""
```
{{% /alert %}}

## Externalized authentication

When externalized authentication is enabled, Navidrome trusts the authenticated user header (configured with the `ExtAuth.UserHeader` option, by default `Remote-User`).

In principle, the authenticated user header is ignored if requests don't come from a reverse proxy trusted with the `ExtAuth.TrustedSources` option. This check can however be fooled by requests with a forged source IP address if the reverse proxy can be bypassed (e.g. a request sent by a compromised service running next to Navidrome).

When using externalized authentication in a fresh installation, the first user created through this method will automatically be granted admin privileges, consistent with the behavior when creating the first user through the web interface.

### Listening on a UNIX socket

If you are listening on a UNIX socket (`Address` option) and enable externalized authentication (`ExtAuth.TrustedSources` configured with the special value `@`), any process able to write to the socket can forge authenticated requests.

Make sure to properly protect the socket with user access controls (see the `UnixSocketPerm` option).

### Reverse proxy with a dynamic IP address

Navidrome does not support resolving hostnames in the `ExtAuth.TrustedSources` configuration option.

In scenarios where the reverse proxy has a dynamic IP address, for example when you use docker, you might consider using `0.0.0.0/0` to allow requests from the reverse proxy. This essentially disables the check, so you have to make sure that only the reverse proxy can send requests to Navidrome.

In particular with docker and docker-compose, without extra configuration containers are usually placed on the same default network and can therefore freely communicate.

### Potential HPP vulnerability

When externalized authentication is enabled, Navidrome currently does not disable the other authentication methods. This could potentially create an HTTP Parameter Pollution vulnerability if the reverse proxy is misconfigured, or due to a bug or oversight in Navidrome.

You should make sure that the authenticated user header is always set for requests against protected endpoints. As a rule of thumb, for an externalized authentication setup, the only endpoints that are not protected are `/rest/*` (depending on whether your proxy can handle the subsonic authentication scheme) and `/share/*`.

## Transcoding configuration

To configure transcoding, Navidrome's WebUI provide a screen that allows you to edit existing
transcoding configurations and to add new ones. That is similar to other music servers available
in the market that provide transcoding on-demand.

The issue with this is that it potentially allows an attacker to run any command in your server.
This married with the fact that some Navidrome installations don't use SSL and/or run it as a
super-user (_root_ or _Administrator_), is a recipe for disaster!

In an effort to make Navidrome as secure as possible, we decided to disable the transcoding
configuration editing in the UI by default. If you need to edit it (add or change a configuration),
start Navidrome with the `ND_ENABLETRANSCODINGCONFIG` set to `true`. After doing your changes,
don't forget to remove this option or set it to `false`.

## Limit login attempts

To protect against brute-force attacks, Navidrome is configured by default with a login rate limiter,
It uses a [Sliding Window](https://blog.cloudflare.com/counting-things-a-lot-of-different-things/#slidingwindowstotherescue)
algorithm to block too many consecutive login attempts. It is enabled by default and you don't need to do anything.
The rate limiter can be fine tuned using the flags `AuthRequestLimit` and `AuthWindowLength` and can be disabled by
setting `AuthRequestLimit` to `0`, though it is not recommended.

The limiter counts attempts by client IP. If Navidrome runs behind a reverse proxy, see
[Client IP behind a reverse proxy](#client-ip-behind-a-reverse-proxy). Otherwise all clients get the proxy's IP.

## Limit transcoding

Each stream that Navidrome transcodes starts an `ffmpeg` process. By default there is no limit on how many
can run at the same time, so one user can keep the CPU busy by starting many streams. If you share your server
with people you do not fully trust, set a limit with these [configuration options](/docs/usage/configuration/options/):

- `Transcoding.MaxConcurrent`: the maximum number of transcodes for the whole server
- `Transcoding.MaxConcurrentPerUser`: the maximum number of transcodes for one user

When a limit is reached, a new transcode request gets an HTTP `429 Too Many Requests` error. Streams that are not
transcoded, and files already in the transcoding cache, do not count. When a limit is set, Navidrome also stops the
`ffmpeg` process as soon as the client disconnects. Without a limit, set `Transcoding.EnableCancellation` to `true`
to get the same behavior.
