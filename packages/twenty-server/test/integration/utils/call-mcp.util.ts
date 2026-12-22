import request from 'supertest';

type McpCredentials = string | Record<string, string>;

export const callMcp = ({
  method,
  params = {},
  token,
}: {
  method: string;
  params?: Record<string, unknown>;
  token: McpCredentials;
}) =>
  request(`http://localhost:${APP_PORT}`)
    .post('/mcp')
    .set(
      typeof token === 'string' ? { Authorization: `Bearer ${token}` } : token,
    )
    .set('Content-Type', 'application/json')
    .set('Accept', 'application/json, text/event-stream')
    .set('MCP-Protocol-Version', '2026-07-28')
    .set('Mcp-Method', method)
    .set(typeof params.name === 'string' ? { 'Mcp-Name': params.name } : {})
    .send({
      jsonrpc: '2.0',
      id: 1,
      method,
      params: {
        ...params,
        _meta: {
          'io.modelcontextprotocol/protocolVersion': '2026-07-28',
          'io.modelcontextprotocol/clientCapabilities': {},
        },
      },
    });

export const callMcpTool = async ({
  toolName,
  toolArguments = {},
  token,
}: {
  toolName: string;
  toolArguments?: object;
  token: McpCredentials;
}): Promise<{
  content: { type: string; text: string }[];
  structuredContent?: Record<string, unknown>;
  isError: boolean;
}> => {
  const response = await callMcp({
    method: 'tools/call',
    params: { name: toolName, arguments: toolArguments },
    token,
  }).expect(200);

  if (response.body.result === undefined) {
    throw new Error(
      `MCP tools/call returned no result: ${JSON.stringify(response.body)}`,
    );
  }

  return response.body.result;
};
