const path = require('path');
const { dialkit } = require('dialkit/webpack');

const revealArrowKit = path.resolve(
  __dirname,
  'src/components/RevealIntro/revealArrowKit.js'
);
const revealArrowKitDev = path.resolve(
  __dirname,
  'src/components/RevealIntro/revealArrowKit.dev.jsx'
);

module.exports = {
  experimental: {
    outputFileTracingIncludes: {
      "/*": ["./content/**/*"],
    },
  },
  webpack(config, { dev, isServer }) {
    if (dev) {
      config.resolve.alias = {
        ...config.resolve.alias,
        [revealArrowKit]: revealArrowKitDev,
      };
      if (!isServer) config.plugins.push(dialkit());
    }
    return config;
  },
};
