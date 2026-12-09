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

## 🔗 Regla Obligatoria de Cola Única y Ramas Aisladas en Aprgit (`pw-<slug>` -> `v2`/`r2`/`vr2`)
Para proyectos gestionados por Aprgit (`aprgit-deploy.yml`), cada cambio nuevo debe partir limpio desde `origin/main` en una rama aislada `pw-<slug>` (ej. `pw-horario-caja`; nunca `pw/<slug>` porque Git bloquea subrutas bajo `refs/heads/pw`, prohibido apilar commits encima de otros cambios `pending` en `pw` y prohibido hacer `git push origin main` directo desde local mientras Aprgit esté en curso):
- **Revisión humana en preview (`pw`):** Desplegar preview (`npm run deploy:pw`), subir la rama aislada (`git push -u origin HEAD:pw-<slug>`) y registrar:
  ```powershell
  node C:\Users\User\.gemini\scripts\aprgit-cli.cjs add-change --project "<Proyecto>" --title "<Resumen claro>" --sha "<SHA>" --branch pw-<slug>
  ```
- **Envío directo a `v2`, `r2` o `vr2` pedido por el usuario:** Pasarlo por su rama aislada `pw-<slug>` con auto-aprobación trazada al agente para que entre en la cola única de GitHub Actions (`aprgit-deploy`), fusionando únicamente esa rama/commit sin arrastrar `pending` de otros chats:
  ```powershell
  node C:\Users\User\.gemini\scripts\aprgit-cli.cjs add-change --project "<Proyecto>" --title "<Resumen claro>" --sha "<SHA>" --branch pw-<slug> --target <v2|r2|vr2> --auto-approve --agent "Antigravity"
  ```
- **Aislamiento en `aprgit-deploy.yml`:** El workflow debe fusionar únicamente `c.branch` (si es `pw-<slug>`) o hacer `git cherry-pick` de `c.commitSha` de los ítems `approved`, y limpiar las ramas `pw-*` ya publicadas tras empujar `main`.
- **Preview visual compartido vs. código aislado:** Aunque cada rama `pw-<slug>` aísla el código en GitHub/Aprgit para el merge selectivo, si el proyecto usa un único dominio de preview (ej. `https://pw.byfiocr.com`), desplegar preview desde dos chats simultáneos sobrescribe solo la vista previa compartida sin mezclar commits en producción.

## 🤖 GitHub App (`byfio-aprgit-bot`) y Blindaje Anti-Rate-Limit (`403`)
- **App ya existente en `andersjival/byfio`:** `byfio-aprgit-bot` ya está creada e instalada con permisos `Contents` y `Actions` (`Read & write`), usando `APRGIT_BOT_APP_ID` y `APRGIT_BOT_PRIVATE_KEY` en GitHub Actions Secrets (`BYFIO/.github/workflows/aprgit-deploy.yml`). **Prohibido** pedir al usuario crear otra App nueva en GitHub.
- **Origen del `403 API rate limit exceeded`:** `_aprgitDeploy.ts` y `_aprgitReconcile.ts` consumen `env.GITHUB_TOKEN` (PAT personal, 5,000 req/h). Si `useAprgit.ts` sondea cada `1.5 s` y `GET /api/aprgit/changes` llama a `reconcileApprovedChangesWithGithub` en cada poll, una sola pestaña supera 14,000 req/h y bloquea los clics de aprobación.
- **Regla de arquitectura para endpoints `/api/aprgit/*`:** No disparar consultas a GitHub API desde `GET /api/aprgit/changes` por defecto; usar caché corta en D1 + `ETag`/`If-None-Match` (`304` no consume cuota) en `_aprgitDeploy.ts`, intervalos ≥ `12s-15s` en `useAprgit.ts` con backoff ante `403`/`429`, y token de GitHub App cuando aplique.
