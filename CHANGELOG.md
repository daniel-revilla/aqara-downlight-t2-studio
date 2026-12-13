# Changelog

## v1.0.0 — primera release pública (2026-12-13)
- Snapshot sin cambios del conversor y tarjeta v0.12.9-rc.1, parche WindFront custom.4 y YAML MQTT.
- Guías ES/EN, ejemplos, checklist, checksums y notas de licencias.
- Nombre definitivo: Aqara Downlight T2 Studio.
- Los hashes del conversor y tarjeta coinciden con las copias del Mac; primera subida al repositorio privado completada según el instalador.
- Registrada la revisión del scaffold de WindFront: `c5f5a4d697f3ace055e47941800c6fdcdc4a7822`.
- Compilación limpia de WindFront validada: 49/49 tests, cero errores TypeScript y cero vulnerabilidades detectadas por npm audit.
- Licencias GPL, Apache y MIT verificadas en las revisiones fijadas.
- Rootfs del scaffold comparado sin diferencias.
- Checksums y pruebas estáticas satisfactorios.
- Pendiente de ampliar la validación física a múltiples luminarias e instalaciones nuevas.

## v0.12.9-rc.1 — validada en instalación de referencia
- Validación de identificadores de efectos, cola por luminaria, comandos avanzados restringidos vía MQTT Text, ACK por ID y conflictos de borrador.
- Pruebas reportadas satisfactorias de usuarios normales, concurrencia, confirmaciones, automatizaciones y regresión.

## v0.12.8 / v0.12.7
- Revisión técnica de seguridad y dependencias; `npm audit` reportó 0 vulnerabilidades conocidas el 13-12-2026.
- Automatizaciones y resiliencia ante interrupciones de servicios validadas por el instalador.

## v0.12.6 / v0.12.5
- Integración de HA, números de transición, tarjeta completa y popup, rueda cromática, saturación, escenas y editor de efectos; beta.1 validada.

## v0.11 / v0.10.5
- Transiciones internas ON/OFF, lecturas de confirmación y sincronización; WindFront custom.4 con ajustes de escenas y botones.

## v0.1–v0.10
- Investigación del cluster Aqara, efectos nativos, velocidad, gradientes, restauración de iluminación, binding directo y gestor de escenas persistentes.
