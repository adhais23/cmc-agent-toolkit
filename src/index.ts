#!/usr/bin/env node
/**
 * cmc-agent-toolkit — MCP server entry point (stdio).
 *
 * Launch: `npm start` (or `npx cmc-agent-toolkit` once installed).
 * The server reads CMC_API_KEY from the environment; without a key it
 * serves fixture data (MOCK mode) so the tools still work.
 * All logging goes to stderr — stdout carries the JSON-RPC stream.
 */
import { McpServer } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { describeMode, loadConfig } from "./config.js";
import { createCmcClient } from "./cmc-client.js";
import { registerCmcTools } from "./tools/index.js";

const config = loadConfig();
const client = createCmcClient(config);

export function createServer(): McpServer {
  const server = new McpServer({ name: "cmc-agent-toolkit", version: "0.1.0" });
  registerCmcTools(server, client);
  return server;
}

serveStdio(createServer);
console.error(`cmc-agent-toolkit running on stdio [${describeMode(config)}]`);
