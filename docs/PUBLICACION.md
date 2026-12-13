# Procedimiento de publicación y mantenimiento

La siguiente guía conserva el procedimiento histórico de preparación de v1.0.0. No es necesario reinicializar el repositorio ni repetir los pasos ya completados.

Las evidencias de validación están recogidas en [VALIDACION.md](../tests/VALIDACION.md) y las licencias en [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md).

Para futuras versiones, crear un nuevo tag y conservar los tags publicados.

## 1. Confirmar el snapshot en el Mac

El paquete ya incluye los archivos rc.1 recuperados de la conversación, el YAML y el parche custom.4. No contiene tu copia local completa de WindFront, dist, credenciales, backups, logs ni capturas personales. No copies íntegro `~/Documents/ha_windfront` al repositorio público.

Descomprime el ZIP en `~/Documents` (debe quedar `~/Documents/aqara-downlight-t2-studio`). Compara los archivos exactos que tienes allí y los que están instalados:

```bash
cd ~/Documents/aqara-downlight-t2-studio
shasum -a 256 external-converter/aqara_downlight_t2.mjs \
  home-assistant/aqara-t2-card.js
shasum -a 256 ~/Documents/ha_windfront/aqara_downlight_t2.mjs \
  ~/Documents/ha_windfront/aqara-t2-card.js
```

El primer hash del par debe coincidir con el primero del segundo par, y así sucesivamente. Si difieren, usa `diff -u` y revisa qué versión está instalada; no sustituyas automáticamente un archivo que funciona. El snapshot esperado es:

- Converter: `59911bf65dfbe2ed6f38bc80ea70d00881a6642c384a180d037efe607c5261d4`.
- Card: `de397deac62aedda42c37c701ef6e674f67de2831d2e839c49b2b6a39f883a47`.

Genera nuevamente el parche desde el clon local y compáralo:

```bash
git -C ~/Documents/ha_windfront/zigbee2mqtt-windfront diff --binary HEAD \
  > ~/Downloads/windfront-current.patch
cmp ~/Downloads/windfront-current.patch windfront/windfront-custom.4.patch
```

Sin salida en `cmp` significa igualdad. En el caso de que se hayan aplicado cambios adicionales, revisar antes de integrar.

Registra la revisión de la app que realmente usaste, y comprueba los avisos exactos en ambos clones:

```bash
git -C ~/Documents/ha_windfront/ha-zigbee2mqtt-windfront rev-parse HEAD
git -C ~/Documents/ha_windfront/ha-zigbee2mqtt-windfront status --short
git -C ~/Documents/ha_windfront/zigbee2mqtt-windfront show HEAD:LICENSE
git -C ~/Documents/ha_windfront/ha-zigbee2mqtt-windfront show HEAD:LICENSE
```

Conserva esos textos y avisos en el repositorio con su atribución. Verifica los archivos locales `windfront-custom/config.yaml`, Dockerfile y `rootfs/` frente al scaffold fijado, eliminando datos de instalación privada. Si se comparten cambios de empaquetado, hacerlo como un parche adicional claramente identificado. No subir la configuración real de HA.

## 2. Repositorio privado primero

Nombre definitivo: `aqara-downlight-t2-studio`. Descripción: `Local Aqara Downlight T2 advanced effects, scenes, transitions and Home Assistant UI for Zigbee2MQTT.`

Desde el directorio descomprimido, solo para un repositorio nuevo. Este proyecto remoto anuncia SHA-256; si se utiliza otro remoto, comprobar su formato antes de inicializar. Si Git ya está configurado, no reinicializarlo:

```bash
bash tests/check-static.sh
git init --object-format=sha256 -b main
git add README.md CHANGELOG.md SECURITY.md THIRD_PARTY_NOTICES.md .gitignore \
  LICENSE LICENSES SHA256SUMS docs examples tests external-converter home-assistant windfront
git diff --cached --stat
git diff --cached --check
git status --short
```

Revisa la lista y el contenido antes de crear el commit. El repositorio debe contener ejemplos, no secretos. Las líneas heredadas del parche pueden tener espacios; si `git diff --cached --check` señala espacios en el archivo `.patch`, no los elimines a ciegas: son parte de la sintaxis/contexto del parche y cambiarían el hash. Inspecciona la advertencia y valida el parche con `git apply --check` en el clon base.

```bash
git commit -m "Prepare Aqara T2 Studio v1.0 release candidate"
```

En https://github.com/new, inicia sesión y crea el repositorio **Private**, sin inicializar README, .gitignore ni licencia (ya hay archivos locales y los textos de licencia están incluidos). GitHub mostrará la URL; sustituye `TU_USUARIO` en los comandos. Autentícate mediante SSH, GitHub CLI (`gh auth login`) o el gestor de credenciales; nunca escribas un token en la URL o documentación.

```bash
git remote add origin https://github.com/TU_USUARIO/aqara-downlight-t2-studio.git
git remote -v
git push -u origin main
```

No uses `--force`. Si ya existe `origin`, comprueba a qué repositorio apunta antes de cambiarlo. Revisa en GitHub que se ha subido el proyecto privado correcto. Alternativa: GitHub Desktop → Add Local Repository → Publish Repository, mantener la casilla de repositorio privado.

## 3. Puertas de publicación

- [ ] Comparar snapshot con Mac y archivos instalados.
- [ ] Verificar revisión exacta y contenido de scaffold local y reproducibilidad desde clon limpio (guía WindFront); auditar dependencias de nuevo.
- [ ] Revisar licencias GPL/MIT/Apache, avisos, propiedad y licencia elegida para las contribuciones; incluir textos aplicables. No declarar licencia final antes de ello.
- [ ] Revisar que no haya información de vivienda, credenciales, claves de red, backups, logs o datos personales; revisar historial completo, no solo el último commit.
- [ ] Revisar referencias oficiales, YAML de ejemplos, limitaciones y reportar versiones realmente probadas. No atribuir validación física a múltiples luminarias todavía; se puede publicar con esa limitación explícita.
- [ ] Añadir canal de reporte privado de vulnerabilidades e información de soporte.
- [ ] Verificar que la documentación sea navegable y los archivos descargables.

## 4. Release cuando las puertas estén resueltas

Actualiza el README y changelog a release v1.0; mantén las versiones de los componentes que efectivamente has probado o realiza nueva validación si las cambias. Tras un commit de cierre, etiqueta ese commit:

```bash
git tag -a v1.0.0 -m "Aqara Downlight T2 Studio v1.0.0"
git push origin main
git push origin v1.0.0
```

En GitHub Settings → General → Danger Zone, cambia visibilidad a Public solo después de comprobar el contenido y confirmar la licencia. En Releases crea una release a partir de `v1.0.0`; publica las notas, compatibilidad y limitaciones. Si adjuntas ZIP o código compilado, incluye avisos y fuentes correspondientes según licencias. No publiques los archivos locales de ejecución o las imágenes de Docker sin revisión adicional. Los usuarios podrán clonar o descargar el repositorio público.

Referencia oficial GitHub: https://docs.github.com/en/migrations/importing-source-code/using-the-command-line-to-import-source-code/adding-locally-hosted-code-to-github
