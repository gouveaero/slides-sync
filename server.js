// slides-sync — relay WebSocket mínimo para sincronizar navegação de decks Slidev
// (estáticos) entre dispositivos. Salas por código; faz broadcast das mensagens
// de um cliente para os demais da MESMA sala. Sem estado persistente, sem auth
// pesada — só repassa { no, clicks } de navegação. Health em /healthz e /.
const http = require('http')
const { WebSocketServer } = require('ws')

const PORT = process.env.PORT || 8080
const rooms = new Map() // room -> Set<ws>

const server = http.createServer((req, res) => {
  if (req.method === 'GET' && (req.url === '/healthz' || req.url === '/' || req.url.startsWith('/?'))) {
    res.writeHead(200, { 'content-type': 'text/plain', 'access-control-allow-origin': '*' })
    res.end('slides-sync ok · rooms=' + rooms.size)
    return
  }
  res.writeHead(404)
  res.end()
})

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 64 * 1024 })

wss.on('connection', (ws, req) => {
  let room = ''
  try {
    const u = new URL(req.url, 'http://x')
    room = (u.searchParams.get('room') || '').slice(0, 64).trim()
  } catch {}
  if (!room) { try { ws.close(1008, 'no room') } catch {} ; return }

  ws.room = room
  ws.isAlive = true
  if (!rooms.has(room)) rooms.set(room, new Set())
  rooms.get(room).add(ws)

  // informa quantos pares há na sala (útil para o cliente exibir "conectado")
  const announce = () => {
    const peers = rooms.get(room)
    if (!peers) return
    const msg = JSON.stringify({ t: 'peers', n: peers.size })
    for (const p of peers) { if (p.readyState === p.OPEN) { try { p.send(msg) } catch {} } }
  }
  announce()

  ws.on('message', (data, isBinary) => {
    const peers = rooms.get(room)
    if (!peers) return
    for (const peer of peers) {
      if (peer !== ws && peer.readyState === peer.OPEN) {
        try { peer.send(data, { binary: isBinary }) } catch {}
      }
    }
  })
  ws.on('pong', () => { ws.isAlive = true })
  ws.on('close', () => {
    const peers = rooms.get(room)
    if (peers) { peers.delete(ws); if (peers.size === 0) rooms.delete(room); else announce() }
  })
  ws.on('error', () => {})
})

// heartbeat — derruba conexões mortas
const hb = setInterval(() => {
  for (const ws of wss.clients) {
    if (ws.isAlive === false) { try { ws.terminate() } catch {} ; continue }
    ws.isAlive = false
    try { ws.ping() } catch {}
  }
}, 30000)
wss.on('close', () => clearInterval(hb))

server.listen(PORT, () => console.log('[slides-sync] relay ouvindo na porta ' + PORT))
