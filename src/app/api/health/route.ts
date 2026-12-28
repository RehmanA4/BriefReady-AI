import { NextResponse } from "next/server";
import { getServerEnv } from "@/server/env";

export async function GET() {
  const env = getServerEnv();
  return NextResponse.json({
    status: "ok",
    service: env.NEXT_PUBLIC_APP_NAME,
    environment: env.NODE_ENV,
    timestamp: new Date().toISOString(),
  });
}
