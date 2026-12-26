/**
 * Vercel Node.js Function: /api/erp-authorize
 * Enforces backend RBAC against PostgreSQL RPC `public.verify_staff_permission`
 * and returns 403 Forbidden if an inactive user or unauthorized role attempts an action.
 */

const DEFAULT_SUPABASE_URL = 'https://fbmbvnvnfypkkrpslnag.supabase.co';
const DEFAULT_SUPABASE_KEY = 'sb_publishable_ciV3Ijfe0jlyaqZRZlRebQ_igT0K8EK';

export async function POST(req: Request): Promise<Response> {
  try {
    const body: any = await req.json().catch(() => ({}));
    const tenantId = String(body?.tenantId || '').trim();
    const employeeCode = String(body?.employeeCode || '').trim().toUpperCase();
    const moduleKey = String(body?.moduleKey || '').trim();
    const actionKey = String(body?.actionKey || 'view').trim();

    if (!tenantId || !employeeCode || !moduleKey) {
      return Response.json(
        { ok: false, allowed: false, error: 'Missing tenantId, employeeCode, or moduleKey.' },
        { status: 400 }
      );
    }

    const sbUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || DEFAULT_SUPABASE_URL;
    const sbKey =
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.SUPABASE_ANON_KEY ||
      process.env.VITE_SUPABASE_ANON_KEY ||
      DEFAULT_SUPABASE_KEY;

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      apikey: sbKey,
    };
    if (sbKey.startsWith('eyJ')) {
      headers.Authorization = `Bearer ${sbKey}`;
    }

    const rpcRes = await fetch(`${sbUrl}/rest/v1/rpc/verify_staff_permission`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        p_tenant_id: tenantId,
        p_emp_code: employeeCode,
        p_module: moduleKey,
        p_action: actionKey,
      }),
      signal: AbortSignal.timeout(5000),
    });

    if (!rpcRes.ok) {
      return Response.json(
        { ok: false, allowed: false, error: `Authorization RPC HTTP ${rpcRes.status}` },
        { status: 502 }
      );
    }

    const allowed = Boolean(await rpcRes.json());
    if (!allowed) {
      return Response.json(
        {
          ok: false,
          allowed: false,
          error: `403 Forbidden: Employee "${employeeCode}" lacks "${actionKey}" access on module "${moduleKey}".`,
        },
        { status: 403 }
      );
    }

    return Response.json({
      ok: true,
      allowed: true,
      tenantId,
      employeeCode,
      moduleKey,
      actionKey,
    });
  } catch (err: any) {
    return Response.json(
      { ok: false, allowed: false, error: err?.message || 'RBAC authorization failed.' },
      { status: 500 }
    );
  }
}
