import type { NextRequest } from "next/server";
import { sessionCookieName } from "@/server/identity/config";
import { authResponse, privateResponse, ProtocolError } from "@/server/identity/http";
import { DashboardError, getDashboardOverview } from "@/server/dashboard/service";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: NextRequest) { return authResponse(async requestId => { try { return privateResponse({ data: await getDashboardOverview(request.cookies.get(sessionCookieName())?.value), meta: { requestId } }); } catch (error) { if (error instanceof DashboardError) throw new ProtocolError(error.code, error.status, error.message); throw error; } }); }
