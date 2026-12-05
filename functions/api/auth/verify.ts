import { verifySessionTokenPayload } from "../_auth";

export const onRequestGet = async (context: any) => {
  const authHeader = context.request.headers.get("Authorization");
  const token = authHeader?.replace(/^Bearer\s+/i, "");

  const verified = await verifySessionTokenPayload(token);
  if (!verified.valid) {
    return new Response(
      JSON.stringify({ valid: false, error: "Token inválido o expirado" }),
      { status: 401, headers: { "Content-Type": "application/json" } }
    );
  }

  const cfEmail = context.request.headers.get("Cf-Access-Authenticated-User-Email") || "";
  const email = verified.email || (cfEmail ? cfEmail.trim().toLowerCase() : undefined);

  return new Response(
    JSON.stringify({ valid: true, user: email || verified.user || "Anders Jival - GeoSoft", email }),
    { status: 200, headers: { "Content-Type": "application/json" } }
  );
};
