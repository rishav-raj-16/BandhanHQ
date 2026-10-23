import "server-only";
import { readJsonBody } from "../identity/http";

// Event strings total < 5,200 UTF-16 units. Even six-byte JSON escaping per
// unit plus command keys/IDs fits below 40 KiB; 64 KiB leaves bounded headroom.
// Auth continues to use its separate 10 KiB limit.
export const MAX_EVENT_BODY_BYTES = 64 * 1024;
export const readEventBody = (request: Request) => readJsonBody(request, MAX_EVENT_BODY_BYTES);
