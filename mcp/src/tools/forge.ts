import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { exec } from "../utils/exec.js";
import { config } from "../utils/config.js";

export function registerForgeTools(server: McpServer): void {
  server.tool(
    "forge_build",
    "Compile all Solidity contracts in the sc/ directory. Returns compiler output including errors and warnings.",
    {},
    async () => {
      const result = await exec("forge build", { cwd: config.scDir });
      return {
        content: [{ type: "text", text: result.stdout + result.stderr }],
        isError: result.exitCode !== 0,
      };
    }
  );

  server.tool(
    "forge_test",
    "Run all Forge tests with verbose output (-vv). Returns pass/fail results and traces.",
    {},
    async () => {
      const result = await exec("forge test -vv", {
        cwd: config.scDir,
        timeout: 60_000,
      });
      return {
        content: [{ type: "text", text: result.stdout + result.stderr }],
        isError: result.exitCode !== 0,
      };
    }
  );

  server.tool(
    "forge_test_match",
    "Run Forge tests matching a name pattern with very verbose output (-vvv).",
    {
      pattern: z
        .string()
        .describe("Test function name pattern, e.g. 'testIssueCertificate'"),
    },
    async ({ pattern }) => {
      const result = await exec(
        `forge test --match-test ${pattern} -vvv`,
        { cwd: config.scDir, timeout: 60_000 }
      );
      return {
        content: [{ type: "text", text: result.stdout + result.stderr }],
        isError: result.exitCode !== 0,
      };
    }
  );

  server.tool(
    "forge_coverage",
    "Generate a coverage report for all Solidity contracts and tests.",
    {},
    async () => {
      const result = await exec("forge coverage", {
        cwd: config.scDir,
        timeout: 120_000,
      });
      return {
        content: [{ type: "text", text: result.stdout + result.stderr }],
        isError: result.exitCode !== 0,
      };
    }
  );

  server.tool(
    "forge_deploy",
    "Deploy contracts to the local Anvil node using forge script. Runs script/Deploy.s.sol with --broadcast.",
    {
      privateKey: z
        .string()
        .optional()
        .describe(
          "Deployer private key. Defaults to Anvil account #0 (0xac0974...)."
        ),
    },
    async ({ privateKey }) => {
      const key = privateKey ?? config.defaultPrivateKey;
      const cmd = [
        "forge script script/Deploy.s.sol",
        `--rpc-url ${config.rpcUrl}`,
        `--private-key ${key}`,
        "--broadcast",
      ].join(" ");

      const result = await exec(cmd, {
        cwd: config.scDir,
        timeout: 60_000,
      });
      return {
        content: [{ type: "text", text: result.stdout + result.stderr }],
        isError: result.exitCode !== 0,
      };
    }
  );

  server.tool(
    "forge_clean",
    "Remove all build artifacts (out/ and cache/) from the sc/ directory.",
    {},
    async () => {
      const result = await exec("forge clean", { cwd: config.scDir });
      return {
        content: [{ type: "text", text: result.stdout + result.stderr }],
        isError: result.exitCode !== 0,
      };
    }
  );
}
