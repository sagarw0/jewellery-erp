// Vercel Node.js Function (Fluid Compute) — Automated Vercel Domain Attachment & GoDaddy DNS Inspector
// Never import frontend browser code here; runs server-side with process.env credentials.

const DEFAULT_SUPABASE_URL = 'https://fbmbvnvnfypkkrpslnag.supabase.co';
const DEFAULT_SUPABASE_KEY = 'sb_publishable_ciV3Ijfe0jlyaqZRZlRebQ_igT0K8EK';
const DEFAULT_PROJECT_ID = 'prj_3ys1O7urZ8XHw7I0Oqu2Nc10xlAw';
const DEFAULT_TEAM_ID = 'team_ENFHGO3cVSyhdWQMwJ87V7Ga';

export interface DnsRecordHint {
  type: 'CNAME' | 'TXT' | 'A';
  name: string;
  value: string;
  ttl: string;
  purpose: string;
}

function normalizeDomain(raw: string): string {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '')
    .replace(/:\d+$/, '');
}

function isValidHostname(domain: string): boolean {
  if (!domain || domain.length > 253) return false;
  return /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/.test(domain);
}

function extractSubdomainLabel(domain: string): string {
  const parts = domain.split('.');
  if (parts.length <= 2) return '@';
  // For subdomains like akashjewelers.ogaworld.in -> akashjewelers
  return parts.slice(0, parts.length - 2).join('.');
}

async function resolveDoHDns(domain: string): Promise<{
  resolved: boolean;
  cnameTargets: string[];
  aRecords: string[];
  pointsToVercel: boolean;
}> {
  try {
    const [cnameRes, aRes] = await Promise.all([
      fetch(`https://dns.google/resolve?name=${encodeURIComponent(domain)}&type=CNAME`, {
        signal: AbortSignal.timeout(5000),
      }),
      fetch(`https://dns.google/resolve?name=${encodeURIComponent(domain)}&type=A`, {
        signal: AbortSignal.timeout(5000),
      }),
    ]);
    const cnameJson: any = cnameRes.ok ? await cnameRes.json() : {};
    const aJson: any = aRes.ok ? await aRes.json() : {};
    const cnameTargets: string[] = Array.isArray(cnameJson?.Answer)
      ? cnameJson.Answer.filter((a: any) => a.type === 5 && a.data).map((a: any) => String(a.data))
      : [];
    const aRecords: string[] = Array.isArray(aJson?.Answer)
      ? aJson.Answer.filter((a: any) => a.type === 1 && a.data).map((a: any) => String(a.data))
      : [];

    const pointsToVercel =
      cnameTargets.some((t) => t.toLowerCase().includes('vercel-dns')) ||
      aRecords.some((ip) => ip === '76.76.21.21' || ip.startsWith('64.29.') || ip.startsWith('216.198.'));

    return {
      resolved: cnameTargets.length > 0 || aRecords.length > 0,
      cnameTargets,
      aRecords,
      pointsToVercel,
    };
  } catch (err) {
    console.error('[provision-domain] DoH lookup failed:', err);
    return { resolved: false, cnameTargets: [], aRecords: [], pointsToVercel: false };
  }
}

async function verifySellerAdmin(adminIdRaw: string, adminPassRaw: string): Promise<boolean> {
  const cleanId = String(adminIdRaw || '').trim().toUpperCase();
  const cleanPass = String(adminPassRaw || '').trim();
  if (!cleanId || !cleanPass) return false;

  const sbUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || DEFAULT_SUPABASE_URL;
  const sbKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || DEFAULT_SUPABASE_KEY;

  try {
    const res = await fetch(
      `${sbUrl}/rest/v1/erp_staff_users?tenant_id=eq.ten_akshay&employee_code=eq.${encodeURIComponent(cleanId)}&select=employee_code,role,password,is_owner,status`,
      {
        headers: {
          apikey: sbKey,
          Authorization: `Bearer ${sbKey}`,
        },
        signal: AbortSignal.timeout(6000),
      }
    );
    if (res.ok) {
      const rows: any[] = await res.json();
      if (Array.isArray(rows) && rows.length > 0) {
        const match = rows[0];
        const roleOk = match.is_owner || match.role === 'Owner' || match.employee_code === 'OWNER-01';
        if (!roleOk || match.status === 'Suspended') return false;
        const expected = String(match.password || (match.employee_code === 'OWNER-01' ? 'admin123' : '')).trim();
        return Boolean(expected && cleanPass === expected);
      }
    }
  } catch (err) {
    console.error('[provision-domain] Supabase staff check failed, checking bootstrap owner fallback:', err);
  }

  return cleanId === 'OWNER-01' && cleanPass === 'admin123';
}

