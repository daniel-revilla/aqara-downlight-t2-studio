# Arquitectura, protocolo y referencia técnica

## Componentes y fuentes de verdad

Zigbee2MQTT conserva la definición del modelo, los estados de aplicación y las escenas personalizadas; la luminaria conserva sus atributos internos. Home Assistant consume el estado MQTT y proporciona entidades y automatizaciones. La tarjeta personalizada es una capa de presentación (Custom Elements, Shadow DOM, `hass.callService`), sin dependencias externas obligatorias. El control compacto usa un diálogo modal propio; no intercepta el diálogo global More Info. WindFront se comunica con la API WebSocket de Zigbee2MQTT y no depende de la tarjeta HA.

## Protocolo Aqara observado

| Elemento | Valor |
|---|---|
| Modelo Zigbee | `lumi.models.4447_6213` |
| Endpoint | 1 |
| Cluster propietario | `0xFC0F` (64527), alias `aqaraDownlightEffects` |
| Manufacturer code | `0x115F` (4447) |
| Comando | `setScene` ID 0x0A |
| Respuesta | `setSceneResponse` ID 0x0B, status 0 para éxito |
| Campo `scene` | tipo ZCL 0x43, según definición del conversor |
| Efectos | breathe=1, color_switch=2, color_fade=3, blink=4 |

La definición nativa `genIdentify.triggerEffect` devolvió UNSUP_COMMAND en las pruebas; el conversor usa el clúster propietario. Los comandos descubiertos durante la investigación fueron 0, 2, 4, 6, 8, 10, 12, 14 y 18. No se afirma conocer el significado de todos ellos.

La función `encodeColor` transforma HEX RGB en valores linealizados sRGB, calcula X/Y/Z y normaliza X/Y a enteros de 16 bits. Cada color se codifica como `[161, 4, 26, xHi, xLo, yHi, yLo]`. La carga que funciona en firmware 12 se construye así:

```js
[1, 0, 165, 0, 1, 7, effectId, 8, ...speedBytes,
 19, colors.length, 20, 128 + colors.length, ...colorBytes]
```

`speedBytes` es `[speed]` cuando speed < 24 y `[24, speed]` en caso contrario. Este formato se deduce del código y de pruebas observadas, no de una especificación oficial de Aqara. No experimentar con comandos propietarios desconocidos en instalaciones críticas. El código exige `response.status === 0`; esto confirma la respuesta del dispositivo, no su salida luminosa.

`stop_effect` restaura la instantánea de iluminación anterior cuando existe, mediante comandos estándar de color, nivel y ON/OFF. En ausencia de instantánea usa las reglas de recuperación del conversor. Un reporte OFF elimina la referencia de efecto activo; el siguiente ON puede provocar lecturas de `currentX`, `currentY`, `colorTemperature`, `colorMode` y `currentLevel`. No se consultan rutinariamente atributos Hue/Saturation que el dispositivo no soportó. El apagado físico no implica que al volver a encender se reanude un efecto.

## Transiciones y binding

| Atributo genLevelCtrl | Unidad Zigbee | Propiedad |
|---|---|---|
| `onTransitionTime` | 0,1 s | `on_transition_time` |
| `offTransitionTime` | 0,1 s | `off_transition_time` |
| `onOffTransitionTime` | 0,1 s | antiguo; no admitido por el control final |

En la prueba inicial los tres atributos devolvían 15 (1,5 s). El ajuste interno a 0 permitió eliminar la transición física. El conversor final limita ON/OFF individual a 0–10 s, valida incrementos, escribe mediante el conversor nativo y lee ambos atributos de vuelta. Las propiedades independientes y `level_config` comparten la misma escritura. El sentinel 65535 no se admite en escritura; se preserva su significado en la lectura interna y las entidades numéricas no presentan un valor falso. Un valor fuera del rango puede quedar no disponible. El binding utiliza `genOnOff` (0x0006), no MQTT ni automatizaciones de HA. Los reportes son el mecanismo preferido; no se añadió polling periódico.

## Escenas y sincronización

