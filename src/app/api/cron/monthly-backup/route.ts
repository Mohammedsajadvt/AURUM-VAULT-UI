import { type NextRequest, NextResponse } from "next/server";

export const maxDuration = 60;

const RAW_UPSTREAM_BASE = (
  process.env.API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "http://localhost:4000/api"
).replace(/\/+$/, "");

const UPSTREAM_API_BASE = RAW_UPSTREAM_BASE.endsWith("/api")
  ? RAW_UPSTREAM_BASE
  : `${RAW_UPSTREAM_BASE}/api`;

async function triggerMonthlyBackup(request: NextRequest) {
  const expectedCronSecret =
    process.env.CRON_SECRET?.trim() || process.env.BACKUP_CRON_SECRET?.trim();
  const authHeader = request.headers.get("authorization");
  const cronHeader = request.headers.get("x-cron-secret");

  if (expectedCronSecret) {
    const provided = (cronHeader || authHeader || "")
      .replace(/^Bearer\s+/i, "")
      .trim();
    if (provided !== expectedCronSecret) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }
  }

  const upstreamSecret =
    process.env.BACKUP_CRON_SECRET?.trim() || process.env.CRON_SECRET?.trim();
  const qs = request.nextUrl.search;

  try {
    const res = await fetch(`${UPSTREAM_API_BASE}/backup/cron/monthly-drive${qs}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(upstreamSecret ? { "x-cron-secret": upstreamSecret } : {}),
      },
      cache: "no-store",
    });

    const body = await res.text();
    return new NextResponse(body, {
      status: res.status,
      headers: {
        "content-type": res.headers.get("content-type") || "application/json",
      },
    });
  } catch {
    return NextResponse.json(
      { message: "Unable to reach Aurum Vault backend for monthly backup." },
      { status: 502 },
    );
  }
}

export function GET(request: NextRequest) {
  return triggerMonthlyBackup(request);
}

export function POST(request: NextRequest) {
  return triggerMonthlyBackup(request);
}
