module.exports = () => ({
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
      // IP Allowlist - restrict access to localhost by default
      allowedIPs: ['127.0.0.1', '::1']
    }
  }
});
