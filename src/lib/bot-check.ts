// "Is this a real browser, or a script pretending?" Vercel BotID, the free Basic level.
// The customer sees nothing: their browser quietly solves a puzzle, and Vercel checks the answer.
// The browser half is in src/instrumentation-client.ts; both must use the same level.
import "server-only";
import { checkBotId } from "botid/server";
import { report } from "@/lib/report";

export async function looksLikeBot(): Promise<boolean> {
  try {
    // "basic" is written out on purpose: "deepAnalysis" costs money
    const { isBot } = await checkBotId({ advancedOptions: { checkLevel: "basic" } });
    return isBot;
  } catch (e) {
    // If the checking service itself is down, let people buy: the usage limits still protect us.
    report("BotID check failed, continuing with limits only", e);
    return false;
  }
}
