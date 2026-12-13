# Seguridad y limitaciones conocidas

## Modelo de confianza

El conversor externo ejecuta JavaScript con los permisos de Zigbee2MQTT; la tarjeta se ejecuta en el navegador de un usuario autenticado de HA. No instales archivos de procedencia desconocida. El broker, el coordinador, las aplicaciones HA y los clientes MQTT autorizados forman parte del entorno de confianza. Mantén acceso local, autenticación, permisos MQTT limitados y copias protegidas. No expongas broker, Samba o la API de Z2M a Internet. Un cliente con permiso de publicar directamente al dispositivo no queda limitado por la interfaz de la tarjeta.

## Permisos y confirmaciones

HA 2026.10 restringió `mqtt.publish` a administradores; la tarjeta usa una entidad Text con topic fijo y operaciones enumeradas, no servicios o topics arbitrarios. Los usuarios que puedan escribir esa entidad pueden crear, sobrescribir, renombrar o eliminar escenas: no hay permisos granulares por operación. La confirmación de eliminación en UI no es una política del servidor. El ACK no es autenticación criptográfica; depende de la seguridad del broker. QoS 0 y retain false se usan para comandos; no se promete entrega garantizada. Las solicitudes se validan en el conversor; las no válidas antes de recibir ID correcto, cola llena o sin ACK pueden vencer en el timeout. No repitas sin comprobar estado.

## Concurrencia y limitaciones

- Cola de escrituras personalizadas por endpoint, límite 32. No serializa toda la red Zigbee, comandos convencionales ni acciones de pulsadores. Los borradores tienen comparación de base; no hay una transacción distribuida. Dos sobrescrituras deliberadas de la misma escena se resuelven por orden de ejecución.
- Historial de seis ACK por endpoint en memoria; no persiste a través de reinicios. No es un mecanismo de exactly-once. Si el ACK se pierde, la operación podría haberse completado.
- `mqtt.example.yaml` no es discovery automático: dos entidades manuales por luminaria, IDs únicos y topics fijos. No usar topics de grupo.
- Firmware 12 y un Aqara físico son la referencia; múltiples unidades, otras versiones y LS-L08E no están físicamente validadas. El comportamiento de un efecto tras apagado o corte no está garantizado.
- No se ha realizado un pentest ni una auditoría exhaustiva de HA y Mosquitto. La compilación limpia de WindFront y la comparación del scaffold se completaron el 13-12-2026. npm audit reportó cero vulnerabilidades conocidas en esa fecha. Una instalación integral nueva sigue pendiente.

## Reportar problemas

Reporta las vulnerabilidades de forma privada mediante [GitHub Security Advisories](https://github.com/daniel-revilla/aqara-downlight-t2-studio/security/advisories/new). No publiques credenciales, claves Zigbee, backups ni datos personales. Incluye versión, modelo, firmware, pasos mínimos y evidencia anonimizada.
