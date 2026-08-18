import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // This project currently sits inside the Vids repo until it gets its own.
  // Pin the tracing root so Next does not walk up to the outer lockfile.
  outputFileTracingRoot: import.meta.dirname,
  // The OSC bridge and Pinecone clients are server-only; keep them out of the
  // client bundle even if a component accidentally imports a lib module.
  serverExternalPackages: ["@pinecone-database/pinecone"],
};

export default nextConfig;
