import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      // The computing section used to be called "Computer Cluster".
      { source: "/cluster", destination: "/computing", permanent: true },
      // Trainings used to live inside RealizeLab; they now cover every section of the site.
      { source: "/realizelab/training/:path*", destination: "/training/:path*", permanent: true },
    ];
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
