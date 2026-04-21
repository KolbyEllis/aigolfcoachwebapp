import { z } from "zod";
import { getBag, saveBag } from "@/lib/storage";

export const runtime = "nodejs";

const clubSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(2),
  shaft: z.string().min(2),
  family: z.enum(["driver", "hybrid", "iron", "wedge"]),
});

const bagSchema = z.array(clubSchema).min(1);

export async function GET() {
  const bag = await getBag();
  return Response.json({ bag });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const bag = bagSchema.parse(body.bag);
    await saveBag(bag);
    return Response.json({ ok: true, bag });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return Response.json({ error: message }, { status: 400 });
  }
}
