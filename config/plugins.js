module.exports = ({env}) => ({
  // MCP Plugin Configuration
  mcp: {
    enabled: true,
    config: {
      // Session management - using memory for development
      session: {
        type: 'memory',
        max: 20, // Maximum number of sessions to keep in memory
        ttlMs: 600000, // Session timeout: 10 minutes
        updateAgeOnGet: true // Reset TTL on session access
      },
      // IP Allowlist - allow from environment variable or default to localhost
      allowedIPs: env('MCP_ALLOWED_IPS', '127.0.0.1,::1').split(','),
    }
  }
});
