# Guía de instalación desde cero

**Aqara Downlight T2 Enhanced — preparación v1.0** · 13 de diciembre de 2026

Esta guía describe la ruta de instalación que consolidó el proyecto, no la cronología de intentos fallidos. Los archivos de referencia permanecen en sus versiones efectivamente validadas. No es necesario instalar versiones intermedias. Las comprobaciones de una instalación nueva completa y de varios downlights simultáneos siguen pendientes.

## 1. Qué instalar y qué es opcional

| Componente | Necesidad | Referencia validada |
|---|---|---|
| Aqara Downlight T2 | Necesario | LS-L08D, `lumi.models.4447_6213`, firmware 12 |
| Coordinador Zigbee | Necesario | SMLIGHT SLZB-MR4U, radio CC2674P10 en Zigbee; PoE en la instalación de referencia |
| Zigbee2MQTT | Necesario | 2.14.4, versión observada durante la integración |
| Broker MQTT | Necesario | Mosquitto |
| Home Assistant | Necesario para la tarjeta y automatizaciones | HA OS en VM UTM; Core 2026.12.1 citado en la sesión (confirmar versión final) |
| External Converter | Necesario | v0.12.9-rc.1 |
| Tarjeta HA | Para la interfaz personalizada | v0.12.9-rc.1 |
| Shelly Gen4 y pulsador momentáneo | Opcional | 1/1PM Gen4; modo Zigbee, detached |
| WindFront Custom | Opcional | 2.15.5-custom.4, basado en v2.15.5 |
| Mac, Samba y Node.js | Para el método de despliegue de WindFront | Node 22.24.0, npm 12.2.3; Git disponible |

La tarjeta no necesita HACS. Zigbee2MQTT y WindFront Custom son aplicaciones distintas: ambas muestran los mismos dispositivos, pero solo la segunda contiene el parche visual. Es posible utilizar el conversor sin WindFront Custom.

## 2. Arquitectura y preparación

```mermaid
flowchart TD
  HA[Home Assistant: tarjeta y automatizaciones] <-->|MQTT| M[Mosquitto]
  M <--> Z[Zigbee2MQTT y conversor]
  W[WindFront Custom] <-->|WebSocket| Z
  Z <--> C[Coordinador Zigbee]
  C <--> L[Aqara T2]
  C <--> S[Shelly Gen4]
  S -->|Binding Zigbee directo| L
```

La luz debe permanecer alimentada para responder por Zigbee. El pulsador acciona una entrada del Shelly, no interrumpe la alimentación de la luminaria durante el uso normal. El diseño eléctrico y las protecciones son responsabilidad de un instalador cualificado: aquí se describe la configuración lógica, no el cableado de red eléctrica. Mantén un mecanismo seguro de desconexión.

1. Instala HA OS (la referencia utilizó UTM) o una instalación compatible. Instala Mosquitto y Zigbee2MQTT, configura la integración MQTT con un usuario propio y autentificación; nunca publiques credenciales ni claves de red.
2. Configura el coordinador según sus instrucciones y verifica que Zigbee2MQTT arranca y que la red Zigbee está operativa. La configuración IP, puerto y tipo de adaptador depende del hardware; conserva los valores correctos para tu radio. No copies valores de red de otra vivienda.
3. Crea una copia de seguridad de HA y de los datos de Zigbee2MQTT (incluidos base de datos, configuración y respaldo de coordinador). Guarda fuera de los directorios cargados automáticamente. No cambies canal, PAN ni clave de red para instalar este proyecto.
4. Si necesitas transferir archivos en HA OS, usa Samba Share desde una red de confianza: habilita solo los recursos requeridos (`config` o `local_apps`), credenciales fuertes y firma SMB; desactívalo al finalizar. Nunca lo expongas a Internet.

## 3. Instalar el conversor

En la instalación de referencia `data_path` de la aplicación Zigbee2MQTT era `/config/zigbee2mqtt`. Comprueba el tuyo. La carpeta de conversores se encuentra **dentro del directorio de datos de Zigbee2MQTT**, no en la configuración principal de HA.

En el `configuration.yaml` interno de Zigbee2MQTT, integra estas opciones conservando las otras claves existentes:

```yaml
advanced:
  enable_external_js: true
homeassistant:
  enabled: true
```

Habilitar JavaScript externo permite ejecutar código con los permisos del servicio. Instala únicamente código revisado y de confianza. En Zigbee2MQTT 2.11+ esta opción es necesaria para cargar los archivos externos. No confundir con el YAML de opciones de la aplicación de HA.

En el Mac, una vez montado `smb://homeassistant.local/config` y descomprimido el repositorio en `~/Documents/aqara-downlight-t2-enhanced`, se puede copiar así (ajusta ambas rutas si difieren):

