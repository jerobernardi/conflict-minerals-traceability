import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { exec } from "../utils/exec.js";
import { config } from "../utils/config.js";

export function registerCastTools(server: McpServer): void {
  server.tool(
    "cast_call",
    "Perform a read-only contract call (eth_call). Returns the decoded result.",
    {
      address: z
        .string()
        .describe("Contract address, e.g. '0x5FbDB2315678afecb367f032d93F642f64180aa3'"),
      signature: z
        .string()
        .describe("Function signature, e.g. 'getMaterial(uint256)'"),
      args: z
        .array(z.string())
        .optional()
        .describe("Function arguments as strings, e.g. ['1']"),
    },
    async ({ address, signature, args }) => {
      const argsStr = args ? " " + args.join(" ") : "";
      const cmd = `cast call ${address} "${signature}"${argsStr} --rpc-url ${config.rpcUrl}`;
      const result = await exec(cmd);
      return {
        content: [{ type: "text", text: result.stdout + result.stderr }],
        isError: result.exitCode !== 0,
      };
    }
  );

  server.tool(
    "cast_send",
    "Send a write transaction to a contract. Returns the transaction receipt.",
    {
      address: z
        .string()
        .describe("Contract address"),
      signature: z
        .string()
        .describe("Function signature, e.g. 'registerActor(string,uint8,string)'"),
      args: z
        .array(z.string())
        .optional()
        .describe("Function arguments as strings"),
      privateKey: z
        .string()
        .optional()
        .describe("Sender private key. Defaults to Anvil account #0."),
    },
    async ({ address, signature, args, privateKey }) => {
      const key = privateKey ?? config.defaultPrivateKey;
      const argsStr = args ? " " + args.join(" ") : "";
      const cmd = `cast send ${address} "${signature}"${argsStr} --private-key ${key} --rpc-url ${config.rpcUrl}`;
      const result = await exec(cmd);
      return {
        content: [{ type: "text", text: result.stdout + result.stderr }],
        isError: result.exitCode !== 0,
      };
    }
  );

  server.tool(
    "cast_balance",
    "Get the ETH balance of an address in wei.",
    {
      address: z.string().describe("Address to check balance for"),
    },
    async ({ address }) => {
      const result = await exec(
        `cast balance ${address} --rpc-url ${config.rpcUrl}`
      );
      return {
        content: [{ type: "text", text: result.stdout + result.stderr }],
        isError: result.exitCode !== 0,
      };
    }
  );

  server.tool(
    "cast_logs",
    "Fetch emitted event logs from a contract address.",
    {
      address: z.string().describe("Contract address to fetch logs from"),
      topic: z
        .string()
        .optional()
        .describe("Optional topic (event signature hash) to filter by"),
      fromBlock: z
        .string()
        .optional()
        .describe("Start block number or tag. Defaults to 'earliest'."),
      toBlock: z
        .string()
        .optional()
        .describe("End block number or tag. Defaults to 'latest'."),
    },
    async ({ address, topic, fromBlock, toBlock }) => {
      let cmd = `cast logs --address ${address}`;
      if (topic) cmd += ` --topic ${topic}`;
      if (fromBlock) cmd += ` --from-block ${fromBlock}`;
      if (toBlock) cmd += ` --to-block ${toBlock}`;
      cmd += ` --rpc-url ${config.rpcUrl}`;

      const result = await exec(cmd);
      return {
        content: [{ type: "text", text: result.stdout + result.stderr }],
        isError: result.exitCode !== 0,
      };
    }
  );

  server.tool(
    "cast_tx",
    "Inspect a transaction by its hash. Returns transaction details.",
    {
      txHash: z.string().describe("Transaction hash, e.g. '0xabc...'"),
    },
    async ({ txHash }) => {
      const result = await exec(
        `cast tx ${txHash} --rpc-url ${config.rpcUrl}`
      );
      return {
        content: [{ type: "text", text: result.stdout + result.stderr }],
        isError: result.exitCode !== 0,
      };
    }
  );

  server.tool(
    "cast_receipt",
    "Get the receipt of a transaction by its hash. Returns status, gas used, logs, etc.",
    {
      txHash: z.string().describe("Transaction hash, e.g. '0xabc...'"),
    },
    async ({ txHash }) => {
      const result = await exec(
        `cast receipt ${txHash} --rpc-url ${config.rpcUrl}`
      );
      return {
        content: [{ type: "text", text: result.stdout + result.stderr }],
        isError: result.exitCode !== 0,
      };
    }
  );

  server.tool(
    "cast_block",
    "Get the latest block information including number, timestamp, and hash.",
    {},
    async () => {
      const result = await exec(
        `cast block latest --rpc-url ${config.rpcUrl}`
      );
      return {
        content: [{ type: "text", text: result.stdout + result.stderr }],
        isError: result.exitCode !== 0,
      };
    }
  );
}