async function inspectVercelDomain(
  domain: string,
  token: string,
  projectId: string,
  teamId: string
): Promise<{
  attached: boolean;
  verified: boolean;
  misconfigured: boolean;
  recommendedCname: string;
  verificationRecords: DnsRecordHint[];
  rawError?: string;
}> {
  const teamSuffix = teamId ? `?teamId=${encodeURIComponent(teamId)}` : '';
  const headers = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };

  let attached = false;
  let verified = false;
  let misconfigured = true;
  let recommendedCname = 'cname.vercel-dns.com.';
  const verificationRecords: DnsRecordHint[] = [];
  let rawError: string | undefined;

  try {
    const domRes = await fetch(
      `https://api.vercel.com/v9/projects/${encodeURIComponent(projectId)}/domains/${encodeURIComponent(domain)}${teamSuffix}`,
      { headers, signal: AbortSignal.timeout(8000) }
    );
    if (domRes.ok) {
      const domJson: any = await domRes.json();
      attached = true;
      verified = Boolean(domJson?.verified);
      if (Array.isArray(domJson?.verification)) {
        for (const v of domJson.verification) {
          if (v?.type && v?.domain && v?.value) {
            verificationRecords.push({
              type: v.type === 'TXT' ? 'TXT' : 'CNAME',
              name: extractSubdomainLabel(String(v.domain)) || String(v.domain),
              value: String(v.value),
              ttl: '600',
              purpose: 'Vercel Domain Verification',
            });
          }
        }
      }
    } else if (domRes.status !== 404) {
      const errBody: any = await domRes.json().catch(() => ({}));
      rawError = errBody?.error?.message || `Vercel inspect HTTP ${domRes.status}`;
    }

    const cfgRes = await fetch(
      `https://api.vercel.com/v6/domains/${encodeURIComponent(domain)}/config${teamSuffix}`,
      { headers, signal: AbortSignal.timeout(8000) }
    );
    if (cfgRes.ok) {
      const cfgJson: any = await cfgRes.json();
      misconfigured = Boolean(cfgJson?.misconfigured);
      if (Array.isArray(cfgJson?.recommendedCNAME) && cfgJson.recommendedCNAME.length > 0) {
        const rank1 = cfgJson.recommendedCNAME.find((c: any) => c.rank === 1) || cfgJson.recommendedCNAME[0];
        if (rank1?.value) recommendedCname = String(rank1.value);
      }
    }
  } catch (err: any) {
    console.error('[provision-domain] Vercel inspect failed:', err);
    rawError = err?.message || 'Vercel domain inspect error';
  }

  return {
    attached,
    verified,
    misconfigured,
    recommendedCname,
    verificationRecords,
    rawError,
  };
}

export async function GET(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const cleanDomain = normalizeDomain(url.searchParams.get('domain') || '');
  if (!isValidHostname(cleanDomain)) {
    return Response.json({ ok: false, error: 'Valid custom domain is required.' }, { status: 400 });
  }

  const token = process.env.VERCEL_API_TOKEN || process.env.VERCEL_TOKEN || '';
  const projectId = process.env.VERCEL_PROJECT_ID || DEFAULT_PROJECT_ID;
  const teamId = process.env.VERCEL_TEAM_ID || DEFAULT_TEAM_ID;

  const dns = await resolveDoHDns(cleanDomain);
  if (!token) {
    const label = extractSubdomainLabel(cleanDomain);
    return Response.json({
      ok: true,
      vercelConfigured: false,
      domain: cleanDomain,
      attached: false,
      verified: false,
      misconfigured: !dns.pointsToVercel,
      dnsLive: dns.pointsToVercel,
      dnsCnames: dns.cnameTargets,
      dnsRecords: [
        {
          type: 'CNAME',
          name: label,
          value: 'cname.vercel-dns.com.',
          ttl: '600',
          purpose: 'Route subdomain in GoDaddy DNS',
        },
      ],
      message:
        'VERCEL_API_TOKEN env var is not configured on Vercel yet. DNS check ran via Google DoH.',
    });
  }

  const info = await inspectVercelDomain(cleanDomain, token, projectId, teamId);
  const label = extractSubdomainLabel(cleanDomain);
  const dnsRecords: DnsRecordHint[] = [
    {
      type: 'CNAME',
      name: label,
      value: info.recommendedCname,
      ttl: '600',
      purpose: 'Primary GoDaddy CNAME Record',
    },
    ...info.verificationRecords,
  ];

  return Response.json({
    ok: !info.rawError,
    vercelConfigured: true,
    domain: cleanDomain,
    attached: info.attached,
    verified: info.verified,
    misconfigured: info.misconfigured,
    dnsLive: dns.pointsToVercel && info.attached && info.verified && !info.misconfigured,
    dnsCnames: dns.cnameTargets,
    dnsRecords,
    error: info.rawError,
  });
}

