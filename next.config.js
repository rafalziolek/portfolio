module.exports = {
  images: {
    // Spotify album artwork for the listening history.
    remotePatterns: [{ protocol: 'https', hostname: 'i.scdn.co' }],
  },
  experimental: {
    outputFileTracingIncludes: {
      "/*": ["./content/**/*"],
    },
  },
};
