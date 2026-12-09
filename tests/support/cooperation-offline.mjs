import { Socket as TcpSocket } from 'node:net';
import { Socket as UdpSocket } from 'node:dgram';

for (const variable of [
  'OPENAI_API_KEY', 'OPENAI_BASE_URL', 'AZURE_OPENAI_API_KEY', 'AZURE_OPENAI_ENDPOINT',
  'ANTHROPIC_API_KEY', 'GOOGLE_API_KEY', 'GEMINI_API_KEY', 'MISTRAL_API_KEY',
]) {
  delete process.env[variable];
}

function offline() {
  throw Error('研究驗收期間停用對外連線');
}

TcpSocket.prototype.connect = offline;
UdpSocket.prototype.send = offline;
UdpSocket.prototype.connect = offline;
globalThis.fetch = offline;
globalThis.WebSocket = class {
  constructor() { offline(); }
};
