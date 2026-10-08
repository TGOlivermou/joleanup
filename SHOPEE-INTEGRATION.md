# JoleanUP Shopee backend — phase 1

Implemented: authenticated server status, same-origin authorization POST, 10-minute single-use hashed OAuth state bound to authenticated user, Sandbox authorization redirect, server token exchange with HMAC-SHA256, AES-256-GCM token encryption with owner/environment/shop authenticated context, normalized D1 connections, no token responses or application logs.

Callback: https://joleanup.tgolivermou.chatgpt.site/api/integrations/shopee/callback
Redirect domain: joleanup.tgolivermou.chatgpt.site

Runtime secrets: SHOPEE_PARTNER_KEY (Test Partner Key), SHOPEE_TOKEN_ENCRYPTION_KEY (64 hex characters; retain securely for decryption). Partner ID defaults to 1246904. No secret belongs in source, browser local storage, or chat. Changing the encryption key requires a token migration or reauthorization.

Status: cryptography tested locally; build verification recorded in deployment workflow. Shopee authorization/token exchange has NOT been verified: partner key absent. Official API reference could not be fetched (403); validate current authorization URL and API host in the registered app console before first connection. Implemented endpoints follow Shopee v2 public token protocol and seller authorization flow.

Private Site authentication remains enforced. Callback must return to the same logged-in browser. Validate that the platform gate preserves callback query parameters. No public webhook endpoint is enabled. Never make the entire ERP public to bypass this restriction.

Go-Live prerequisites: compatible public callback/webhook ingress where required, stable outbound IP for Shopee whitelist, credential setup, Sandbox end-to-end validation. Workers hosting does not provide this project a dedicated egress IP. A separate backend or private HTTP service with fixed egress may be needed.

Not implemented in this phase: refresh scheduler, shop/order/product sync, webhook processing, labels, fiscal integration, production authorization. Migration files are immutable after deployment. No claims of Shopee approval, penetration testing, or project-level cloud certification are made.

## Phase 1 update: private credential entry

The authenticated `/integrations/shopee` page now accepts the Test API Partner Key via password input and a same-origin JSON POST to `/api/integrations/shopee/credentials`. The server caps request bodies at 4096 bytes and validates the value before encryption. The key is encrypted with AES-256-GCM and stored in `shopee_credentials` under the authenticated user and Sandbox environment; AAD binds purpose, user, environment and Partner ID. The master remains a native hosting secret. Native runtime Partner Key is an optional fallback; a user-saved key takes precedence. No key is returned by status or save endpoints or persisted in browser storage. Input is cleared after request completion. Updating a key invalidates that user's outstanding OAuth attempts.

The previously documented native-only Partner Key setup is superseded by this explicitly requested encrypted credential entry flow. UI shows storage status, not verification by Shopee. Validation: TypeScript, framework build, five cryptography/input tests. Browser QA was unavailable. Live authorization remains unverified until the owner saves the test key and completes Sandbox authorization.

## Sandbox authorization hostname correction

The previous BR-specific `open.test-stable.shopee.com.br` hostname failed with NXDOMAIN in the owner browser. The seller authorization URL now uses `https://open.sandbox.test-stable.shopee.com/auth`, the official Sandbox portal hostname indexed publicly. Existing partner_id, seller auth_type, redirect_uri, response_type and single-use state are preserved. No credentials were changed. Full external login and callback validation remains pending; the research environment cannot access the auth page.

## Safe token-exchange diagnostic

Failed callback responses now include upstream HTTP status, stage, response format and booleans indicating required token fields. Only allowlisted error identifiers are shown. Upstream messages, raw bodies, authorization codes, signatures, request URLs and token values are never included in this diagnostic. Unknown error values are replaced with a redacted marker. Actual failure cause is still pending a new authorization attempt.
# Sandbox token endpoint investigation

The token exchange now targets `https://openplatform.sandbox.test-stable.shopee.sg/api/v2/auth/token/get` instead of the legacy partner test host. Authorization continues to use the working Sandbox authorization page. HMAC still signs partner ID + API path + Unix timestamp using the stored Partner Key. Existing credentials are retained. Local signing and build checks cannot confirm acceptance by Shopee; a fresh authorization is required to validate this endpoint hypothesis after the previous `error_sign` response.
# Basic Sandbox shop synchronization

Owner-confirmed successful authorization after the Sandbox token endpoint change. Added an authenticated, same-origin POST shop query using GET `/api/v2/shop/get_shop_info`. Shop requests sign partner ID + API path + timestamp + access token + shop ID. Connections are selected by actor, Sandbox environment and shop ID; tokens remain encrypted and are decrypted only in server memory. Expired tokens are blocked pending the separate renewal implementation. Only shop name, region, status and synchronization time are persisted in the new connection-linked profile table; raw API payloads and buyer data are not stored. The page offers manual synchronization and shows the last successful profile. Failures preserve the previous profile. Local tests validate signatures, response filtering and malformed responses; an authenticated Sandbox query remains to be validated by the owner after publication.

