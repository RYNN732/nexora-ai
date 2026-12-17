import { listModels } from "../../../lib/ai/registry";

export const dynamic = "force-dynamic";
export async function GET() {
  return Response.json({ providers: listModels() });
}
