import { NextResponse } from "next/server";
import { z } from "zod";
import { buildReview } from "@/lib/engine";
import { aiAvailable, readWithGemini } from "@/lib/gemini";
import { allow } from "@/lib/limit";
import { MAX_REQUEST, MIN_REQUEST } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const bodySchema = z.object({
  request: z.string().max(MAX_REQUEST).refine((s) => s.trim().length >= MIN_REQUEST),
  useAi: z.boolean(),
});

/** Tells the page whether to offer AI reading at all. */
export function GET() {
  return NextResponse.json({ ai: aiAvailable() });
}

export async function POST(req: Request) {
  const body = bodySchema.safeParse(await req.json().catch(() => null));
  if (!body.success)
    return NextResponse.json({ error: `Paste a request between ${MIN_REQUEST} and ${MAX_REQUEST} characters.` }, { status: 400 });

  const { request, useAi } = body.data;
  if (!useAi || !aiAvailable()) return NextResponse.json(buildReview(request));

  const visitor = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (!allow(visitor))
    return NextResponse.json(buildReview(request, null, "AI reading is limited to 5 requests a minute, so this review used the built-in rules. Try again in a minute for a deeper read."));

  try {
    return NextResponse.json(buildReview(request, { points: await readWithGemini(request) }));
  } catch (error) {
    // Log the kind of failure only. The client's text must not end up in server logs.
    console.error("AI reading failed:", error instanceof Error ? error.name : "unknown error");
    return NextResponse.json(buildReview(request, null, "AI reading didn’t respond, so this review used the built-in rules. Check the lines it couldn’t sort."));
  }
}
