import { createSessionToken } from "../_auth";

export const onRequestPost = async (context: any) => {
  try {
    const body = await context.request.json().catch(() => ({}));
    const { accessCode, email, name } = body;
    const cfEmail = context.request.headers.get("Cf-Access-Authenticated-User-Email") || "";
    const resolvedEmail = String(email || cfEmail || "").trim().toLowerCase();
    const resolvedName = String(name || "").trim();

    const token = await createSessionToken(accessCode, resolvedEmail, resolvedName);
    if (!token) {
      return new Response(
        JSON.stringify({ success: false, error: "Código de acceso incorrecto" }),
        { status: 401, headers: { "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({
        success: true,
        token,
        user: resolvedName || resolvedEmail || "Anders Jival - GeoSoft",
        email: resolvedEmail || undefined,
        expiresIn: "7d"
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  } catch (err: any) {
    return new Response(
      JSON.stringify({ success: false, error: err.message }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};
