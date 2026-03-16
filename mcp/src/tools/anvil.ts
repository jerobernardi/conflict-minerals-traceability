import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { spawn, ChildProcess } from "child_process";
import { exec } from "../utils/exec.js";
import { config } from "../utils/config.js";

/** Module-scope reference to the running Anvil child process. */
let anvilProcess: ChildProcess | null = null;

/** Parsed accounts from Anvil startup output. */
let anvilAccounts: Array<{ address: string; privateKey: string }> = [];

/**
 * Default Anvil accounts -- these are deterministic and always the same.
 * Used as a fallback if stdout parsing fails.
 */
const DEFAULT_ANVIL_ACCOUNTS: Array<{ address: string; privateKey: string }> = [
  { address: "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266", privateKey: "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80" },
  { address: "0x70997970C51812dc3A010C7d01b50e0d17dc79C8", privateKey: "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d" },
  { address: "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC", privateKey: "0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a" },
  { address: "0x90F79bf6EB2c4f870365E785982E1f101E93b906", privateKey: "0x7c852118294e51e653712a81e05800f419141751be58f605c371e15141b007a6" },
  { address: "0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65", privateKey: "0x47e179ec197488593b187f80a00eb0da91f1b9d0b13f8733639f19c30a34926b" },
  { address: "0x9965507D1a55bcC2695C58ba16FB37d819B0A4dc", privateKey: "0x8b3a350cf5c34c9194ca85829a2df0ec3153be0318b5e2d3348e872092edffba" },
  { address: "0x976EA74026E726554dB657fA54763abd0C3a0aa9", privateKey: "0x92db14e403b83dfe3df233f83dfa3a0d7096f21ca9b0d6d6b8d88b2b4ec1564e" },
  { address: "0x14dC79964da2C08dA15Fd353D34b4a32c0643649", privateKey: "0x4bbbf85ce3377467afe5d46f804f221813b2bb87f24d81f60f1fcdbf7cbf4356" },
  { address: "0x23618e81E3f5cdF7f54C3d65f7FBc0aBf5B21E8f", privateKey: "0xdbda1821b80551c9d65939329250298aa3472ba22feea921c0cf5d620ea67b97" },
  { address: "0xa0Ee7A142d267C1f36714E4a8F75612F20a79720", privateKey: "0x2a871d0798f97d79848a013d4936a73bf4cc922c825d33c1cf7073dff6d409c6" },
];

/**
 * Parse Anvil stdout to extract account addresses and private keys.
 * Anvil prints accounts in this format:
 *   Available Accounts
 *   ==================
 *   (0) 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266 (10000.000000000000000000 ETH)
 *   ...
 *   Private Keys
 *   ==================
 *   (0) 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
 *   ...
 */
function parseAnvilOutput(output: string): Array<{ address: string; privateKey: string }> {
  const accounts: Array<{ address: string; privateKey: string }> = [];

  const addressMatches = output.matchAll(/\(\d+\)\s+(0x[0-9a-fA-F]{40})\s/g);
  const addresses = [...addressMatches].map((m) => m[1]);

  const keyMatches = output.matchAll(/\(\d+\)\s+(0x[0-9a-fA-F]{64})/g);
  const keys = [...keyMatches].map((m) => m[1]);

  const count = Math.min(addresses.length, keys.length);
  for (let i = 0; i < count; i++) {
    accounts.push({ address: addresses[i], privateKey: keys[i] });
  }

  return accounts;
}

