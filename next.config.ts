import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    // The computing section used to be called "Computer Cluster".
    return [{ source: "/cluster", destination: "/computing", permanent: true }];
  },
  // Every page behind the login is rendered per request (it depends on the
  // user's session), so the Cache Components model is not used here.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