Las escenas se almacenan bajo `endpoint.meta.aqaraCustomScenes` y se persisten mediante `endpoint.save()`. El listado dinámico de exposes se actualiza con `meta.deviceExposesChanged()`. Los nombres de 1–60 caracteres se comparan ignorando mayúsculas para duplicados; `none` está reservado. La activación recupera estado, brillo, color/temperatura y efecto con sus parámetros cuando corresponda. No se capturan transiciones ni se mide independientemente la iluminación. Los cambios manuales y reportes físicos relevantes invalidan la escena activa. La selección `none` no borra escenas; solo indica ausencia de escena seleccionada. No se garantiza el estado activo después de cualquier corte o comando externo.

## API MQTT (administrador o cliente autorizado)

Prefijo de referencia: `zigbee2mqtt/Aqara Downlight T2`; sustituir según instalación. Todos los ejemplos de escritura van al topic `/set`, no retenidos. La lectura de transición usa `/get`. No enviar a grupos.

| Operación | JSON payload |
|---|---|
| Efecto | `{"effect":"breathe"}` |
| Velocidad | `{"effect_speed":75}` |
| Colores | `{"gradient":["#FF0000","#00FF08"]}` |
| Activar | `{"custom_scene_activate":"Navidad"}` |
| Crear | `{"custom_scene_create":{"scene_name":"Prueba"}}` |
| Sobrescribir | `{"custom_scene_manage":{"target_scene":"Prueba","operation":"overwrite"}}` |
| Renombrar | `{"custom_scene_manage":{"target_scene":"Prueba","operation":"rename","new_name":"Prueba 2"}}` |
| Eliminar | `{"custom_scene_manage":{"target_scene":"Prueba 2","operation":"delete"}}` |
| Transiciones | `{"level_config":{"on_transition_time":1.5,"off_transition_time":3}}` |
| Leer transiciones (`/get`) | `{"level_config":""}` |

Los controles avanzados de la tarjeta ya no llaman `mqtt.publish`. Usan `text.set_value` y una plantilla fija en HA que envuelve el texto JSON como `{"aqara_command": "..."}`. Formato de solicitud: `[id, operación, ...argumentos]`, donde `id` son 24 dígitos hexadecimales minúsculos generados con `crypto.getRandomValues`. No se permite escoger topic, servicio o comando Zigbee. Texto máximo 255 caracteres.

| Operación | Argumentos |
|---|---|
| create | nombre |
| overwrite / delete | nombre |
| rename | nombre, nuevo nombre |
| gradient | colores deseados, colores base o null |
| transitions | ON deseado, OFF deseado, ON base, OFF base |

El conversor usa una cola por endpoint (máximo 32 escrituras pendientes), reutiliza los handlers internos sin bloquearse recursivamente y conserva la configuración de efectos aceptada más reciente. Detecta conflictos de colores mediante la base y de transiciones mediante lectura real. El historial volátil de hasta seis ACK por endpoint se publica como `id:status|id:status...` en `aqara_command_ack`. Estados posibles: `ok`, `conflict`, `invalid`, `error`; algunos errores previos a la validación del identificador o entrada en cola pueden no producir ACK. El sensor MQTT recibe los resultados; la tarjeta espera su ID hasta 45 s, no reintenta automáticamente. No se garantiza exactamente una ejecución tras reinicio/expulsión de historial ni una transacción global frente a pulsadores o comandos nativos. La confirmación de transiciones usa readback; para otras operaciones confirma el handler, no un sensor físico externo.

## Código de frontend y escalabilidad

`custom:aqara-t2-card` y `custom:aqara-t2-popup-card` comparten recurso y deducen IDs a partir de `entity`. Las dos entidades MQTT manuales se provisionan por luminaria. Los borradores de colores/transiciones se mantienen al detectar conflictos; descartarlos recupera el estado visible. La saturación se puede modificar tanto en la rueda como en el deslizador. No hay un fork de HA ni dependencia de HACS. Interfaz actualmente en español; traducción a otros idiomas pendiente. La gestión de escenas está limitada al endpoint individual; no usar grupos para los comandos propietarios.
