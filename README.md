# Painel de crédito G8

Aplicação Next.js independente para Solicitações e Gestão CCB, com login administrativo G8Pay e verificação em duas etapas.

## Execução local

Requer Node.js 22 ou superior. A partir desta pasta:

```sh
npm ci
cp .env.example .env.local
npm run dev
```

Abra `http://localhost:3000/login`. O painel usa a API de produção por padrão. Aponte para uma API de teste antes de testar operações de escrita.

| Variável de servidor | Valor e finalidade |
| --- | --- |
| `BANKWHITELABEL_SERVER_URL` | Origem da API administrativa. Padrão `https://g8api.bskpay.com.br`. |
| `PANEL_PUBLIC_ORIGIN` | Origem HTTPS pública do painel, usada pelo backend nos links de recuperação. Configure em produção. |
| `BANKWHITELABEL_DOCUMENT_ORIGINS` | Lista opcional de origens HTTPS exatas e confiáveis para prévia de arquivos assinados, separadas por vírgula. Somente a origem da API recebe o cookie. |


## Build e hospedagem

O [painel publicado](https://painel-ccb-operacional.phmarkessz7.chatgpt.site/login) abre o login G8Pay com acesso público.

```sh
npm run typecheck
npm run build
npm start
```

Publique esta pasta como um serviço Node.js separado. Em DigitalOcean App Platform, use a raiz do repositório como diretório de origem, `npm run build` como comando de build, `npm start` como comando de execução e a porta 3000. Configure as variáveis no ambiente de execução e disponibilize a entrada HTTPS pública sem autenticação da hospedagem. A aplicação exige o cookie administrativo nas rotas de crédito e aplica as permissões da API G8 às consultas e operações.

Após publicar, rode `npm run test:public -- https://SEU-DOMINIO` para conferir o login público e os redirecionamentos anônimos das listagens e dos detalhes.

## Teste com API simulada

Após o build, execute `npm run test:smoke`. O teste inicia uma API e uma instância do painel em portas locais, usa credenciais fictícias e exercita os contratos sem conectar à produção.
