# Enigma — primeira fase

Aplicação web de enigmas em uma única página, com validação e progresso controlados pelo servidor.

## Arquitetura

- Um único `index.html` e um único controlador `app.js`.
- O build público gera um HTML, um JavaScript e um CSS.
- Fluxo visual: apresentação → cartas/alvo → código Morse → calendário/triângulo → encerramento.
- Respostas, chave final e hashes nunca são enviados no build público.
- O progresso fica em cookie assinado, `HttpOnly` e `SameSite=Strict`.
- A API rejeita respostas de fases ainda não liberadas.
- URLs antigas retornam `404`; todas as telas existem dentro da mesma aplicação.

## Desenvolvimento

Copie `.env.example` para `.env`, preencha os valores e execute:

```bash
npm install
npm run dev
```

## Produção

```bash
npm run build
npm start
```

Configure no provedor:

- `NODE_ENV=production`
- `SESSION_SECRET` com uma chave longa e aleatória
- `LEVEL_1_ANSWER`
- `LEVEL_2_ANSWER`
- `LEVEL_3_ANSWER`
- `FINAL_KEY`

O projeto inclui `render.yaml` para publicação como Web Service no Render. Não publique apenas `dist/` em hospedagem estática, pois a validação depende do servidor Node.

## Vercel

O projeto também inclui Vercel Functions em `api/` e a configuração `vercel.json`.

No painel da Vercel, abra **Project Settings → Environment Variables** e configure para Production e Preview:

- `SESSION_SECRET`
- `LEVEL_1_ANSWER`
- `LEVEL_2_ANSWER`
- `LEVEL_3_ANSWER`
- `FINAL_KEY`

Depois de salvar as variáveis, faça um novo deploy. Sem esses valores, a API retorna `server_not_configured` e a interface mostra erro de conexão.
