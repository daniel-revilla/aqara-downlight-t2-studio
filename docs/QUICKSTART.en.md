# English quick start

Read [the full Spanish installation guide](INSTALACION.md) for all detailed steps, [security](../SECURITY.md) for the threat model, and [validation](../tests/VALIDACION.md) before relying on the installation.

1. Back up your HA and Zigbee2MQTT data. Use a working coordinator, authenticated MQTT broker and Zigbee2MQTT. Reference: LS-L08D firmware 12, Zigbee2MQTT 2.14.4, HA OS, SMLIGHT coordinator. Other versions are not certified.
2. In Zigbee2MQTT's own configuration enable `advanced.enable_external_js: true` and `homeassistant.enabled: true`. Merge existing keys; do not replace the file. Put `external-converter/aqara_downlight_t2.mjs` into the Zigbee2MQTT data directory's `external_converters/` folder. Remove competing definitions of this model from that folder (keep backups elsewhere). Restart Zigbee2MQTT and inspect logs. Pair a new light per the manufacturer's directions; for an already paired light, do not reset it merely for installation.
3. Check native light, effects, gradient, scenes and internal transitions. Scene activation options appear after you create a scene. The internal `none` value is reserved and deliberately hidden in custom frontends. Restore both transition times to 0 for instant response; do not write `disabled` or 65535.
4. Copy the entries in `home-assistant/mqtt.example.yaml` into Home Assistant's main `configuration.yaml`. Merge into an existing `mqtt:` list, not a second key. Adjust friendly name, topics and both unique/entity IDs for every light. Validate the YAML, restart HA and verify the MQTT text command entity and ACK sensor. The card uses these fixed-topic entities for advanced operations so normal users do not need administrator-only `mqtt.publish` access.
5. Copy `home-assistant/aqara-t2-card.js` to HA's `www/aqara-t2/` directory. Restart HA if the `www` directory is new. Add `/local/aqara-t2/aqara-t2-card.js?v=0.12.9-rc.1` as a JavaScript module in dashboard resources. Add a manual card:

```yaml
type: custom:aqara-t2-popup-card
entity: light.aqara_downlight_t2
name: Aqara Downlight T2
```

Use `custom:aqara-t2-card` for the full card. See `examples/cards.yaml` for ID overrides. The `mqtt_topic` setting from old versions is not required by the final card. The modal opens from the compact card; native global More Info remains unchanged. The labels are currently in Spanish.

6. Optional: use a compatible Shelly Gen4 in Zigbee profile, `detached` switch mode and `momentary` switch type. Have an electrician ensure the light remains safely powered during normal use. In the Zigbee2MQTT Bind tab, bind the correct switch endpoint to the light (endpoint 1) using `genOnOff`. Check that physical control works and reports state. Direct binding is independent of HA when the Zigbee path remains available.
7. Optional: apply and build the WindFront source patch using [windfront/README.md](../windfront/README.md). The clean frontend build and scaffold comparison were completed on December 13, 2026. A fresh end-to-end Home Assistant installation remains untested.
8. Test effects, scenes, color drafts, transitions, non-admin users, concurrent operations and recovery. No multi-light physical validation has been completed; avoid proprietary commands directed at groups.

Upstream docs: [Z2M external converters](https://www.zigbee2mqtt.io/advanced/more/external_converters.html), [binding](https://www.zigbee2mqtt.io/guide/usage/binding.html), [MQTT Text](https://www.home-assistant.io/integrations/text.mqtt/), [HA custom cards](https://developers.home-assistant.io/docs/frontend/custom-ui/custom-card/).
