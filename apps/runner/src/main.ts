import { Command } from "commander";
import { loadConfig } from "./config.js";
import { orchestrate } from "./orchestrator.js";

const program = new Command();

program
  .name("clawfi")
  .description("Agent Safe Checkout for Google Play — buy apps with SUI via on-chain policy")
  .version("0.1.0");

program
  .command("buy")
  .description("Purchase a Google Play app using SUI wallet balance")
  .requiredOption("-a, --app <name>", "App name to search and purchase on Google Play")
  .requiredOption("-m, --amount <usd>", "Amount in USD for the Google Play gift card", parseFloat)
  .option("-s, --screenshots <dir>", "Directory for screenshots and proof artifacts")
  .action(async (opts: { app: string; amount: number; screenshots?: string }) => {
    try {
      const config = loadConfig();
      const bundle = await orchestrate(config, {
        appName: opts.app,
        amountUsd: opts.amount,
        screenshotDir: opts.screenshots,
      });

      if (bundle.partial) {
        console.error("\nPipeline completed with errors. See partial proof bundle.");
        process.exit(1);
      }
    } catch (err) {
      console.error("Fatal error:", err instanceof Error ? err.message : err);
      process.exit(1);
    }
  });

program.parse();
