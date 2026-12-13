# Investment Intelligence — preview
Acesse Investimentos > Inteligência após autenticação. A aba usa as posições cadastradas na carteira selecionada e a watchlist privada. Não insira dados financeiros pessoais neste repositório público.
## Teste local
- npm ci
- node --test tests/investment-intelligence.test.mjs
- npm run lint
- npm run dev
- Use projeto Firebase de teste/emulador, com as regras desta branch; não publique regras ou credenciais de produção.
- Configure BRAPI_TOKEN e FINNHUB_TOKEN somente no ambiente do backend, conforme o acesso contratado. BTC usa Binance. Sem acesso, a tela exibe indisponível. Os preços podem ter atraso.
- Adicione e remova um ticker da watchlist; confirme que não altera lançamentos. Verifique que uma conta não lê documentos de outra. Importe um relatório fictício como abaixo e confira histórico, fontes e atualização em outra aba. Teste provedor offline e ticker inválido.
## Relatórios
As automações externas não têm transporte configurado. A primeira versão importa JSON validado manualmente, persistindo sob users/{uid}/investmentReports e acompanhando alterações por snapshot. Nenhum segredo no frontend. Futuramente, o transporte automatizado requer serviço autenticado, validação e autorização por usuário, armazenamento e controle de repetição. Não use GitHub público para publicar relatórios pessoais.
Formato v1 (exemplo fictício, não é análise):
```json
{"version":1,"type":"daily","asOf":"2026-01-01T12:00:00Z","summary":"Exemplo fictício","limitations":"Somente teste, sem dados reais","assets":[{"symbol":"ABCD11","market":"BR","thesis":"Exemplo","pros":"","cons":"","risks":"","invalidation":"","valuation":"","dividends":""}],"sources":[{"title":"Fonte fictícia","url":"https://example.com","date":"2026-01-01"}]}
```
Tipos daily, weekly, monthly. Mercados BR, US, CRYPTO. Não use dados sem fontes; a data é ISO 8601. Limites de 40 ativos, 30 fontes e 200 KB. Importar não representa recomendação nem ordem.
## Limitações desta entrega
Não migra lançamentos locais para Firestore; a aba usa a carteira já selecionada. Não altera o motor legado B3, seus fallbacks ou outras rotas existentes. A nova rota serve exclusivamente dados públicos, com limites básicos em memória; autenticação, quotas distribuídas e revisão de segurança de todo o backend continuam pendentes antes de publicação. O histórico mostra até 30 relatórios recentes. Não há sincronização automática ChatGPT -> Tarflow nem coleta automática de relatórios oficiais pelo backend desta versão. Cotações são consultadas a cada minuto com a aba aberta. Não confundir consulta periódica com dados de bolsa em tempo real.