export function registerAnvilTools(server: McpServer): void {
  server.tool(
    "anvil_start",
    "Start a local Anvil blockchain node. Returns the RPC URL and the 10 default funded accounts with private keys.",
    {},
    async () => {
      if (anvilProcess && !anvilProcess.killed) {
        return {
          content: [
            {
              type: "text",
              text: "Anvil is already running (PID: " + anvilProcess.pid + "). Use anvil_stop first if you want to restart.",
            },
          ],
          isError: true,
        };
      }

      return new Promise((resolve) => {
        let output = "";
        let resolved = false;

        const child = spawn("anvil", [], {
          stdio: ["ignore", "pipe", "pipe"],
          detached: false,
        });

        anvilProcess = child;

        const onReady = () => {
          if (resolved) return;
          resolved = true;

          const parsed = parseAnvilOutput(output);
          anvilAccounts = parsed.length > 0 ? parsed : DEFAULT_ANVIL_ACCOUNTS;

          resolve({
            content: [
              {
                type: "text",
                text: JSON.stringify(
                  {
                    status: "running",
                    pid: child.pid,
                    rpcUrl: config.rpcUrl,
                    chainId: 31337,
                    accounts: anvilAccounts,
                  },
                  null,
                  2
                ),
              },
            ],
          });
        };

        child.stdout?.on("data", (data: Buffer) => {
          output += data.toString();
          // Anvil prints "Listening on 127.0.0.1:8545" when ready
          if (output.includes("Listening on")) {
            onReady();
          }
        });

        child.stderr?.on("data", (data: Buffer) => {
          output += data.toString();
        });

        child.on("error", (err) => {
          if (!resolved) {
            resolved = true;
            anvilProcess = null;
            resolve({
              content: [
                {
                  type: "text",
                  text: "Failed to start Anvil: " + err.message + "\nIs Foundry installed and anvil in your PATH?",
                },
              ],
              isError: true,
            });
          }
        });

        child.on("close", (code) => {
          anvilProcess = null;
          if (!resolved) {
            resolved = true;
            resolve({
              content: [
                {
                  type: "text",
                  text: "Anvil exited unexpectedly with code " + code + "\nOutput:\n" + output,
                },
              ],
              isError: true,
            });
          }
        });

        // Safety timeout: if Anvil hasn't printed the listening line in 10s, resolve with what we have
        setTimeout(() => {
          if (!resolved) {
            // Check if process is still alive -- it might be running but output format changed
            if (child.pid && !child.killed) {
              onReady();
            } else {
              resolved = true;
              resolve({
                content: [
                  {
                    type: "text",
                    text: "Anvil startup timed out after 10 seconds.\nOutput so far:\n" + output,
                  },
                ],
                isError: true,
              });
            }
          }
        }, 10_000);
      });
    }
  );

  server.tool(
    "anvil_stop",
    "Stop the running Anvil node process.",
    {},
    async () => {
      if (!anvilProcess || anvilProcess.killed) {
        return {
          content: [{ type: "text", text: "No Anvil process is currently running." }],
        };
      }

      const pid = anvilProcess.pid;

      return new Promise((resolve) => {
        let resolved = false;

        anvilProcess!.on("close", () => {
          if (!resolved) {
            resolved = true;
            anvilProcess = null;
            anvilAccounts = [];
            resolve({
              content: [{ type: "text", text: "Anvil stopped (PID: " + pid + ")." }],
            });
          }
        });

        // Try graceful shutdown first
        anvilProcess!.kill("SIGTERM");

        // Force kill after 3 seconds if still alive
        setTimeout(() => {
          if (!resolved && anvilProcess && !anvilProcess.killed) {
            anvilProcess.kill("SIGKILL");
          }
        }, 3_000);

        // Safety timeout
        setTimeout(() => {
          if (!resolved) {
            resolved = true;
            anvilProcess = null;
            anvilAccounts = [];
            resolve({
              content: [{ type: "text", text: "Anvil stop forced (PID: " + pid + ")." }],
            });
          }
        }, 5_000);
      });
    }
  );

  server.tool(
    "anvil_status",
    "Check if Anvil is running and responsive by sending an HTTP health check to the RPC URL.",
    {},
    async () => {
      try {
        const response = await fetch(config.rpcUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            jsonrpc: "2.0",
            method: "eth_blockNumber",
            params: [],
            id: 1,
          }),
          signal: AbortSignal.timeout(3_000),
        });

        if (response.ok) {
          const data = (await response.json()) as { result?: string };
          const blockNumber = data.result
            ? parseInt(data.result, 16)
            : "unknown";
          return {
            content: [
              {
                type: "text",
                text: JSON.stringify(
                  {
                    running: true,
                    rpcUrl: config.rpcUrl,
                    blockNumber,
                    pid: anvilProcess?.pid ?? "external",
                  },
                  null,
                  2
                ),
              },
            ],
          };
        }

        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({ running: false, error: "HTTP " + response.status }, null, 2),
            },
          ],
        };
      } catch {
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(
                { running: false, error: "Cannot connect to " + config.rpcUrl },
                null,
                2
              ),
            },
          ],
        };
      }
    }
  );

  server.tool(
    "anvil_accounts",
    "Return the 10 default Anvil accounts with their addresses and private keys.",
    {},
    async () => {
      const accounts =
        anvilAccounts.length > 0 ? anvilAccounts : DEFAULT_ANVIL_ACCOUNTS;
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(accounts, null, 2),
          },
        ],
      };
    }
  );

  server.tool(
    "anvil_mine",
    "Mine a specified number of empty blocks on the Anvil node.",
    {
      blocks: z
        .number()
        .int()
        .positive()
        .default(1)
        .describe("Number of blocks to mine. Defaults to 1."),
    },
    async ({ blocks }) => {
      const result = await exec(
        `cast rpc anvil_mine ${blocks} --rpc-url ${config.rpcUrl}`,
        { timeout: 10_000 }
      );
      return {
        content: [
          {
            type: "text",
            text: result.exitCode === 0
              ? "Mined " + blocks + " block(s).\n" + result.stdout
              : "Failed to mine blocks.\n" + result.stdout + result.stderr,
          },
        ],
        isError: result.exitCode !== 0,
      };
    }
  );
}
