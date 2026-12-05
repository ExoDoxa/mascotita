# Mascotita

Una mascota pixel (gatito o perrito) que vive en el escritorio de Windows. Es un regalo.

## Para ella

- **Portable:** `Mascotita-Portable-1.0.0.exe`. Se abre con doble clic, sin instalar nada. Guarda sus ajustes en la carpeta `Mascotita-datos`, al lado del `.exe`.
- **Instalador:** `Mascotita-Instalador-1.0.0.exe`. Crea accesos directos en el escritorio y en el menú Inicio.
- Windows puede avisar "Windows protegió su PC" porque la app no está firmada. Haz clic en **Más información** y luego en **Ejecutar de todas formas**.

Cómo se usa:
- **Clic** en la mascota y **escribe**: teclea contigo.
- **Mantén el clic** para acariciarla.
- **Arrástrala** a donde quieras.
- **Clic derecho**, o el ícono de la bandeja, para cambiar entre gatito y perrito, colores, nombre y tamaño.
- **Ctrl+Z** rebobina el último cambio. También está como "Rebobinar" en el menú.
- **Enter** le manda un beso.

## Privacidad

- No se conecta a internet: toda conexión de red queda bloqueada dentro de la app.
- No lee el teclado ni el mouse fuera de su ventana. No usa atajos globales. Los atajos, Ctrl+Z incluido, solo funcionan cuando su ventana está activa.
- Lo que escribes no se guarda en ningún lado.

## Personal (opcional, no va al repo)

Copia `personal.example.json` como `personal.json`, ya sea en la raíz del proyecto antes de armar los `.exe` o en la carpeta de datos, y llena:
- `palabrasSecretas`: si ella las escribe, salen corazones.
- `aniversario` (`MM-DD`) y `mensajeAniversario`.

`personal.json` está en `.gitignore`.

## Desarrollo

El código vive aquí (E:). Electron y electron-builder están instalados en `C:\Users\lissa\mascota-build`, porque E: es una USB FAT32 muy lenta para `node_modules`.

```powershell
# pruebas
node --test "test/*.test.js"
# íconos (y vistas previas del arte con --preview)
node build/make-icons.js
# correr en modo desarrollo
C:\Users\lissa\mascota-build\node_modules\electron\dist\electron.exe E:\mascota-escritorio
# armar el portable y el instalador
cd C:\Users\lissa\mascota-build
npx electron-builder --win --x64 --projectDir "E:/mascota-escritorio" -c.electronVersion=45.6.1 -c.electronDist="C:/Users/lissa/mascota-build/node_modules/electron/dist" -c.directories.output="C:/Users/lissa/mascota-build/dist"
```

Variables útiles: `MASCOTA_DEBUG=1` muestra registros y `MASCOTA_SELFTEST=1` prueba cambiar a perrito y deshacerlo.