```bash
cd ~/Documents/aqara-downlight-t2-enhanced
mkdir -p /Volumes/config/zigbee2mqtt/external_converters
cp external-converter/aqara_downlight_t2.mjs \
  /Volumes/config/zigbee2mqtt/external_converters/aqara_downlight_t2.mjs
```

No dejes versiones anteriores `.mjs`, `.js` o `.cjs` que definan el mismo modelo en ese directorio. Reinicia Zigbee2MQTT y revisa sus registros. Comprueba que el dispositivo se identifica como `LS-L08D`. Para un dispositivo nuevo, habilita temporalmente Permit join, sigue el procedimiento de emparejamiento/restablecimiento de Aqara y deshabilita Permit join al finalizar. Si ya estaba emparejado, no lo elimines ni restablezcas para instalar el conversor; comprueba el reconocimiento y reconfigura/entrevista solo si hace falta.

El conversor declara `LS-L08E` como white label, pero no se ha validado físicamente esa variante. No actualices el firmware OTA sin revisar compatibilidad y respaldar primero; firmware 12 es el de referencia.

## 4. Validar controles del dispositivo

En Zigbee2MQTT, dispositivo → Funciones expuestas, comprueba: State, Brightness, Color temp, Color XY/HS, Effect, Effect speed, Effect colors, Scenes, Create scene, Manage scenes y Transition settings. Si aún no tienes escenas, crea una con nombre no reservado para que aparezca el selector.

- Efectos: `breathe`, `color_switch`, `color_fade`, `blink`, `stop_effect`. Velocidad 1–100. Colores HEX RGB entre uno y ocho; negro puro no admitido.
- Escenas: nombres de 1–60 caracteres; sin duplicados ignorando mayúsculas; `none` reservado internamente. Capturan iluminación y, cuando procede, efecto/velocidad/colores, no tiempos de transición. Se guardan en los metadatos de endpoint de Zigbee2MQTT, no como escenas nativas HA ni en la memoria de escenas Zigbee de la luminaria.
- Transiciones: `on_transition_time` y `off_transition_time` en segundos (0–10; 0,1 de paso). Para instantáneo, usa ambos a 0. No uses `disabled` ni escribas 65535: en este firmware se observó pérdida de respuesta del pulsador. El atributo general `on_off_transition_time` no tuvo efecto apreciable en la prueba; no forma parte del control admitido. Los campos históricos pueden aparecer en el JSON sin ser controles activos.
- El parámetro de opción `transition` de Zigbee2MQTT afecta a comandos gestionados por Z2M; no sustituye los atributos internos para el binding directo.

Para inicializar los números de transición, desde HA (administrador) → Herramientas para desarrolladores → Acciones:

```yaml
action: mqtt.publish
data:
  topic: "zigbee2mqtt/Aqara Downlight T2/get"
  payload: '{"level_config":""}'
  retain: false
```

Sustituye el friendly name y el prefijo si no coinciden. Verifica los valores reales en el estado MQTT. Si antes configuraste la luminaria con un valor no admitido, pon ambos tiempos a 0 mediante el control validado antes de probar el pulsador.

## 5. Integración nativa con Home Assistant

En Configuración → Dispositivos y servicios → MQTT → Aqara Downlight T2, verifica las entidades. Los IDs dependen de tu nombre y registro de entidades; no renombres entidades que ya estén en uso sin revisar automatizaciones.

| Entidad de referencia | Función |
|---|---|
| `light.aqara_downlight_t2` | Estado, brillo, temperatura y color, efectos |
| `number.aqara_downlight_t2_speed` | Velocidad (`effect_speed` en MQTT) |
| `select.aqara_downlight_t2_custom_scene_activate` | Escenas; incluye `none` |
| `sensor.aqara_downlight_t2_gradient` | Lista de colores, solo lectura |
| `number.aqara_downlight_t2_on_transition_time` | Tiempo ON |
| `number.aqara_downlight_t2_off_transition_time` | Tiempo OFF |
| `select.aqara_downlight_t2_power_on_behavior` | Comportamiento tras corte |
| `button.aqara_downlight_t2_identify` | Identificación |
| `update.aqara_downlight_t2` | Firmware, si disponible |

En Herramientas para desarrolladores → Plantillas, usa:

```jinja
{% set device = device_id('Aqara Downlight T2') %}
{% for entity in device_entities(device) | sort %}
{{ entity }}: {{ states(entity) }}
{% endfor %}
```

Si la escena aparece como `unknown`, crea o activa una escena y comprueba el JSON. No es necesario modificar el selector para ocultar `none`: el valor se usa internamente y nuestra tarjeta lo oculta.

## 6. Configurar el canal restringido para usuarios normales

