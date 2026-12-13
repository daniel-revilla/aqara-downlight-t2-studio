# Plan de validación reproducible

Referencia: un Aqara LS-L08D firmware 12, usuario reportó pruebas satisfactorias hasta v0.12.9-rc.1. Este checklist sirve para una instalación nueva; no está premarcado. Conservar evidencia anonimizada, versiones, resultado y fecha. No simular una prueba física con estado optimista MQTT.

## A. Instalación, funciones y sincronía

- [ ] Z2M arranca sin errores; modelo correcto; no hay conversores duplicados.
- [ ] HA descubre light, number de velocidad, sensor gradient, select de escenas (crear una primero) y ambos number de transición. Se configuran text y ACK manuales.
- [ ] ON/OFF, brillo, XY/RGB y temperatura funcionan; rueda, HEX y saturación sincronizan con HA sin variar explícitamente el brillo.
- [ ] Los cuatro efectos y stop_effect funcionan; velocidad y 1–8 colores; negro puro rechazado. Probar restauración de iluminación estática y apagado físico durante efectos.
- [ ] Crear escena de prueba, activar, sobrescribir, renombrar, eliminar; `none` reservado, visualmente oculto en tarjeta y WindFront Custom.
- [ ] Cambios manuales y pulsador invalidan escena activa cuando corresponde; comparar estado de ambas interfaces.
- [ ] ON=1,5 s/OFF=3 s desde HA y luego ON=2,5 s/OFF=0,5 s desde WindFront; los dos controles reflejan ambos valores y las acciones físicas. Restaurar ambos a cero. No probar `disabled` físicamente; verificar rechazo desde validación normal.
- [ ] Popup abre y cierra con X, Escape y click fuera; móvil; tarjeta compacta ON/OFF independiente. More Info nativo accesible.

## B. Permisos, concurrencia y confirmaciones

- [ ] Crear cuenta no administradora con acceso a entidades; probar todos los controles, gestión de escena, color, transiciones. No conceder admin. Confirmar que no puede usar `mqtt.publish` genérico.
- [ ] Crear escenas A y B simultáneamente desde HA y WindFront: ambas persisten. Intentar mismo nombre: una rechazada.
- [ ] Iniciar borrador de colores HA; cambiar desde WindFront; aplicar: conflicto, no falso éxito. Descartar y repetir. Igual para tiempos de transición.
- [ ] ACK por ID para crear/renombrar/eliminar/colores/transiciones; comprobar que la tarjeta espera, muestra confirmación y conserva borrador ante error.
- [ ] Si se pierde un ACK, verificar el estado real antes de reintentar; sin reintentos automáticos. Probar solo en equipo de laboratorio.

## C. Automatizaciones y resiliencia

- [ ] Crear automatizaciones de `examples/automations.yaml` individualmente, con escena Relax existente. Lanzar desde Herramientas para desarrolladores → Eventos: `aqara_t2_test_scene`, `aqara_t2_test_effect`, `aqara_t2_test_transitions`. Revisar trazas y confirmar físicamente los cambios. Restaurar tiempos a cero.
- [ ] Con copias de seguridad y sin afectar instalaciones críticas, detener WindFront; comprobar binding y control HA; recuperar. Repetir por separado durante reinicio de HA Core, interrupción de Mosquitto y parada de Zigbee2MQTT. No manipular cableado. Confirmar funcionamiento de pulsadores mientras la ruta Zigbee siga operativa.
- [ ] Tras cada recuperación, comprobar escenas, transiciones y estados; sin duplicados ni comandos antiguos inesperados. Reiniciar luminaria solo mediante medio seguro de desconexión y verificar la configuración. No presupongas reanudación del efecto.
- [ ] Probar acceso LAN sin Internet sin comprometer servicios esenciales.

## D. Pendientes antes de declarar cobertura ampliada

- [ ] Dos o más luminarias físicas: aislamiento de colas, IDs, topics, escenas y ACK; grupos Zigbee para control convencional. No enviar efectos propietarios ni escenas personalizadas a grupos.
- [ ] Rebuild WindFront desde clon limpio usando parche, `npm ci`, typecheck, tests, audit y build; comprobar despliegue. Identificar revisión del scaffold y conservar licencias.
- [ ] Comparar SHA-256 de los dos archivos instalados con el snapshot, y parche desde el Mac. Revisión final de licencias y privacidad. No marcar como completado a partir del informe de npm solamente.

## E. Comprobaciones automáticas incluidas

`bash tests/check-static.sh` valida sintaxis JS con Node, checksums, estadística del parche y muestra informe guardado de npm. No ejecuta Zigbee2MQTT, Home Assistant ni tests de navegador. Las pruebas simuladas históricas no se han recuperado como código ejecutable; por ello no se afirma que se incluyan sus suites. La suite upstream de WindFront se ejecuta durante la compilación limpia.

## F. Evidencias verificadas — 2026-12-13

- Clonado limpio de WindFront v2.15.5.
- Commit eedbc739829fa2eb2e9ce2a167081169c3d8f5f0.
- Node.js 22.24.0 y npm 12.2.3.
- Aplicacion del parche: correcta.
- npm ci: correcto.
- TypeScript: cero errores.
- Vitest: 49 de 49 tests superados.
- npm audit: cero vulnerabilidades detectadas.
- Build de produccion y onboarding: correctos.
- Cuatro scripts de instalacion bloqueados por npm, sin impedir el build.
- Advertencias de tamano de chunks de Vite, no bloqueantes.
- Comprobaciones estaticas del paquete: correctas.
- SHA-256: cinco archivos verificados.
- Revision preliminar de credenciales en el historial Git: sin coincidencias.
- Licencias upstream GPL, Apache y MIT verificadas.
- Rootfs del scaffold comparado sin diferencias de contenido.
- Dockerfile y configuracion personalizados comparados con upstream.

Estas evidencias no sustituyen las pruebas fisicas,
de concurrencia, seguridad de permisos, instalacion integral
ni validacion con multiples luminarias.
