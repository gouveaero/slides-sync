# slides-sync

Relay WebSocket mínimo que sincroniza a **navegação** (slide + cliques) de decks
Slidev estáticos entre dispositivos — permite o "modo apresentador no tablet
controlando o PC" mesmo no site publicado (que é estático e não tem backend).

- Salas por código (`?room=XXXX`), faz broadcast das mensagens entre os pares da mesma sala.
- Sem estado persistente, sem banco. Só repassa `{ no, clicks }`.
- Health em `GET /healthz` e `GET /`. WebSocket em `/ws`.

## Rodar local
```bash
npm install
PORT=8787 npm start
# WS: ws://localhost:8787/ws?room=TEST
```

## Produção
Deployado no Coolify em `wss://slides-sync.gabrielgouvea.com.br/ws` (Traefik + TLS wildcard).
O cliente fica no componente `SyncController.vue` da skill `slidev-presentation`.