Shop query failure investigation: owner reports failure while the connection remains authorized. Worker logs confirm HTTP 502 but do not identify the caught failure. Added safe stage/reason diagnostics, HTTP status when known, and boolean response-shape checks on validation failure. No raw errors, upstream payloads, URLs, tokens or secrets are logged or returned. The UI now displays stage and reason; the root cause remains unconfirmed pending a fresh query.

The next reported failure is `shop_request/request_failed`. Replaced redirect:error with manual redirect handling restricted to the original HTTPS origin and API path, preserving signed parameters and limiting hops. External redirects remain blocked. Added allowlisted DNS/TLS/network/timeout/redirect classifications and separate signing stage. This is a transport hypothesis, not a confirmed root-cause fix. Four transport tests verify credential boundaries, signed query preservation, loop limits and exception redaction.
# Sandbox product catalog import

Owner confirmed the basic shop query succeeds. Added read-only import of NORMAL products through `/api/v2/product/get_item_list` and `/api/v2/product/get_item_base_info`, in pages of 20. The server holds the continuation cursor and saves each validated page atomically with its checkpoint. A short connection-specific lease prevents concurrent imports, with a small cooldown. Repeated pages upsert on connection ID and item ID; data from different shops/users remains separated. Restarting a read preserves previously imported records; this first version does not reconcile deletions or inactive listings. Only selected catalog fields are stored; missing stock/price information stays null and is displayed as unknown. Detailed model/color/size inventory is not yet imported. Authenticated catalog browsing is paginated and never returns encrypted or decrypted credentials. UI supports import, continuation, restart and saved-catalog pagination. Sandbox end-to-end import remains pending owner validation after publication. Orders, refresh, push and fiscal operations remain pending.

Product-list investigation: initial Sandbox import reached list validation and returned unexpected_response. The parser now recognizes explicitly empty total_count=0 responses with omitted/null item arrays and absent end-of-pagination flags; contradictory or unknown responses still fail. Added allowlisted field-shape diagnostics (types, booleans and item count only) and specific parser failure codes. Empty-catalog handling is a hypothesis awaiting owner verification, not a confirmed diagnosis.

Owner validated import of the Sandbox Regata test product. Added owner-scoped read-only get_model_list import, selected per saved product. Model rows reference the compound product key (connection/item), and model IDs are unique within that product and connection. Tier indices map to the exact API dimension/option labels; no color/size inference is performed. Snapshots are replaced atomically only after validating the complete response; previous rows remain on API/validation failures. A per-product lease prevents simultaneous refreshes. Selected SKU, status, current prices/currency and available stock are stored; unknown values remain null. UI displays saved model rows and offers manual query/refresh; simple products explain how to add Sandbox variations and reimport metadata. End-to-end model validation remains pending a real Sandbox variant product. Orders and automatic refresh remain pending.

Owner validated 16 Sandbox variations and requested an organized/editable Shopee active-products module. Added real catalog access under the ERP Products menu, owner-scoped active filtering, server-side name/SKU/ID search, name/SKU/recent sorting, and deterministic color plus clothing-size order for variations. Product and model editors save selected local drafts (name/base SKU; model SKU/price/available stock; simple-product price/stock) in a product-linked table. Imported snapshots remain separate; drafts survive refreshes and show a review marker when source timestamps change. Updates use draft revision checks and reject stale source views; the editor supports discarding a saved local draft. All credentials and ownership checks remain server-side. No outbound Shopee update APIs are implemented or called by draft saving; publishing edits to Shopee is a separate pending feature. Local tests cover natural variation order and invalid draft values; migrations were checked for ownership isolation, revision conflicts and draft retention during model replacement. Hosted UI verification remains owner validation.


## Renovação e pedidos no Sandbox

O servidor renova tokens durante as consultas de loja, produtos, variações e pedidos quando faltam até dois minutos para expirar. Não há tarefa periódica em segundo plano. A rota autenticada POST `/api/integrations/shopee/refresh` permite validar a renovação manualmente sem devolver tokens ao navegador. Um lease por conexão impede renovações simultâneas; comparação do ciphertext evita sobrescrever uma autorização OAuth mais recente. Ambos os tokens retornados são validados e criptografados antes da atualização. Falhas preservam a conexão anterior e retornam somente diagnósticos selecionados.

A tela Todos os pedidos consulta registros próprios importados. A importação usa uma janela fixa dos últimos sete dias por execução, páginas de até vinte pedidos e cursor persistido. A página completa é validada antes de gravar pedidos, itens e checkpoint em uma transação D1. Não são armazenados payloads brutos, nomes de compradores, telefones, endereços ou observações livres. São salvos identificador, status, moeda, valor, datas e dados dos itens selecionados. Consultas e importações exigem autenticação; mutações também validam origem. Uma página vazia explícita conclui uma importação sem apagar pedidos salvos.