Desde HA 2026.10 `mqtt.publish` requiere administrador. La tarjeta final usa `text.set_value` sobre una entidad MQTT preconfigurada, en vez de permitir publicaciones arbitrarias. Se necesitan **dos entidades manuales por luminaria**. Copia el bloque de [`home-assistant/mqtt.example.yaml`](../home-assistant/mqtt.example.yaml) dentro de `/config/configuration.yaml` de Home Assistant (no el de Zigbee2MQTT).

```yaml
mqtt:
  - text:
      name: "Aqara Downlight T2 Aqara command"
      default_entity_id: text.aqara_downlight_t2_aqara_command
      unique_id: aqara_t2_local_command_v0129
      command_topic: "zigbee2mqtt/Aqara Downlight T2/set"
      command_template: '{{ {"aqara_command": value} | to_json }}'
      min: 1
      max: 255
      qos: 0
      retain: false
  - sensor:
      name: "Aqara Downlight T2 Aqara command ack"
      default_entity_id: sensor.aqara_downlight_t2_aqara_command_ack
      unique_id: aqara_t2_local_command_ack_v0129
      state_topic: "zigbee2mqtt/Aqara Downlight T2"
      value_template: '{{ value_json.aqara_command_ack | default("", true) }}'
```

Si ya existe `mqtt:`, añade los elementos en su lista existente; no dupliques la clave ni elimines otras integraciones. Si MQTT está configurado mediante `!include`, edita el archivo incluido con la estructura adecuada. Para cada nueva luminaria usa IDs y `unique_id` distintos y topics que correspondan a esa única luminaria, nunca un grupo o comodín. Valida en Herramientas para desarrolladores → YAML → Comprobar configuración; si es correcta, reinicia HA. No hace falta reiniciar Mosquitto.

Comprueba que `text.aqara_downlight_t2_aqara_command` y `sensor.aqara_downlight_t2_aqara_command_ack` existen. `unknown` inicialmente es normal; el sensor recibe su primer resultado al ejecutar una operación. Conserva la publicación normal del estado de Zigbee2MQTT (incluido el modo de estado optimista requerido por el fallback del conversor); si has personalizado esta opción, valida el canal antes de confiar en él. No concedas permisos administrativos para resolver errores: revisa los IDs, topics y permisos de las entidades.

## 7. Instalar tarjeta completa o ventana emergente

```bash
mkdir -p /Volumes/config/www/aqara-t2
cp home-assistant/aqara-t2-card.js \
  /Volumes/config/www/aqara-t2/aqara-t2-card.js
```

Si es la primera vez que se crea `www`, reinicia HA. En Configuración → Paneles de control → Recursos (modo avanzado si no aparece), añade como módulo JavaScript:

```
/local/aqara-t2/aqara-t2-card.js?v=0.12.9-rc.1
```

Crea un panel de pruebas y añade una tarjeta manual:

```yaml
type: custom:aqara-t2-popup-card
entity: light.aqara_downlight_t2
name: Aqara Downlight T2
```

Para la versión completa, cambia `type` por `custom:aqara-t2-card`. Ambas comparten un recurso JS. El botón de encendido de la tarjeta compacta actúa directamente; pulsar el nombre abre el popup propio. No se reemplaza globalmente More Info de HA. El acceso al control original permanece disponible.

Los IDs relacionados se deducen del prefijo de `entity`. Si difieren, sobrescribe explícitamente `speed_entity`, `scene_entity`, `gradient_entity`, `on_transition_entity`, `off_transition_entity`, `command_entity` y `ack_entity` (ver ejemplo YAML). La versión final **no usa** `mqtt_topic` para comandos avanzados: la ruta fija se define en las entidades MQTT del paso 6.

La interfaz permite siete controles: encendido, brillo, color (rueda, saturación y HEX), temperatura, escenas, efectos y transiciones. Los colores y transiciones avanzados se guardan al pulsar Aplicar; al detectar un conflicto se conserva el borrador. Una confirmación positiva significa que el conversor respondió, no una medición de luz. Si no llega en 45 segundos, comprueba el estado antes de reintentar.

## 8. Pulsadores físicos: Shelly Gen4 (opcional)

