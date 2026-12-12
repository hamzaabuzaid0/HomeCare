// Runs in the browser before the page becomes interactive.
// Turns on BotID for requests sent from the checkout page (see src/lib/bot-check.ts).
//
// BotID works by replacing the browser's fetch() with its own version, which first loads a puzzle
// script. If that script can't load (ad blocker, bad connection), BotID's version fails or waits
// forever, and the order button would freeze. So we wrap it once more: if the puzzle fails, send the
// request WITHOUT the answer. That doesn't open a door for bots: the server still decides, and an
// order without an answer is refused with a clear message instead of a frozen page.
import { initBotId } from "botid/client/core";
import { reportProblem } from "@/lib/report-client";

// Anything that breaks on a customer's screen and that nothing else caught
window.addEventListener("error", (e) => reportProblem(e.error));
window.addEventListener("unhandledrejection", (e) => reportProblem(e.reason));

const plainFetch = window.fetch.bind(window);

initBotId({
  protect: ["/ar/checkout", "/en/checkout"].map((path) => ({
    path,
    method: "POST",
    advancedOptions: { checkLevel: "basic" as const },
  })),
});

const botIdFetch = window.fetch;
let puzzleBroken = false;

window.fetch = async (input, init) => {
  if (puzzleBroken) return plainFetch(input, init);
  try {
    return await botIdFetch(input, init);
  } catch (error) {
    // A failed <script> gives an Event. Anything else is a normal network error: never resend those,
    // because the order may already have reached the server (we'd create it twice).
    if (!(error instanceof Event)) throw error;
    puzzleBroken = true;
    return plainFetch(input, init);
  }
};