Validação em Shopee real ainda exige uma renovação e um pedido da loja Sandbox. Produção, envio de rascunhos de produtos, webhooks, documentos logísticos e emissão fiscal permanecem pendentes.


## Empresas e escopo ativo

O cadastro de empresas é persistido em D1 e vinculado ao usuário autenticado. Nome, atividade e CNPJ opcional (formato numérico e dígitos verificadores) podem ser editados; a validação de dígitos não confirma titularidade ou situação cadastral. A seleção usa cookie HttpOnly/Secure/SameSite=Lax e o servidor valida a propriedade a cada leitura. As conexões legadas são atribuídas à empresa principal do mesmo usuário, preservando os tokens e registros importados. Todas as rotas Shopee de leitura/edição/consulta exigem empresa ativa e usuário, incluindo renovação e OAuth. A tentativa OAuth também guarda a empresa: trocar de empresa durante a autorização exige reiniciar o fluxo.

O aplicativo e chave Shopee existentes continuam exclusivos da empresa principal. Empresas adicionais iniciam vazias e não reutilizam os dados ou a chave dessa integração. A habilitação de conexão própria de outra empresa ainda é pendente. A integração da loja Jolean Modas também fica bloqueada fora da empresa principal. O cadastro cria uma empresa dentro da sessão atual, não um novo login de usuário.

O antigo cadastro demonstrativo não persistia contas e não pode ser recuperado. O cadastro precisa ser repetido uma vez. O seletor fictício de Ateliê Serviços foi retirado. Os indicadores demonstrativos da tela inicial não aparecem em empresas secundárias. A seleção local de A1 foi retirada; upload criptografado e emissão fiscal não estão implementados.


## Correção da navegação de estoque

Estoque usa uma tela dedicada de quantidades importadas de produtos ativos e variações, com paginação e escopo da empresa. Não usa a esteira demonstrativa de pedidos. As quantidades exibidas são da Shopee importada; alterações de rascunho não são tratadas como estoque confirmado. Recarregar lê o banco; consultar a Shopee continua no catálogo e nas variações. O botão Renovar conexão também está na central Marketplaces, com data de validade e mensagem de resultado. A navegação oferece Conexão Shopee como acesso direto à configuração completa.


## Navegação fiscal

Notas fiscais não renderiza mais a esteira demonstrativa de pedidos. Ela exibe a empresa ativa, o CNPJ salvo e o estado real da emissão (não implementada), com acesso às configurações e aos pedidos. Todos os pedidos continua exibindo somente pedidos importados com status da Shopee. A antiga esteira com pedidos fictícios e impressão demonstrativa foi retirada do código do ERP; reservar estoque, emitir notas e preparar etiquetas oficiais ainda exigem implementação no backend.


## Push de status — preparado, ativação externa pendente

Receptor isolado: https://joleanup-shopee-events.tgolivermou.chatgpt.site/webhooks/shopee. O receptor inicia privado. Torná-lo público exige solicitação explícita de mudança de audiência. O ERP continua privado; a Shopee não pode fornecer a autenticação Sites do ERP. O receptor só aceita essa rota e encaminha bytes brutos para uma rota fixa do ERP. O token de serviço e uma chave específica da ponte ficam em segredos nativos do receptor. Não há página, armazenamento ou leitura de dados nesse receptor. O token de serviço permite atravessar a barreira Sites, mas não fornece identidade de usuário. As demais rotas de dados continuam exigindo identidade.

O endpoint interno também exige chave da ponte e verifica HMAC-SHA256 sobre Push URL exata + separador `|` + bytes originais, usando a chave Shopee criptografada da loja Sandbox conectada. O header Shopee esperado é Authorization com hex de 64 caracteres, transportado internamente como X-Shopee-Authorization. Parser, timestamp, tamanho máximo 16 KiB e timeout são validados. Apenas código 3 com status conhecido é aplicado. Dados brutos, compradores e assinaturas não são persistidos. Outros códigos assinados são ignorados com 204.

Eventos são normalizados e identificados por conexão, pedido, status e horário, impedindo reprocessamento. Gravação e atualização do status ocorrem em transação. Só eventos estritamente mais novos mudam o status; conflitos no mesmo horário são marcados para conferência. Pedidos ausentes ficam aguardando importação; não se criam itens a partir do push. GET de histórico exige usuário e empresa ativa, retorna até 25 eventos. Registros de eventos são expurgados após 90 dias durante recepção. O funcionamento com assinatura e formato reais da Shopee permanece pendente de teste após ativação pública do receptor e configuração de Push URL.

A publicação do receptor como público não habilita produção Shopee ou emissão fiscal. O estado de ativação externa é informado por SHOPEE_PUSH_ENABLED. Não definir true antes da mudança de audiência e configuração confirmada.
