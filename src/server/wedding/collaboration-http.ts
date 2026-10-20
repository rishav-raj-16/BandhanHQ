import "server-only";
import { authResponse, privateResponse, ProtocolError } from "../identity/http";
import { InvitationError } from "./invitation-repository";

export function collaborationResponse(action: () => Promise<unknown>) {
  return authResponse(async requestId => {
    try { return privateResponse({ data: await action(), meta: { requestId } }); }
    catch (error) {
      if (error instanceof InvitationError) throw new ProtocolError(error.code, error.status, error.message);
      throw error;
    }
  });
}
