#!/bin/bash

# Test MCP Streamable HTTP Initialization
# This script demonstrates the correct way to initialize an MCP session

echo "=== Step 1: Initialize MCP Session ==="
echo "Sending initialize request..."
echo

# Send the MCP initialize request
# IMPORTANT: MCP Streamable HTTP requires both application/json and text/event-stream
response=$(curl -i -X POST http://127.0.0.1:1337/api/mcp/streamable \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{
    "jsonrpc": "2.0",
    "id": 1,
    "method": "initialize",
    "params": {
      "protocolVersion": "2024-11-05",
      "capabilities": {},
      "clientInfo": {
        "name": "test-client",
        "version": "1.0.0"
      }
    }
  }' 2>&1)

echo "$response"
echo
echo "=== Extracting Session ID ==="

# Extract the session ID from the response header
session_id=$(echo "$response" | grep -i "mcp-session-id:" | cut -d' ' -f2 | tr -d '\r\n')

if [ -z "$session_id" ]; then
  echo "❌ ERROR: No session ID found in response"
  echo "This means the MCP plugin didn't initialize properly."
  exit 1
fi

echo "✅ Session ID: $session_id"
echo
echo "=== Step 2: List Available Tools ==="
echo "Using session ID to list tools..."
echo

# Now use the session ID to make a tools/list request
curl -X POST http://127.0.0.1:1337/api/mcp/streamable \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -H "Mcp-Session-Id: $session_id" \
  -d '{
    "jsonrpc": "2.0",
    "id": 2,
    "method": "tools/list",
    "params": {}
  }' | python3 -m json.tool

echo
echo "=== Test Complete ===" 
echo "If you see a list of tools above, the MCP plugin is working correctly!"
