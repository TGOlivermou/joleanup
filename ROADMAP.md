# JoleanUP — prioridades de migração

## Agora: expedição sem mensalidade de HUB

1. Shopee: sincronizar pedidos e tokens em segundo plano.
2. Organizar o envio conforme as opções devolvidas pela própria Shopee.
3. Aguardar e consultar o documento oficial sem exigir recarregamento manual.
4. Baixar e imprimir a etiqueta oficial em 10 × 15 cm.
5. Separar falhas recuperáveis, pendências da transportadora e cancelados.
6. Registrar cada tentativa para evitar etiquetas ou ações duplicadas.
7. Repetir o fluxo por adaptadores para TikTok Shop e Shein.

## Cadastro inteligente de produto

Quando um produto novo ou uma SKU nova entrar no ERP, o assistente poderá sugerir:

- NCM;
- CEST, somente quando aplicável;
- origem da mercadoria;
- unidade comercial;
- CFOP e regras da operação, considerando UF, regime e destino;
- peso e dimensões logísticas quando estiverem ausentes.

Sugestões fiscais nunca serão gravadas como verdade apenas pelo título do anúncio. O sistema deve mostrar a justificativa, a confiança e exigir confirmação do responsável antes da primeira emissão. Depois da confirmação, a classificação pode ser reutilizada por SKU e variações equivalentes.

## Regra de simplicidade

- A etiqueta de transporte não será bloqueada por NCM, CEST ou CFOP quando esses campos não forem exigidos pelo fluxo do marketplace.
- A emissão de NF-e terá sua própria verificação fiscal antes da autorização.
- A interface mostrará apenas a próxima ação necessária: organizar envio, aguardar liberação, gerar, baixar ou imprimir.

## Estrutura futura sem interrupção

- containers separados para interface, API e workers;
- PostgreSQL para dados persistentes;
- Redis para filas, bloqueios e reprocessamento seguro;
- armazenamento externo para XML, DANFE e etiquetas;
- atualização rolling/blue-green com verificação de saúde e reversão;
- workers independentes por marketplace para não interromper pedidos em andamento.

