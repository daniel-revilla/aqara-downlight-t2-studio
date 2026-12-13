# Third-party licenses and acknowledgements

Aqara Downlight T2 Studio is an independent community project.
It is not affiliated with or endorsed by Aqara or the upstream
projects mentioned below.

## Project license

Original contributions to Aqara Downlight T2 Studio are licensed
under GPL-3.0-or-later.

See LICENSE for the full GNU General Public License version 3.

Third-party components retain their original licenses,
copyright notices and applicable attribution requirements.

## Upstream projects

| Project | Repository | License |
|---|---|---|
| WindFront | https://github.com/Nerivec/zigbee2mqtt-windfront | GPL-3.0-or-later |
| Home Assistant WindFront scaffold | https://github.com/Nerivec/ha-zigbee2mqtt-windfront | Apache-2.0 |
| zigbee-herdsman-converters | https://github.com/Koenkk/zigbee-herdsman-converters | MIT |
| Zigbee2MQTT | https://github.com/Koenkk/zigbee2mqtt | GPL-3.0 |
| Home Assistant | https://github.com/home-assistant | API integration only; frontend not redistributed |

## WindFront

Upstream version: v2.15.5
Upstream commit: eedbc739829fa2eb2e9ce2a167081169c3d8f5f0

This project distributes a four-file source patch against
WindFront, modified during December 2026.

The original GPL license was verified at the referenced commit.
No precompiled frontend, node_modules or Docker image is
distributed in this repository.

## Home Assistant application scaffold

Upstream commit: c5f5a4d697f3ace055e47941800c6fdcdc4a7822

The Apache-2.0 license was verified at the referenced commit.
The local rootfs was compared with the upstream version and
no content differences were found.

The Dockerfile and application configuration were customized
during December 2026.

The original Apache license is preserved in
LICENSES/Apache-2.0.txt.

A combined application containing the GPL frontend must not
be described as Apache-2.0-only.

## Zigbee converter

Acknowledgement to zigbee-herdsman-converters and its authors.

Copyright (c) 2018 Koen Kanters.

The upstream MIT license is preserved in
LICENSES/MIT-zigbee-herdsman-converters.txt.

Any incorporated third-party code retains its applicable
copyright and license notices.

## Redistribution

Redistributors must comply with all applicable upstream
license requirements, including corresponding source
obligations when distributing GPL-covered binaries.

Preserve applicable copyright and attribution notices.

## Verified converter upstream reference

zigbee-herdsman-converters v26.139.0
Commit: 1bd479101c885596a92fd93f813dc59cbccf8585

The tag, commit and MIT license text were verified on 2026-12-13.
This reference does not constitute a complete source provenance audit.
