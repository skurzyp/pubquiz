import type { NextConfig } from "next";

const config: NextConfig = {
  // The Agent SDK spawns its bundled native Claude Code binary, so it must not be bundled.
  serverExternalPackages: ["@anthropic-ai/claude-agent-sdk"],
};

export default config;
