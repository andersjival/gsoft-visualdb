import { AprgitProjectSummary } from "../types/aprgit";

export function buildCollaboratorGeminiMd(project: AprgitProjectSummary | null, originUrl: string): string {
  const name = project?.name || "<NOMBRE_EXACTO_DEL_PROYECTO>";
  const id = project?.id || "<PROJECT_ID>";
  const branch = project?.config.previewBranch || "pw";
  const previewUrl = project?.config.previewUrl || "https://pw.tu-proyecto.com";
  const prodLines =
    project?.config.prodTargets?.length
      ? project.config.prodTargets.map((t) => `  - \`${t.label}\`: ${t.url}`).join("\n")
      : "  - `v2`: https://tu-proyecto.com";
  const repoLine = project?.config.githubRepo ? `- **Repositorio GitHub:** \`${project.config.githubRepo}\`\n` : "";

  return `# ⚡ Instrucciones Automáticas del Proyecto ${name} (Plug-and-Play)

> **Cero configuración extra:** Este \`GEMINI.md\` es autocontenido. No exige rutas fijas a \`C:\\Users\\User\\...\` ni \`aprgit.env\` local: si la PC no tiene CLI de Aprgit, GitHub Actions registra el cambio automáticamente al hacer \`git push\` a \`${branch}-<slug>\`.

## 1. Identidad del Proyecto en Aprgit (Obligatorio)
- **Panel Aprgit:** ${originUrl}/aprgit
- **Nombre exacto en Aprgit:** \`${name}\` (\`id: ${id}\`)
${repoLine}- **Entorno de Pruebas (\`${branch}\`):** ${previewUrl}
- **Entornos de Producción:**
${prodLines}
- Prohibido usar otro nombre o ejecutar \`create-project\` duplicado: usar siempre \`--project "${name}"\`.

## 2. Paso a Paso Obligatorio para tu Agente IA (\`${branch}-<slug>\` -> Aprgit -> Producción)

1. **Sincronizar \`main\` y crear rama aislada (nunca trabajar sobre \`main\` ni \`${branch}\`):**
   - Verificar \`git config user.name\` y \`git config user.email\` para conservar la autoría real del desarrollador.
   - Ejecutar antes de editar:
     \`\`\`powershell
     git fetch origin main && git checkout -B ${branch}-<slug> origin/main
     \`\`\`
   - Usar un \`<slug>\` corto y único por tarea (ej. \`${branch}-fix-carrito\`; nunca \`${branch}/<slug>\` ni \`git push --force\`). Si hay conflictos, detenerse y pedir confirmación.

2. **Editar, validar localmente y respetar reglas (Filtro 1):**
   - Si existen skills locales en \`$env:USERPROFILE\\.gemini\\config\\skills\\\` (\`arqmodular\`, \`verificacion-deploy\`), leerlas; si no existen, aplicar directamente:
     - **Blindaje In-Situ:** prohibido modificar bloques con \`// 🛑 BLINDADO\` sin autorización expresa.
     - **ARQMODULAR:** páginas/orquestadores ≤ 100 líneas, modales ≤ 120, UI/JSX/CSS ≤ 150, hooks/services/functions ≤ 180; separación en tipos, lógica y UI; cero secrets en frontend.
     - **Cero servidores locales (\`npm run dev\`)** salvo pedido expreso del usuario.
   - Ejecutar \`npm test\` (si existe) y \`npm run build\` (0 errores). Si existe \`functions/\`, validar con \`npx esbuild functions/**/*.ts --bundle --platform=neutral --format=esm --outfile=node_modules/.cache/test-fn.js\`.

3. **Commit, Preview (\`${branch}\`) y Subida de Rama (Filtros 2 y 3):**
   - Hacer commit en la rama aislada:
     \`\`\`powershell
     git add <archivos>
     git commit -m "<tipo>: <resumen claro>"
     \`\`\`
     *(Solo si el usuario pide explícitamente pase directo a \`v2\`, \`r2\` o \`vr2\` y esta PC NO tiene \`aprgit.env\`, añadir \`[direct:vr2]\`, \`[direct:v2]\` o \`[direct:r2]\` al final del commit).*
   - Desplegar a preview (\`npm run deploy:${branch}\` si existe en \`package.json\`, usando \`CLOUDFLARE_API_TOKEN\` + \`CLOUDFLARE_ACCOUNT_ID\` en variables de entorno o archivo de claves local) y verificar **HTTP 200** + coincidencia de \`assets/index-*.js\` en ${previewUrl}.
   - Subir la rama aislada a GitHub (**prohibido** \`git push origin main\` directo desde local):
     \`\`\`powershell
     git push -u origin HEAD:${branch}-<slug>
     \`\`\`

4. **Registro en Aprgit (\`${name}\`):**
   - **Modo Cero-Config (colaborador sin \`aprgit.env\` ni CLI local):** NO exigir \`aprgit.env\` ni detenerse. Si el repo tiene auto-registro en \`.github/workflows/pw-check.yml\`, GitHub Actions crea la tarjeta automáticamente al recibir \`${branch}-<slug>\` con la autoría Git del desarrollador (sin duplicar). Si el repo aún no tiene auto-registro, registrar rama + SHA en ${originUrl}/aprgit.
   - **Modo CLI local (si existe \`$env:USERPROFILE\\.gemini\\scripts\\aprgit-cli.cjs\` + \`aprgit.env\`):**
     - Normal (\`${branch}\`): \`node "$env:USERPROFILE\\.gemini\\scripts\\aprgit-cli.cjs" add-change --project "${name}" --title "<Resumen claro>" --sha "<SHA>" --branch ${branch}-<slug>\`
     - Directo (\`v2\`/\`r2\`/\`vr2\` pedido por el usuario): añadir \`--target <v2|r2|vr2> --auto-approve --agent "Antigravity"\`
     - Corrección de rechazado: añadir \`--parent <rejectedId>\` (prohibido usar \`--parent\` en cambios nuevos).

5. **Producción y Reporte Final:**
   - La fusión a \`main\` y publicación a producción corre vía Aprgit / GitHub Actions al aprobar en ${originUrl}/aprgit (o mediante \`--auto-approve\` / \`[direct:<target>]\`).
   - Cerrar siempre reportando estado (\`✅ Deploy Cloudflare Pages\` / \`❌ Sin deploy a Cloudflare Pages\`), tabla de **3 Filtros**, commit SHA, rama \`${branch}-<slug>\` y consecutivo \`#<N>\` / run de GitHub Actions.
`;
}
