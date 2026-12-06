const { dialkit } = require('dialkit/webpack');

module.exports = {
  experimental: {
    outputFileTracingIncludes: {
      "/*": ["./content/**/*"],
    },
  },
  // DialKit's dev-only source writer, so the panel's Save changes button can
  // write tuned values back into the code. (dialkit/next needs Next 15+.)
  webpack(config, { dev, isServer }) {
    if (dev && !isServer) config.plugins.push(dialkit());
    return config;
  },
};
