import { WebSocketServer } from 'ws';

let wss = null;
const clients = new Set();

export function initWebSocketServer(server) {
  wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    if (request.url === '/ws') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    } else {
      socket.destroy();
    }
  });

  wss.on('connection', (ws) => {
    clients.add(ws);
    console.log(`[WebSocket] Client connected. Total active: ${clients.size}`);

    // Send instant welcome message
    ws.send(JSON.stringify({ type: 'welcome', data: 'Connected to OLT Manager Pro WebSocket server' }));

    ws.on('close', () => {
      clients.delete(ws);
      console.log(`[WebSocket] Client disconnected. Total active: ${clients.size}`);
    });

    ws.on('error', (err) => {
      console.error('[WebSocket] Client socket error:', err.message);
      clients.delete(ws);
    });
  });
}

export function broadcastToAll(message) {
  if (!wss) return;
  const payload = JSON.stringify(message);
  for (const client of clients) {
    if (client.readyState === 1) { // OPEN state
      try {
        client.send(payload);
      } catch (err) {
        console.error('[WebSocket] Error sending message to client:', err.message);
      }
    }
  }
}
