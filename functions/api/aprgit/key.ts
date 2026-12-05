import {
  aprgitCorsHeaders,
  aprgitJson,
  authorizeAprgitSessionOnly,
  getOrCreateAprgitApiKey,
  rotateAprgitApiKey
} from "../_aprgitStore";

export const onRequestOptions = async () => new Response(null, { status: 204, headers: aprgitCorsHeaders() });

export const onRequestGet = async (context: any) => {
  if (!(await authorizeAprgitSessionOnly(context))) return aprgitJson({ success: false, error: "No autorizado" }, 401);
  try {
    const record = await getOrCreateAprgitApiKey(context.env);
    return aprgitJson({ success: true, ...record });
  } catch (err: any) {
    return aprgitJson({ success: false, error: err.message }, 500);
  }
};

export const onRequestPost = async (context: any) => {
  if (!(await authorizeAprgitSessionOnly(context))) return aprgitJson({ success: false, error: "No autorizado" }, 401);
  try {
    const record = await rotateAprgitApiKey(context.env);
    return aprgitJson({ success: true, ...record });
  } catch (err: any) {
    return aprgitJson({ success: false, error: err.message }, 500);
  }
};
