const http = require('http');
const fs = require('fs');
const path = require('path');
const WebSocket = require('ws');

// Create HTTP server
const server = http.createServer((req, res) => {
    // Serve index.html for all requests
    const filePath = path.join(__dirname, 'index.html');
    
    fs.readFile(filePath, (err, content) => {
        if (err) {
            res.writeHead(500);
            res.end('Error loading page');
        } else {
            res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
            res.end(content);
        }
    });
});

// Create WebSocket server
const wss = new WebSocket.Server({ server });

// Store connected users
const users = new Map();

wss.on('connection', (ws) => {
    let userNickname = null;

    ws.on('message', (message) => {
        try {
            const data = JSON.parse(message);

            switch (data.type) {
                case 'join':
                    userNickname = data.nickname;
                    users.set(ws, userNickname);
                    
                    // Broadcast user joined
                    broadcast({
                        type: 'user_joined',
                        nickname: userNickname
                    }, ws);
                    break;

                case 'message':
                    if (userNickname) {
                        // Broadcast message to all clients
                        broadcast({
                            type: 'message',
                            nickname: data.nickname,
                            text: data.text,
                            time: data.time
                        });
                    }
                    break;

                case 'typing':
                    if (userNickname) {
                        // Broadcast typing status to all except sender
                        broadcast({
                            type: 'typing',
                            nickname: data.nickname,
                            isTyping: data.isTyping
                        }, ws);
                    }
                    break;
            }
        } catch (error) {
            console.error('Error parsing message:', error);
        }
    });

    ws.on('close', () => {
        if (userNickname) {
            users.delete(ws);
            
            // Broadcast user left
            broadcast({
                type: 'user_left',
                nickname: userNickname
            });
        }
    });

    ws.on('error', (error) => {
        console.error('WebSocket error:', error);
    });
});

// Broadcast message to all clients
function broadcast(data, excludeWs = null) {
    const message = JSON.stringify(data);
    
    wss.clients.forEach((client) => {
        if (client !== excludeWs && client.readyState === WebSocket.OPEN) {
            client.send(message);
        }
    });
}

// Start server
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
    console.log('Chat is ready! 🎉');
});
