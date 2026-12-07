# ⚡ Instrucciones Automáticas del Proyecto GSOFT-VISUALDB

## 🌐 Despliegue en Vivo a Cloudflare Pages
- **Proyecto Cloudflare Pages:** `gsoft-visualdb`
- **URL Producción:** `https://gsoft-visualdb.pages.dev`
- **Cuenta:** Georgeandersmail (`01514e27c0cdd221efd91900be83fb16`)
- **Código de Acceso:** `Geosoft777$$$` (Tokenizado con Web Crypto HMAC-SHA256)

## 🚀 Comando Universal de Despliegue en Vivo (Estándar Obligatorio)
Tras cualquier modificación aprobada ejecutar obligatoriamente:
```powershell
npm run deploy:live
git add -A; git commit -m "feat: actualización visualdb"; git push origin main
```

> [!CAUTION] Blindaje Anti-Despliegue Cruzado
> En este directorio (`GSOFT-VISUALDB`) el ÚNICO proyecto permitido de Cloudflare Pages es `gsoft-visualdb`. Queda estrictamente prohibido ejecutar comandos con `--project-name=byfiocr` o cualquier otro proyecto ajeno desde esta carpeta. El script `npm run deploy:live` contiene validación atómica que previene cualquier ejecución en carpetas equivocadas.

## 🔗 Regla Obligatoria de Cola Única en Aprgit (`pw` -> `v2`/`r2`/`vr2`)
Para proyectos gestionados por Aprgit (`aprgit-deploy.yml`), todo cambio debe pasar primero por `pw` sin hacer `git push origin main` directo desde local mientras Aprgit esté en curso:
- **Revisión humana en `pw`:**
  ```powershell
  node C:\Users\User\.gemini\scripts\aprgit-cli.cjs add-change --project "<Proyecto>" --title "<Resumen claro>" --sha "<SHA>" --branch pw
  ```
- **Envío directo a `v2`, `r2` o `vr2` pedido por el usuario:** Pasarlo por `pw` con auto-aprobación trazada al agente para que entre en la cola única de GitHub Actions (`aprgit-deploy`) y quede marcado que lo ejecutó la IA:
  ```powershell
  node C:\Users\User\.gemini\scripts\aprgit-cli.cjs add-change --project "<Proyecto>" --title "<Resumen claro>" --sha "<SHA>" --branch pw --target <v2|r2|vr2> --auto-approve --agent "Antigravity"
  ```