1. Asegúrate de que el relé y la luminaria están correctamente instalados, alimentados y en la misma red Zigbee. Configura el Shelly en perfil Zigbee según la documentación de su modelo y firmware. En la instalación de referencia se desactivó Wi-Fi del Shelly durante el uso Zigbee y se observó menor latencia; no es una garantía para otras redes.
2. En las funciones expuestas del Shelly, selecciona `switch_mode_sw1: detached`, `switch_type_sw1: momentary`. Configura el comportamiento del relé al retorno de alimentación de modo que la luz siga disponible, conforme al diseño del instalador. En la prueba se utilizó ON para mantener alimentación. Si tu firmware muestra otras etiquetas, verifica su documentación antes de aplicarlas.
3. En Vincular/Bind, elige el endpoint de entrada del Shelly correspondiente a SW1 según el dispositivo y como destino el Aqara (endpoint 1) o un grupo Zigbee real. Selecciona `genOnOff` (0x0006). Confirma que el binding se realiza sin errores. Si el Shelly ofrece `momentary_toggle_binding_sw1`, verifica su comportamiento de toggle según el modelo. No supongas que todos los Gen4 exponen lo mismo.
4. Ajusta la transición interna ON y OFF a cero para encendido instantáneo. La solución verificada consistió en ajustar los atributos de `genLevelCtrl`, no solo la opción general `transition` de Zigbee2MQTT.
5. Pulsa físicamente: la luz debe cambiar sin automatización y HA debe reflejarlo mediante reportes. Comprueba apagado durante un efecto o escena y encendido posterior: no presupongas que reanuda el efecto. Prueba interrupción de servicios de forma segura siguiendo el checklist.

## 9. WindFront Custom (opcional)

Sigue [`windfront/README.md`](../windfront/README.md) para aplicar el parche, compilar y desplegar la aplicación local. No necesitas instalarlo para utilizar la tarjeta HA. Usa la interfaz **WindFront Custom**, no la interfaz original de Zigbee2MQTT, para comprobar sus personalizaciones.

## 10. Automatizaciones y varias luminarias

Importa individualmente los ejemplos de `examples/automations.yaml` a HA o adapta sus acciones a tus horarios, presencia y nombres reales. Son tres automatizaciones activadas por eventos de prueba; no se ejecutan periódicamente. Valida las trazas y el comportamiento físico. La publicación MQTT en ejemplos administrativos no es un método para eludir permisos de usuario; las automatizaciones se disparan mediante su trigger autorizado.

Para un nuevo Aqara con el mismo identificador Zigbee, el conversor se aplica por modelo. Cambia su friendly name, revisa las entidades autodetectadas, crea su par de entidades MQTT manuales con IDs únicos y una tarjeta propia. La validación en varios downlights físicos simultáneos aún está pendiente.

Usa grupos Zigbee para encendido/apagado y otros comandos estándar que hayas validado. Para escenas y efectos propietarios, acciona cada luminaria individualmente mediante HA. No presupongas sincronía exacta ni soporte de grupos para el protocolo personalizado. No uses el topic de grupo como `command_topic` de la entidad text.

## 11. Validación, actualización y recuperación

Completa [`tests/VALIDACION.md`](../tests/VALIDACION.md). Haz copia de los tres componentes instalados y de la configuración. Para actualizaciones cambia únicamente el archivo del componente afectado, valida y reinicia el servicio correspondiente. En la tarjeta actualiza el parámetro `?v=` y recarga el navegador; nunca registres dos recursos JS con versiones distintas a la vez. No cambies el firmware y el conversor a la vez.

Si el conversor falla al arrancar: conserva registros y restaura el `.mjs` estable (o retira el externo para volver a la definición nativa), reinicia Zigbee2MQTT. Si el estado no refleja cambios, comprueba el broker, disponibilidad y reporting; no añadas polling continuo como primera solución. Si la tarjeta falla, vuelve al JS anterior y su recurso; el control nativo HA seguirá disponible. Si el canal avanzado falla, verifica `text` y `sensor` y el registro de Z2M; no reintentes ciegamente operaciones de escena. Para rollback a una versión anterior a rc.1, restaura también la tarjeta compatible y considera retirar las entidades manuales tras validar el resto de configuración.

Consulta [`SECURITY.md`](../SECURITY.md) y [`docs/PUBLICACION.md`](PUBLICACION.md) antes de compartir esta instalación o publicar el código.

## Referencias oficiales

- [External converters](https://www.zigbee2mqtt.io/advanced/more/external_converters.html) y [configuración Z2M](https://www.zigbee2mqtt.io/guide/configuration/all-settings.html).
- [Binding Zigbee](https://www.zigbee2mqtt.io/guide/usage/binding.html) y [Shelly 1PM Gen4](https://www.zigbee2mqtt.io/devices/S4SW-001P16EU.html), [Shelly 1 Gen4](https://www.zigbee2mqtt.io/devices/S4SW-001X16EU.html).
- [MQTT HA](https://www.home-assistant.io/integrations/mqtt/), [MQTT Text](https://www.home-assistant.io/integrations/text.mqtt/), [cambio de permisos HA 2026.10](https://www.home-assistant.io/blog/2026/10/07/release-202610/).
- [Tarjetas personalizadas](https://developers.home-assistant.io/docs/frontend/custom-ui/custom-card/).
