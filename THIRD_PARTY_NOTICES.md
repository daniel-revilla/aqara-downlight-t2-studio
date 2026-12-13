# Licencias y atribuciones — revisión previa a la publicación

Proyecto independiente; no existe patrocinio ni aval de los fabricantes o proyectos upstream. Las denominaciones se utilizan para identificar compatibilidad.

| Proyecto | Upstream | Licencia declarada en upstream (revisada 13-12-2026) |
|---|---|---|
| WindFront | https://github.com/Nerivec/zigbee2mqtt-windfront | GPL-3.0 |
| App scaffold HA WindFront | https://github.com/Nerivec/ha-zigbee2mqtt-windfront | Apache-2.0 |
| zigbee-herdsman-converters | https://github.com/Koenkk/zigbee-herdsman-converters | MIT (Copyright 2018 Koen Kanters) |
| Zigbee2MQTT | https://github.com/Koenkk/zigbee2mqtt | GPL-3.0 |
| Home Assistant | https://github.com/home-assistant | Se usa su API; no se redistribuye su frontend en este bundle |

El parche WindFront modifica código GPL; distribuir el parche/obras derivadas respetando GPL y conservar los avisos originales, con el fuente correspondiente y scripts de construcción en caso de distribuir binarios. El scaffold Apache no convierte la obra frontend GPL en Apache. Si se distribuye el scaffold, conservar su licencia y avisos Apache aplicables. No incluir dependencias compiladas ni `node_modules` en el repositorio inicial. Si se incorpora código sustancial de los conversores MIT, incluir el texto y aviso de copyright aplicable.

**Pendiente bloqueante antes de hacer público:** verificar los archivos LICENSE y NOTICE en las revisiones exactas de cada componente (la vista web de las licencias exactas de WindFront y scaffold no se pudo abrir). La revisión del scaffold comunicada desde el clon original es `c5f5a4d697f3ace055e47941800c6fdcdc4a7822`; falta verificar sus avisos y el contenido de la copia local. Elegir explícitamente la licencia de las contribuciones originales (propuesta: GPL-3.0 para el repositorio con parche WindFront, sujeto a verificación de compatibilidad y voluntad del titular), añadir su texto y avisos, documentar el alcance de cada licencia. El presente paquete privado no declara una licencia nueva ni pretende relicenciar terceros. No introducir una licencia MIT global sobre un parche GPL sin revisar las obligaciones upstream.
