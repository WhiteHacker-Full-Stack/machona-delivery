import { createServer } from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';

type ServerType = ReturnType<typeof createServer>;

const subscriptions = new Map<string, Set<WebSocket>>();
const adminSockets = new Set<WebSocket>();

const getOrderChannel = (orderId: string) => `order:${orderId}`;
const getShopChannel = (shopId: string) => `shop:${shopId}`;
const getCourierChannel = (courierId: string) => `courier:${courierId}`;

const safeSend = (socket: WebSocket, payload: unknown) => {
  if (socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify(payload));
  }
};

const subscribe = (channel: string, socket: WebSocket) => {
  if (!subscriptions.has(channel)) {
    subscriptions.set(channel, new Set());
  }

  subscriptions.get(channel)?.add(socket);
};

const unsubscribeSocket = (socket: WebSocket) => {
  subscriptions.forEach((sockets, channel) => {
    sockets.delete(socket);

    if (sockets.size === 0) {
      subscriptions.delete(channel);
    }
  });
};

export const initRealtimeServer = (server: ServerType) => {
  const webSocketServer = new WebSocketServer({
    server,
    path: '/ws',
  });
  const adminWebSocketServer = new WebSocketServer({
    server,
    path: '/admin/realtime',
  });

  webSocketServer.on('connection', (socket) => {
    socket.on('message', (rawMessage) => {
      try {
        const message = JSON.parse(rawMessage.toString()) as {
          type?: string;
          orderId?: string;
          shopId?: string;
          courierId?: string;
        };

        if (message.type === 'subscribe' && message.orderId) {
          subscribe(getOrderChannel(message.orderId), socket);
          safeSend(socket, {
            type: 'subscribed',
            orderId: message.orderId,
          });
          return;
        }

        if (message.type === 'subscribe_shop' && message.shopId) {
          subscribe(getShopChannel(message.shopId), socket);
          safeSend(socket, {
            type: 'shop_subscribed',
            shopId: message.shopId,
          });
          return;
        }

        if (message.type === 'subscribe_courier' && message.courierId) {
          subscribe(getCourierChannel(message.courierId), socket);
          safeSend(socket, {
            type: 'courier_subscribed',
            courierId: message.courierId,
          });
        }
      } catch {
        safeSend(socket, {
          type: 'error',
          message: 'Invalid realtime message format',
        });
      }
    });

    socket.on('close', () => {
      unsubscribeSocket(socket);
    });

    socket.on('error', () => {
      unsubscribeSocket(socket);
    });
  });

  adminWebSocketServer.on('connection', (socket) => {
    adminSockets.add(socket);
    safeSend(socket, {
      type: 'connected',
      channel: 'admin',
    });

    socket.on('close', () => {
      adminSockets.delete(socket);
    });

    socket.on('error', () => {
      adminSockets.delete(socket);
    });
  });
};

export const broadcastOrderUpdate = (orderId: string, payload: unknown) => {
  const sockets = subscriptions.get(getOrderChannel(orderId));

  if (!sockets) {
    return;
  }

  sockets.forEach((socket) => {
    safeSend(socket, {
      type: 'order_update',
      orderId,
      payload,
    });
  });
};

export const broadcastShopUpdate = (shopId: string, payload: unknown) => {
  const sockets = subscriptions.get(getShopChannel(shopId));

  if (!sockets) {
    return;
  }

  sockets.forEach((socket) => {
    safeSend(socket, {
      type: 'shop_update',
      shopId,
      payload,
    });
  });
};

export const broadcastCourierUpdate = (courierId: string, payload: unknown) => {
  const sockets = subscriptions.get(getCourierChannel(courierId));

  if (!sockets) {
    return;
  }

  sockets.forEach((socket) => {
    safeSend(socket, {
      type: 'courier_update',
      courierId,
      payload,
    });
  });
};

export const broadcastAdminRefresh = (payload: unknown) => {
  adminSockets.forEach((socket) => {
    safeSend(socket, {
      type: 'admin_refresh',
      payload,
    });
  });
};
