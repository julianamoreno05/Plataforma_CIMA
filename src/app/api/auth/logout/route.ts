import { NextResponse } from "next/server";
import { buildClearCookieHeader } from "@/lib/auth-server";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return NextResponse.json(
    { ok: true },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
        "Set-Cookie": buildClearCookieHeader(request),
      },
    },
  );
}
