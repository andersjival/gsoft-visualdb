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

  return `# Reglas de Colaboración y Despliegue - ${name}

## 1. Identidad del Proyecto en Aprgit (Obligatorio)
- **Panel Aprgit:** ${originUrl}/aprgit
- **Nombre exacto en Aprgit:** \`${name}\` (\`id: ${id}\`)
${repoLine}- **Entorno de Pruebas (\`${branch}\`):** ${previewUrl}
- **Entornos de Producción:**
${prodLines}
- Prohibido usar otro nombre o ejecutar \`create-project\` duplicado: usar siempre \`--project "${name}"\`.

## 2. Reglas de Git Colaborativo en \`main\`
1. **Antes de editar cualquier archivo:** ejecuta \`git pull --rebase origin main\` para sincronizar los cambios del equipo.
2. **Prohibido forzar subida:** nunca uses \`git push --force\` ni \`git push -f\`.
3. **Conflictos:** si hay conflicto de rebase, detén el proceso y solicita confirmación antes de resolver o desplegar.

## 3. Flujo Obligatorio en 3 Pasos (\`${branch}\` -> \`Aprgit\` -> \`Producción\`)
Todo cambio nuevo DEBE seguir estrictamente este orden (prohibido saltar directo a producción sin aprobación):

1. **Subir primero a Preview (${previewUrl}):**
   - Ejecuta las pruebas unitarias (\`npm test\`) y compilación (\`npm run build\`).
   - Despliega al entorno de pruebas (\`npm run deploy:${branch}\` si está configurado en \`package.json\`).
   - Verifica HTTP 200 y comprueba realmente en ${previewUrl} que el cambio funciona y no rompe nada.
2. **Registrar inmediatamente en Aprgit (${name}):**
   - Cada cambio nuevo solicitado se registra **siempre sin \`--parent\`** (crea su propia orden con consecutivo). \`--parent\` se usa únicamente para corregir ítems en estado \`rejected\`:
   \`\`\`powershell
   node C:\\Users\\User\\.gemini\\scripts\\aprgit-cli.cjs add-change --project "${name}" --title "<Resumen claro del cambio>" --sha "<SHA>" --branch ${branch}
   \`\`\`
3. **Producción solo tras aprobación en Aprgit (o atajo directo \`v2\`/\`r2\`/\`vr2\`):**
   - Únicamente cuando el cambio figure como **Aprobado** en ${originUrl}/aprgit, despliega a los destinos de producción y verifica HTTP 200 en cada URL.
   - Si el usuario pide explícitamente **"pasa esto a v2 / r2 / vr2"** directo sin pasar por \`${branch}\`, NO hagas \`git push origin main\` directo desde local; súbelo en rama aislada \`${branch}-<slug>\` con \`--target <v2|r2|vr2> --auto-approve --agent "Antigravity"\`.

## 4. Seguridad, Blindaje y Arquitectura
- **Blindaje In-Situ:** si un bloque contiene \`// 🛑 BLINDADO\`, no modificarlo ni eliminarlo sin confirmación expresa.
- **Modularidad:** mantener componentes pequeños y separados en tipos, lógica/hooks y UI.
- **Credenciales:** nunca copiar ni imprimir llaves (\`APRGIT_API_KEY\`, tokens o claves) dentro del repositorio ni en respuestas del chat.
`;
}
