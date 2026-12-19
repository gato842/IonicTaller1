# Ionic - préstamos y anulación de devoluciones

## Configuración del backend

En desarrollo, edita `src/environments/environment.ts`. El valor inicial es
`http://localhost:5430` para navegador o emulador. Si pruebas desde un teléfono,
reemplaza `localhost` por la IPv4 real del equipo que ejecuta el backend, por
ejemplo `http://10.97.170.72:5430`. Esta es la única dirección base que usa la
aplicación en desarrollo. Para producción, configura
`apiBaseUrl` en `src/environments/environment.prod.ts` con la URL HTTPS del
backend.

Para probar desde un teléfono, la computadora y el teléfono deben estar conectados al hotspot del celular y el
backend debe escuchar en `0.0.0.0:5430`. Puede ser necesario permitir TCP `5430`
en Windows Firewall solo en perfil de red activo y limitado a la subred del hotspot. No expongas PostgreSQL (`5433`) ni
conectes la app directamente a la base de datos.

Cuando se ejecuta `ionic serve --external` en un navegador de otro dispositivo,
permite en el backend el origen exacto del equipo que sirve el frontend. En
PowerShell, configura `CORS_ALLOWED_ORIGIN_PATTERNS` como lista separada por
comas, sustituyendo la IP por la del equipo que sirve Ionic:

```powershell
$env:CORS_ALLOWED_ORIGIN_PATTERNS = "http://localhost:[*],http://127.0.0.1:[*],https://localhost,https://localhost:[*],capacitor://localhost,http://10.97.170.72:[*]"
```

Capacitor suele usar `https://localhost` en Android y `capacitor://localhost`
en iOS. Si Android bloquea HTTP sin cifrar, habilita tráfico HTTP únicamente
para desarrollo en la configuración nativa de la app; no debilites producción.
Producción debe usar HTTPS.

## Anulación de devoluciones

La ruta protegida `/anular-devoluciones` consulta `GET /mdevol/get?estado=...` y anula una devolución activa con `PATCH /mdevol/{codd}/anular`. La pantalla permite filtrar activas, anuladas o todas, revisar préstamo y ejemplares asociados, y confirmar la anulación.
## Sesión

El proyecto no tenía almacenamiento de sesión previo. Se guarda únicamente el
JWT y el nombre de usuario en `localStorage`, que persiste al cerrar y volver a
abrir la app en navegador y en el WebView de Capacitor. La contraseña nunca se
guarda. La sesión se descarta al vencer el `exp` del JWT o cuando el backend
responde `401`.

## Desarrollo

Desde esta carpeta:

```powershell
npm run test:unit
npm run build
```