export async function POST(req: Request): Promise<Response> {
  try {
    const body: any = await req.json().catch(() => ({}));
    const cleanDomain = normalizeDomain(body?.domain || '');
    if (!isValidHostname(cleanDomain)) {
      return Response.json({ ok: false, error: 'Invalid custom domain format.' }, { status: 400 });
    }

    const sellerAuthorized = await verifySellerAdmin(
      String(body?.sellerAdminId || ''),
      String(body?.sellerAdminPassword || '')
    );
    if (!sellerAuthorized) {
      return Response.json(
        { ok: false, error: 'Unauthorized: valid Seller Admin ID & Password required to attach Vercel domain.' },
        { status: 401 }
      );
    }

    const token = process.env.VERCEL_API_TOKEN || process.env.VERCEL_TOKEN || '';
    const projectId = process.env.VERCEL_PROJECT_ID || DEFAULT_PROJECT_ID;
    const teamId = process.env.VERCEL_TEAM_ID || DEFAULT_TEAM_ID;
    const label = extractSubdomainLabel(cleanDomain);

    const dns = await resolveDoHDns(cleanDomain);

    if (!token) {
      return Response.json({
        ok: false,
        vercelConfigured: false,
        domain: cleanDomain,
        attached: false,
        verified: false,
        misconfigured: true,
        dnsLive: dns.pointsToVercel,
        dnsRecords: [
          {
            type: 'CNAME',
            name: label,
            value: 'cname.vercel-dns.com.',
            ttl: '600',
            purpose: 'GoDaddy CNAME Record',
          },
        ],
        error:
          'VERCEL_API_TOKEN not set in Vercel Environment Variables yet. Add it once to auto-attach domains on sale.',
      });
    }

    const teamSuffix = teamId ? `?teamId=${encodeURIComponent(teamId)}` : '';
    const addRes = await fetch(
      `https://api.vercel.com/v10/projects/${encodeURIComponent(projectId)}/domains${teamSuffix}`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ name: cleanDomain }),
        signal: AbortSignal.timeout(10000),
      }
    );

    const addJson: any = await addRes.json().catch(() => ({}));
    const alreadyExists =
      addRes.status === 409 ||
      String(addJson?.error?.code || '').includes('domain_already_in_use') ||
      String(addJson?.error?.message || '').toLowerCase().includes('already exists');

    if (!addRes.ok && !alreadyExists) {
      const msg = addJson?.error?.message || `Vercel API error (HTTP ${addRes.status})`;
      console.error('[provision-domain] Failed attaching domain:', cleanDomain, msg);
      return Response.json({
        ok: false,
        vercelConfigured: true,
        domain: cleanDomain,
        attached: false,
        verified: false,
        misconfigured: true,
        dnsLive: false,
        dnsRecords: [
          {
            type: 'CNAME',
            name: label,
            value: 'cname.vercel-dns.com.',
            ttl: '600',
            purpose: 'GoDaddy CNAME Record',
          },
        ],
        error: msg,
      });
    }

    // Attempt verification trigger if needed, then fetch latest config + recommended CNAME
    await fetch(
      `https://api.vercel.com/v9/projects/${encodeURIComponent(projectId)}/domains/${encodeURIComponent(cleanDomain)}/verify${teamSuffix}`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(6000),
      }
    ).catch((err) => console.error('[provision-domain] verify ping warning:', err));

    const info = await inspectVercelDomain(cleanDomain, token, projectId, teamId);
    const dnsRecords: DnsRecordHint[] = [
      {
        type: 'CNAME',
        name: label,
        value: info.recommendedCname,
        ttl: '600',
        purpose: 'Add in GoDaddy DNS → Records',
      },
      ...info.verificationRecords,
    ];

    const ready = info.attached && info.verified && !info.misconfigured && dns.pointsToVercel;

    return Response.json({
      ok: true,
      vercelConfigured: true,
      domain: cleanDomain,
      attached: info.attached || addRes.ok || alreadyExists,
      verified: info.verified,
      misconfigured: info.misconfigured,
      dnsLive: ready,
      dnsCnames: dns.cnameTargets,
      dnsRecords,
      message: ready
        ? `${cleanDomain} attached to Vercel & live with SSL!`
        : `${cleanDomain} attached to Vercel automatically! Complete the 1 GoDaddy DNS CNAME entry below.`,
    });
  } catch (err: any) {
    console.error('[provision-domain] Unhandled POST error:', err);
    return Response.json(
      { ok: false, error: err?.message || 'Internal error in provision-domain' },
      { status: 500 }
    );
  }
}
