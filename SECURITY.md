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
- No se ha realizado pentest, auditoría de HA/Mosquitto completos, ni reconstrucción limpia independiente de WindFront. `npm audit` es una fotografía de vulnerabilidades conocidas, no una certificación. La revisión del scaffold de WindFront está registrada en su guía; queda verificar su contenido local y reproducibilidad antes de publicar.

## Reportar problemas

Antes de la publicación, el propietario del repositorio debe habilitar y documentar un canal privado (por ejemplo, GitHub Private Vulnerability Reporting). No publiques contraseñas, tokens, claves Zigbee, backups de HA, logs sin anonimizar, direcciones privadas, nombres de red ni datos personales. Incluye versión, modelo, firmware, pasos mínimos, resultado y evidencia redactada.
