import { getSessions } from "@/lib/storage";

export const runtime = "nodejs";

export async function GET() {
  const sessions = await getSessions();
  return Response.json({ sessions: sessions.reverse() });
}
