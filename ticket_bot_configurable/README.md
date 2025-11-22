# Ticket Bot Configurável (SQLite) - Pronto para Railway

Arquivos incluídos:
- index.js          -> Bot principal
- deploy-commands.js-> Registra os comandos slash
- commands.json     -> Definição dos comandos para registro
- package.json
- .env.example

## Instalação local (opcional)
1. Renomeie `.env.example` para `.env` e preencha `TOKEN` e `CLIENT_ID`.
2. `npm install`
3. `npm run deploy` (registra os comandos)
4. `npm start`

## Deploy no Railway (recomendado)
1. Suba este repositório no GitHub.
2. Crie novo projeto no Railway e conecte ao repositório.
3. Adicione as variáveis do ambiente (Environment):
   - TOKEN
   - CLIENT_ID
4. Execute o deploy (Railway instalará dependências e rodará `npm start`).

## Uso
- Use `/painel` para enviar o painel.
- Use os comandos `/set_*`, `/add_departamento`, `/remove_departamento`, `/list_departamentos` para configurar.
- Apenas administradores (ou quem tem Manage Server) podem usar os comandos de configuração.

Transcrições são enviadas ao canal de logs configurado ao fechar tickets.
