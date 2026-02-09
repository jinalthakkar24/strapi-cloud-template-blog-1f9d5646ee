#!/usr/bin/env node

/**
 * MCP Proxy - Bridges stdio (for Cursor) to Strapi's HTTP MCP endpoint
 * This solves the sessionid issues with Cursor's streamable-http implementation
 */

const http = require('http');

const STRAPI_MCP_URL = 'http://localhost:1337/api/mcp/streamable';
let sessionId = null;

/**
 * Make HTTP request to Strapi MCP endpoint
 */
function makeRequest(method, path = '', body = null, additionalHeaders = {}) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, STRAPI_MCP_URL);
    
    const headers = {
      'Content-Type': 'application/json',
      'Accept': 'application/json, text/event-stream', // Required by MCP Streamable HTTP
      ...additionalHeaders
    };

    // Add session ID if we have one
    if (sessionId) {
      headers['mcp-session-id'] = sessionId;
    }

    if (body) {
      headers['Content-Length'] = Buffer.byteLength(body);
    }

    const options = {
      hostname: url.hostname,
      port: url.port || 1337,
      path: url.pathname + url.search,
      method: method,
      headers: headers
    };

    const req = http.request(options, (res) => {
      let data = '';
      
      // Capture session ID from response header
      if (res.headers['mcp-session-id']) {
        sessionId = res.headers['mcp-session-id'];
      }

      res.on('data', (chunk) => {
        data += chunk.toString();
      });

      res.on('end', () => {
        resolve({
          statusCode: res.statusCode,
          headers: res.headers,
          body: data
        });
      });
    });

    req.on('error', (error) => {
      reject(error);
    });

    if (body) {
      req.write(body);
    }

    req.end();
  });
}

/**
 * Initialize MCP session
 */
async function initializeSession() {
  try {
    const response = await makeRequest('POST', '', JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: {
        protocolVersion: '2024-11-05',
        capabilities: {},
        clientInfo: {
          name: 'mcp-proxy',
          version: '1.0.0'
        }
      }
    }));
    
    if (response.statusCode === 200 || response.statusCode === 201) {
      return true;
    } else {
      console.error(`Failed to initialize session: ${response.statusCode}`, response.body);
      return false;
    }
  } catch (error) {
    console.error('Error initializing session:', error.message);
    return false;
  }
}

/**
 * Handle MCP messages from stdin
 */
async function handleMcpMessage(message) {
  try {
    const jsonMessage = JSON.parse(message);
    
    // Forward the message to Strapi MCP endpoint
    const response = await makeRequest('POST', '', JSON.stringify(jsonMessage));
    
    if (response.statusCode === 200) {
      // Return the response to stdout
      return response.body;
    } else if (response.statusCode === 404 && response.body.includes('session')) {
      // Session expired, reinitialize
      const initialized = await initializeSession();
      if (initialized) {
        // Retry the request
        const retryResponse = await makeRequest('POST', '', JSON.stringify(jsonMessage));
        return retryResponse.body;
      }
    }
    
    // Return error response
    return JSON.stringify({
      jsonrpc: '2.0',
      id: jsonMessage.id || null,
      error: {
        code: -32603,
        message: `HTTP ${response.statusCode}: ${response.body}`
      }
    });
  } catch (error) {
    return JSON.stringify({
      jsonrpc: '2.0',
      id: null,
      error: {
        code: -32700,
        message: `Parse error: ${error.message}`
      }
    });
  }
}

/**
 * Main function
 */
async function main() {
  // Initialize session first
  const initialized = await initializeSession();
  
  if (!initialized) {
    console.error('Failed to initialize MCP session with Strapi');
    process.exit(1);
  }

  // Set up stdin/stdout for MCP protocol
  process.stdin.setEncoding('utf8');
  
  let buffer = '';
  
  process.stdin.on('data', async (chunk) => {
    buffer += chunk;
    
    // Process complete JSON-RPC messages (separated by newlines)
    const lines = buffer.split('\n');
    buffer = lines.pop() || ''; // Keep incomplete line in buffer
    
    for (const line of lines) {
      const trimmedLine = line.trim();
      if (trimmedLine) {
        const response = await handleMcpMessage(trimmedLine);
        process.stdout.write(response + '\n');
      }
    }
  });

  process.stdin.on('end', () => {
    process.exit(0);
  });

  // Handle termination signals
  process.on('SIGINT', () => {
    process.exit(0);
  });
  
  process.on('SIGTERM', () => {
    process.exit(0);
  });
}

// Run the proxy
main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
