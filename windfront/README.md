# WindFront Custom — 2.15.5-custom.4

Optional standalone frontend. No changes are needed to Zigbee2MQTT's bundled frontend. This patch is a four-file diff against upstream WindFront v2.15.5. It is not a full fork, nor a prebuilt Docker image. See the [license notes](../THIRD_PARTY_NOTICES.md) before redistribution.

## Build on the Mac (reference procedure)

The reference used Node v22.24.0 and npm 12.2.3. Use a separate working directory; do not overwrite a working clone. Record and compare the tag commit to the reference `eedbc739829fa2eb2e9ce2a167081169c3d8f5f0` (from the reported Git output).

```bash
REPO="$HOME/Documents/aqara-downlight-t2-studio"
mkdir -p "$HOME/Documents/aqara-build"
cd "$HOME/Documents/aqara-build"
git clone https://github.com/Nerivec/zigbee2mqtt-windfront.git
cd zigbee2mqtt-windfront
git switch -c aqara-custom-scenes v2.15.5
git rev-parse HEAD
git describe --tags --always
git apply --check "$REPO/windfront/windfront-custom.4.patch"
git apply "$REPO/windfront/windfront-custom.4.patch"
npm ci
git diff --check
npm run typecheck
npm test
npm audit
npm run build
```

Stop on any error or unexpected source revision. Do not apply the patch a second time. `npm ci` uses the patched lockfile; review any new audit results rather than automatically running `npm audit fix`. A clean build from the pinned upstream commit was successfully completed on 2026-12-13 using Node.js 22.24.0 and npm 12.2.3. All 49 tests passed, TypeScript reported no errors, npm audit reported zero vulnerabilities, and both production and onboarding builds completed. Check `dist/index.html`, `dist/assets` and `dist/onboarding` after build.

## Package as a local Home Assistant app

The successful deployment used the upstream `ha-zigbee2mqtt-windfront/windfront` app scaffold, retaining its `rootfs` (nginx config, MIME definitions, s6 startup scripts), replacing its Dockerfile/configuration and copying `dist/`. The original Mac clone reported scaffold commit `c5f5a4d697f3ace055e47941800c6fdcdc4a7822`. The Apache-2.0 license was verified at this exact revision on 2026-12-13. The local rootfs matched upstream, and the customized Dockerfile and configuration were compared. Do not silently use today's `main` as a reproducible pin. For the existing installation, use the already validated `~/Documents/ha_windfront/windfront-custom` directory. For a fresh install, clone the scaffold and check out the recorded revision:

```bash
cd "$HOME/Documents/aqara-build"
git clone https://github.com/Nerivec/ha-zigbee2mqtt-windfront.git
git -C ha-zigbee2mqtt-windfront checkout c5f5a4d697f3ace055e47941800c6fdcdc4a7822
cp -R ha-zigbee2mqtt-windfront/windfront windfront-custom
cp -R zigbee2mqtt-windfront/dist windfront-custom/dist
```

The following two files reproduce the essential customization from the validated setup. The frontend clean build and local scaffold comparison have been validated separately. A fresh end-to-end Home Assistant installation remains untested. Preserve its license and attribution files. Do not include an `image:` key pointing to upstream prebuilt images: this app must build the local `dist`.

`windfront-custom/config.yaml`:

```yaml
name: Zigbee2MQTT WindFront Custom
version: "2.15.5-custom.4"
breaking_versions: []
slug: windfront_custom
description: Zigbee2MQTT WindFront with custom scene manager
url: "https://github.com/Nerivec/ha-zigbee2mqtt-windfront"
panel_icon: "mdi:zigbee"
arch:
  - aarch64
  - amd64
init: false
ingress: true
map:
  - addon_config:rw
options:
  api_urls: ""
  api_names: ""
schema:
  api_urls: str
  api_names: str
```

`windfront-custom/Dockerfile`:

```dockerfile
ARG BUILD_FROM=ghcr.io/home-assistant/base:3.23
FROM ${BUILD_FROM}
RUN apk --no-cache add nginx gettext-envsubst tzdata \
    && mkdir -p /run/nginx /var/www/windfront \
    && rm -rf /tmp/* /etc/nginx
COPY dist/ /var/www/windfront/
RUN chown -R root:root /var/www/windfront
COPY rootfs /
RUN chmod 755 /etc/s6-overlay/s6-rc.d/nginx/run \
    /etc/s6-overlay/s6-rc.d/nginx/finish
```

These are documented reconstruction snippets, not independently tested app packaging files. The local Dockerfile and configuration were compared with the pinned upstream scaffold. A fresh installation using these snippets remains untested. Do not reproduce the historical Apache-only Docker image license label for the combined GPL frontend and Apache scaffold. The local base image tag is not pinned by digest. Do not label the complete image as Apache-only: the frontend is GPL-3.0 upstream.

## Deploy (successful Samba method)

1. Start Samba Share with `local_apps` enabled and mount `smb://homeassistant.local/local_apps` on the Mac. Use a trusted LAN and authenticated access.
2. For a new installation copy the entire prepared app folder. For updates stop only WindFront Custom and increment `version` in the local app's `config.yaml`. Make a backup of the existing local app outside the share. Verify `dist` contains the new compiled code.
3. Transfer to an empty target directory. The working procedure recreates the target folder on updates; ensure it contains only the custom app build inputs and that your local backup is complete. `--inplace` avoids temporary dot-underscore filenames blocked by Samba's veto rules. Never remove the entire `local_apps` share.

```bash
mount | grep local_apps
cd "$HOME/Documents/aqara-build/windfront-custom" # or the validated local app folder
ls -l config.yaml Dockerfile dist/index.html
# New install: destination must not already exist. For an update, stop the app,
# back up the old remote folder and move it outside local_apps before mkdir.
mkdir /Volumes/local_apps/windfront-custom
rsync -rvc --inplace --exclude='.DS_Store' --exclude='._*' \
  ./ /Volumes/local_apps/windfront-custom/
diff -qr -x '.DS_Store' -x '._*' . /Volumes/local_apps/windfront-custom/
grep '^version:' /Volumes/local_apps/windfront-custom/config.yaml
```

If transfer fails or diff shows differences, stop and resolve them before building. Refresh the HA app store, locate Local apps → Zigbee2MQTT WindFront Custom and install/update. Configure:

```yaml
api_urls: 45df7312-zigbee2mqtt:8099/api
api_names: Zigbee2MQTT
```

The `api_urls` above is the reference internal app hostname and port, not universal. Use the actual Zigbee2MQTT hostname/port for your installation (no protocol for this scaffold setting). Start and open the custom app directly via its web UI; enable sidebar/startup as desired after validation. If the stock UI shows `none`, confirm you opened the custom app rather than the bundled Z2M frontend. Keep the original as fallback and stop Samba when no longer needed.

## Verification

- `none` is absent only visually in custom scene activation; it remains a valid internal state.
- Apply is left-aligned for create/manage scenes and `level_config`; the patch does not change all Apply buttons globally.
- Scene management uses a dropdown, vertical radios, rename-only new-name field and red Delete Apply.
- Standalone transition numbers may also be exposed; no additional hiding patch was implemented. Both forms refer to the same physical attributes.
- No modification to authentication or MQTT logic is made by this patch. The `level_config` alignment applies wherever that property occurs; do not claim device-only scoping.
