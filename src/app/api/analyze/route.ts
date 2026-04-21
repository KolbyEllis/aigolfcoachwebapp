import OpenAI from "openai";
import { z } from "zod";
import { buildAnalysis, SessionEntry, ShotMetrics } from "@/lib/golf";
import { getBag, getSessions, saveSession } from "@/lib/storage";

export const runtime = "nodejs";

const schema = z.object({
  clubId: z.string().min(2),
  imageBase64: z.string().min(20),
  mimeType: z.string().optional(),
});

function numberOrZero(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

async function extractMetricsWithVision(imageBase64: string, mimeType: string): Promise<ShotMetrics> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) {
    throw new Error("Missing OPENAI_API_KEY");
  }

  const client = new OpenAI({ apiKey: key });
  const prompt = `Extract these golf shot metrics from the simulator screenshot and return strict JSON:
{
  "carryDistance": number,
  "ballSpeed": number,
  "clubSpeed": number,
  "launchAngle": number,
  "spinRate": number,
  "sideSpin": number,
  "smashFactor": number,
  "attackAngle": number,
  "clubPath": number,
  "faceAngle": number
}
Use 0 when unreadable.`;

  const response = await client.responses.create({
    model: "gpt-4.1-mini",
    input: [
      {
        role: "user",
        content: [
          { type: "input_text", text: prompt },
          {
            type: "input_image",
            image_url: `data:${mimeType};base64,${imageBase64}`,
            detail: "auto",
          },
        ],
      },
    ],
  });

  const text = response.output_text;
  const jsonCandidate = text.match(/\{[\s\S]*\}/)?.[0];
  if (!jsonCandidate) {
    throw new Error("Could not parse extracted metrics from model response.");
  }
  const parsed = JSON.parse(jsonCandidate);

  return {
    carryDistance: numberOrZero(parsed.carryDistance),
    ballSpeed: numberOrZero(parsed.ballSpeed),
    clubSpeed: numberOrZero(parsed.clubSpeed),
    launchAngle: numberOrZero(parsed.launchAngle),
    spinRate: numberOrZero(parsed.spinRate),
    sideSpin: numberOrZero(parsed.sideSpin),
    smashFactor: numberOrZero(parsed.smashFactor),
    attackAngle: numberOrZero(parsed.attackAngle),
    clubPath: numberOrZero(parsed.clubPath),
    faceAngle: numberOrZero(parsed.faceAngle),
  };
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { clubId, imageBase64, mimeType } = schema.parse(body);
    const history = await getSessions();
    const bag = await getBag();
    const club = bag.find((item) => item.id === clubId);
    if (!club) throw new Error("Invalid club selection");

    const normalizedMime = mimeType && mimeType.startsWith("image/") ? mimeType : "image/jpeg";
    const metrics = await extractMetricsWithVision(imageBase64, normalizedMime);
    const analysis = buildAnalysis(club.name, metrics, history, club);

    const entry: SessionEntry = {
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      clubId: club.id,
      shotType: club.name,
      shaftProfile: club.shaft,
      metrics,
      analysis,
    };

    await saveSession(entry);
    return Response.json({ entry });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return Response.json({ error: message }, { status: 500 });
  }
}
