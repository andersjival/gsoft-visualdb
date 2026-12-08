import {
  aprgitCorsHeaders,
  aprgitJson,
  authorizeAprgit,
  resolveAprgitActorEmail,
  resolveAprgitActorName
} from "../_aprgitStore";
import {
  deletePushSubscription,
  getOrCreateVapidKeys,
  hasPushSubscription,
  listRecentNotifications,
  sendTestAprgitPush,
  upsertPushSubscription
} from "../_aprgitNotify";

export const onRequestOptions = async () => new Response(null, { status: 204, headers: aprgitCorsHeaders() });

export const onRequestGet = async (context: any) => {
  if (!(await authorizeAprgit(context))) return aprgitJson({ success: false, error: "No autorizado" }, 401);
  try {
    const url = new URL(context.request.url);
    const endpoint = String(url.searchParams.get("endpoint") || "").trim();
    const [vapid, notifications, subscribed] = await Promise.all([
      getOrCreateVapidKeys(context.env),
      listRecentNotifications(context.env),
      endpoint ? hasPushSubscription(endpoint, context.env) : Promise.resolve(false)
    ]);
    return aprgitJson({
      success: true,
      vapidPublicKey: vapid.publicKeyB64Url,
      subscribed,
      notifications
    });
  } catch (err: any) {
    return aprgitJson({ success: false, error: err.message }, 500);
  }
};

export const onRequestPost = async (context: any) => {
  if (!(await authorizeAprgit(context))) return aprgitJson({ success: false, error: "No autorizado" }, 401);
  try {
    const body = await context.request.json().catch(() => ({}));
    const action = String(body.action || "subscribe").trim();

    if (action === "unsubscribe") {
      const endpoint = String(body.endpoint || "").trim();
      if (!endpoint) return aprgitJson({ success: false, error: "endpoint requerido" }, 400);
      await deletePushSubscription(endpoint, context.env);
      return aprgitJson({ success: true, subscribed: false });
    }

    if (action === "test") {
      const result = await sendTestAprgitPush(context.env);
      return aprgitJson({ success: true, ...result });
    }

    const sub = body.subscription || body;
    const endpoint = String(sub?.endpoint || "").trim();
    const p256dh = String(sub?.keys?.p256dh || sub?.p256dh || "").trim();
    const auth = String(sub?.keys?.auth || sub?.auth || "").trim();
    if (!endpoint || !p256dh || !auth) {
      return aprgitJson({ success: false, error: "Suscripción Web Push incompleta" }, 400);
    }

    const actorEmail = await resolveAprgitActorEmail(context, body);
    const actorName = await resolveAprgitActorName(context, body, actorEmail);
    const userAgent = String(context.request.headers.get("User-Agent") || "").slice(0, 180) || undefined;

    await upsertPushSubscription(
      { endpoint, p256dh, auth, userEmail: actorEmail, userName: actorName, userAgent },
      context.env
    );
    return aprgitJson({ success: true, subscribed: true });
  } catch (err: any) {
    return aprgitJson({ success: false, error: err.message }, 500);
  }
};
