import { verifySessionToken } from "./_auth";
import { getAllCfAccounts, getBuiltInAccounts, toPublicAccount, cfFetchWithCreds } from "./_cf";
import { getCustomAccounts, saveCustomAccounts, getVisualProjects, saveVisualProjects } from "./_store";

function jsonRes(body: any, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-cache, no-store" }
  });
}

async function authorize(context: any): Promise<boolean> {
  const token = context.request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "") || null;
  return verifySessionToken(token);
}

export const onRequestGet = async (context: any) => {
  if (!(await authorize(context))) return jsonRes({ error: "No autorizado" }, 401);
  try {
    const accounts = await getAllCfAccounts(context.env);
    return jsonRes({ success: true, accounts: accounts.map(toPublicAccount) });
  } catch (err: any) {
    return jsonRes({ success: false, error: err.message }, 500);
  }
};

export const onRequestPost = async (context: any) => {
  if (!(await authorize(context))) return jsonRes({ error: "No autorizado" }, 401);
  try {
    const body = await context.request.json().catch(() => ({}));
    const name = String(body.name || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const accountId = String(body.accountId || "").trim();
    const apiToken = String(body.token || "").trim();

    if (!email || !accountId || !apiToken) {
      return jsonRes({ success: false, error: "Correo, Account ID y API Token son requeridos" }, 400);
    }

    // Validar credenciales reales contra Cloudflare D1 API antes de guardar
    const check = await cfFetchWithCreds("/d1/database?per_page=100", "GET", null, accountId, apiToken);
    if (!check.success) {
      const msg = check.errors?.[0]?.message || "Credenciales de Cloudflare inválidas o sin permiso D1";
      return jsonRes({ success: false, error: msg }, 400);
    }

    const builtIn = getBuiltInAccounts(context.env);
    const existing = await getCustomAccounts(context.env);
    if (builtIn.some((b) => b.accountId === accountId) || existing.some((a) => a.accountId === accountId)) {
      return jsonRes({ success: false, error: "Esta cuenta (Account ID) ya está registrada" }, 400);
    }

    const slug = email.split("@")[0].replace(/[^a-z0-9]/gi, "").toLowerCase() || "cf";
    const key = `acc_${slug}_${Date.now().toString(36)}`;
    const newAccount = {
      key,
      name: name || email,
      email,
      accountId,
      token: apiToken,
      createdAt: new Date().toISOString()
    };

    await saveCustomAccounts([...existing, newAccount], context.env);
    const all = await getAllCfAccounts(context.env);

    return jsonRes({
      success: true,
      account: { key, name: newAccount.name, email, accountId, isBuiltIn: false },
      accounts: all.map(toPublicAccount),
      databasesCount: Array.isArray(check.result) ? check.result.length : 0
    });
  } catch (err: any) {
    return jsonRes({ success: false, error: err.message }, 500);
  }
};

export const onRequestDelete = async (context: any) => {
  if (!(await authorize(context))) return jsonRes({ error: "No autorizado" }, 401);
  try {
    const url = new URL(context.request.url);
    const key = url.searchParams.get("key") || "";
    const builtInKeys = new Set(getBuiltInAccounts(context.env).map((b) => b.key));
    if (!key || builtInKeys.has(key)) {
      return jsonRes({ success: false, error: "No se puede eliminar una cuenta integrada" }, 400);
    }

    const existing = await getCustomAccounts(context.env);
    const filtered = existing.filter((a) => a.key !== key);
    await saveCustomAccounts(filtered, context.env);

    // Limpiar referencias a la cuenta eliminada dentro de los proyectos
    const projects = await getVisualProjects(context.env);
    const cleanedProjects = projects.map((p) => ({
      ...p,
      databases: p.databases.filter((d) => d.accountKey !== key)
    }));
    await saveVisualProjects(cleanedProjects, context.env);

    const all = await getAllCfAccounts(context.env);
    return jsonRes({ success: true, accounts: all.map(toPublicAccount), projects: cleanedProjects });
  } catch (err: any) {
    return jsonRes({ success: false, error: err.message }, 500);
  }
};
