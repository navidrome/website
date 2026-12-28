# Navidrome Website

![Build](https://img.shields.io/github/actions/workflow/status/navidrome/website/prod-build-deploy.yml?branch=master&logo=github&style=flat-square)


## Running in a container locally

You can run this project inside a [Docker](https://docs.docker.com/)
container. The container runs with a volume bound to the project's source
folder. This approach doesn't require you to install any dependencies other
than [Docker Desktop](https://www.docker.com/products/docker-desktop) on
Windows and Mac, and [Docker Compose](https://docs.docker.com/compose/install/)
on Linux.

1. Build the docker image

    ```bash
    docker compose build
    ```

2. Run the built image

    ```bash
    docker compose up
    ```

   > NOTE: You can run both commands at once with `docker compose up --build`.

3. Verify that the service is working.

   Open your web browser and type `http://localhost:1313` in your navigation bar.
   This opens a local instance of the project's homepage. You can now make
   changes to the source code, and those changes will immediately show up in your
   browser after you save.

### Cleanup

To stop Docker Compose, on your terminal window, press **Ctrl + C**.

To remove the produced images, run:

```bash
docker compose rm
```
For more information, see the [Docker Compose
documentation](https://docs.docker.com/compose/gettingstarted/).

## Setting up local environment

1. Install dependencies:
    - [Go][]
    - [Hugo][] extended, version 0.166.0 (the version pinned in `package.json`)
    - [Node.js][]
   
### Linux
#### Debian-based distributions (e.g., Ubuntu)
```bash
# Install Go
sudo apt update
sudo apt install golang-go

# Install Hugo
sudo apt install hugo

# Install Node.js
sudo apt install nodejs npm
```

#### Arch Linux
```bash
# Install Go
sudo pacman -S go

# Install Hugo
sudo pacman -S hugo

# Install Node.js
sudo pacman -S nodejs npm
```

### macOS
```bash
# Install Homebrew if not already installed
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"

# Install Go
brew install go

# Install Hugo (extended version)
brew install hugo

# Install Node.js
brew install node
```

### Windows
```powershell
# Install Chocolatey (if not already installed)
Set-ExecutionPolicy Bypass -Scope Process -Force; [System.Net.ServicePointManager]::SecurityProtocol = [System.Net.ServicePointManager]::SecurityProtocol -bor 3072; iex ((New-Object System.Net.WebClient).DownloadString('https://community.chocolatey.org/install.ps1'))

# Install Go
choco install golang

# Install Hugo (extended version)
choco install hugo-extended

# Install Node.js
choco install nodejs
```

2. Clone this repository:
```bash
git clone https://github.com/navidrome/website
cd website
```

3. Install the npm dependencies. The Docsy theme gets Bootstrap and Font Awesome from npm, and
   production builds run PostCSS:
```bash
npm install
```

4. Install [Dart Sass](https://gohugo.io/functions/css/sass/#dart-sass) **1.x** (the site's builds
   use 1.104.0). Docsy compiles its SCSS with it, so the `sass` command must be on your `PATH`.
   Don't use Dart Sass 2.x: it removed color functions Bootstrap still uses, and the build fails
   with `Undefined operation "red(#0d6efd) > 0"`. Check with `sass --version`.
   - macOS: `brew install sass/sass/sass` · Linux: `sudo snap install dart-sass`
   - Windows: download `dart-sass-1.104.0-windows-x64.zip` from the
     [Dart Sass 1.104.0 release](https://github.com/sass/dart-sass/releases/tag/1.104.0), unzip it,
     and add the `dart-sass` folder to your `PATH`.

   The Docker setup already includes it.

> NOTE: For Windows users, be sure to install the extended edition of Hugo via `choco install hugo-extended`.

## Running the website locally

Building and running the site locally requires a recent `extended` version of [Hugo](https://gohugo.io).
You can find out more about how to install Hugo for your environment in our
[Getting started](https://www.docsy.dev/docs/getting-started/#prerequisites-and-installation) guide.

Once you've made your working copy of the site repo, from the repo root folder, run:

```bash
hugo server
```

This will start Hugo and serve the site at [http://localhost:1313](http://localhost:1313).

## Credits

Photos from Unsplash by:
* [Travis Yewell](https://unsplash.com/@shutters_guild?utm_source=unsplash&amp;utm_medium=referral&amp;utm_content=creditCopyText)
* [Florencia Viadana](https://unsplash.com/@florenciaviadana?utm_source=unsplash&amp;utm_medium=referral&amp;utm_content=creditCopyText")
* [Lee Peterson](https://unsplash.com/@ljpuk?utm_source=unsplash&utm_medium=referral&utm_content=creditCopyText)
      

[Go]: https://www.docsy.dev/docs/get-started/docsy-as-module/installation-prerequisites/#install-go-language
[Hugo]: https://www.docsy.dev/docs/get-started/docsy-as-module/installation-prerequisites/#install-hugo
[Node.js]: https://www.docsy.dev/docs/get-started/docsy-as-module/installation-prerequisites/#installupgrade-nodejs

