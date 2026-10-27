import "server-only";
import { authResponse, privateResponse, ProtocolError } from "../identity/http";
import { GuestError } from "./service";
export function guestResponse(action: () => Promise<unknown>) { return authResponse(async requestId => { try { return privateResponse({ data: await action(), meta: { requestId } }); } catch (error) { if (error instanceof GuestError) throw new ProtocolError(error.code, error.status, error.message); throw error; } }); }
