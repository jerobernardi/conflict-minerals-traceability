import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { registerForgeTools } from "./tools/forge.js";
import { registerAnvilTools } from "./tools/anvil.js";
import { registerCastTools } from "./tools/cast.js";

const server = new McpServer({
  name: "foundry-mcp",
  version: "1.0.0",
});

registerForgeTools(server);
registerAnvilTools(server);
registerCastTools(server);

const transport = new StdioServerTransport();
await server.connect(transport);
