import { verifySessionToken } from "./_auth";
import { getAllCfAccounts, toPublicAccount, cfFetchWithCreds } from "./_cf";

export const onRequestGet = async (context: any) => {
  const token = context.request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "") || null;
  if (!(await verifySessionToken(token))) {
    return new Response(JSON.stringify({ error: "No autorizado" }), {
      status: 401,
      headers: { "Content-Type": "application/json" }
    });
  }

  try {
    const accounts = await getAllCfAccounts(context.env);
    const accountErrors: { accountKey: string; email: string; error: string }[] = [];

    const results = await Promise.all(
      accounts.map(async (acc) => {
        try {
          const data = await cfFetchWithCreds("/d1/database?per_page=100", "GET", null, acc.accountId, acc.token);
          if (!data.success) {
            const msg = data.errors?.[0]?.message || "Error consultando D1";
            accountErrors.push({ accountKey: acc.key, email: acc.email, error: msg });
            return [];
          }
          return (data.result || []).map((db: any) => ({
            uuid: db.uuid,
            name: db.name,
            num_tables: db.num_tables || 0,
            file_size: db.file_size || 0,
            created_at: db.created_at,
            accountKey: acc.key,
            accountName: acc.name,
            accountEmail: acc.email
          }));
        } catch (err: any) {
          accountErrors.push({ accountKey: acc.key, email: acc.email, error: err.message });
          return [];
        }
      })
    );

    const databases = results.flat();

    return new Response(
      JSON.stringify({
        success: true,
        databases,
        accounts: accounts.map(toPublicAccount),
        accountErrors
      }),
      {
        headers: { "Content-Type": "application/json", "Cache-Control": "no-cache, no-store" }
      }
    );
  } catch (err: any) {
    return new Response(JSON.stringify({ success: false, error: err.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
};
