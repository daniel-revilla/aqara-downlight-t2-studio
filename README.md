# Aqara Downlight T2 Studio

Local-first advanced controls for Aqara Downlight T2 (LS-L08D, Zigbee model `lumi.models.4447_6213`) using Zigbee2MQTT and Home Assistant. An optional standalone WindFront customization complements the Home Assistant card. This is an independent community project, not affiliated with Aqara, Shelly, Home Assistant or Zigbee2MQTT.

**Status:** v1.0 preparation — source snapshot v0.12.9-rc.1, reported working on one physical downlight, including automations, direct button binding and non-admin controls. Not yet a public release or a general compatibility guarantee. The LS-L08E is declared as a white-label variant in the converter but has not been separately validated. See [release gates](docs/PUBLICACION.md).

[Guía completa en español](docs/INSTALACION.md) · [English quick start](docs/QUICKSTART.en.md) · [Technical reference](docs/ARQUITECTURA.md) · [Test checklist](tests/VALIDACION.md)

## Features

- Native Aqara breathe, color switch, color fade and blink; speed 1–100%, one to eight non-black HEX colors.
- Persistent per-device custom scenes, including creation, activation, overwrite, rename and deletion.
- Independent on/off transitions (0–10 s, 0.1 s steps) for direct Zigbee control; physical readback.
- Optional direct Zigbee binding from a compatible Shelly Gen4 momentary button, without HA in the control path.
- Home Assistant dashboard card and compact launcher with a custom popup, real-time HA state updates, no HACS or external browser dependencies.
- Fixed-topic MQTT command bridge for authorized non-admin users; serialized custom writes, correlated acknowledgements and draft conflict detection.
- Optional patched WindFront with left-aligned Apply buttons for selected composites, scene management controls and hidden `none` option.

## Components

| Path | Purpose | Validated version |
|---|---|---|
| `external-converter/aqara_downlight_t2.mjs` | Zigbee2MQTT external converter | 0.12.9-rc.1 |
| `home-assistant/aqara-t2-card.js` | Dashboard and popup cards | 0.12.9-rc.1 |
| `home-assistant/mqtt.example.yaml` | Fixed-topic text entity and acknowledgement sensor | 0.12.9 |
| `windfront/windfront-custom.4.patch` | Optional frontend source patch | 2.15.5-custom.4 |
| `examples/` | Card YAML and test automations | Examples |
| `tests/` | Validation checklist, audit snapshot and static check | Reference |

## Quick installation

1. Back up HA and Zigbee2MQTT. Install the external converter in Zigbee2MQTT's data directory under `external_converters`; enable trusted external JS and HA discovery in Zigbee2MQTT. Restart Zigbee2MQTT.
2. Pair or interview the downlight and verify its model, endpoint and controls. The converter replaces the stock definition for this Zigbee model; do not install competing converters.
3. Merge `home-assistant/mqtt.example.yaml` into HA's `configuration.yaml`, replacing the example names and topics for each device. Validate configuration and restart HA.
4. Copy the card JS into HA's `www/aqara-t2/` directory, register `/local/aqara-t2/aqara-t2-card.js?v=0.12.9-rc.1` as a JavaScript module and add one of the sample cards.
5. Optionally install the WindFront patch and configure direct binding. Complete the validation checklist before deploying to other lights.

The native Home Assistant More Info dialog is not globally replaced. The custom popup opens from the compact card. Device-specific advanced commands are not supported as group commands. The two command/ACK entities are manually configured per light. See [security and known limitations](SECURITY.md).

## License and attribution

Publication is gated on review and approval of the applicable licenses. This preparation bundle does not yet grant a new project-wide license. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Do not publish until the release checklist is complete.

## License and acknowledgements

Original contributions are licensed under GPL-3.0-or-later.
See [LICENSE](LICENSE) and
[third-party notices](THIRD_PARTY_NOTICES.md).

Third-party components retain their respective licenses.
