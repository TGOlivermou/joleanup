# Estado de segurança e preparação

Este projeto opera com acesso privado ao proprietário e Shopee Sandbox. Não há liberação de emissão fiscal, Shopee em produção ou uso por terceiros. A tela **Segurança e privacidade** consulta o estado da empresa ativa e mantém as pendências abertas.

## Controles implementados

- Identidade nativa da hospedagem e autorização por conta e empresa nas integrações Shopee, cadastros fiscais e logos.
- Verificação de origem nas gravações. Credenciais Shopee criptografadas no servidor com AES-GCM e contexto associado.
- Entrada JSON limitada; upload de logo limitado, convertido no navegador e validado como PNG estático com dimensões, integridade e conteúdo descomprimido conferidos.
- Arquivos de logo privados, separados por empresa. PDF de etiqueta entregue ao navegador sem persistência no ERP.
- Leases por pedido e upload, tentativas limitadas apenas nas consultas de parâmetros. Criação de etiqueta não é repetida automaticamente.
- Limites por conta, empresa e operação: cadastro e fiscal 30/minuto; logo 10/minuto; etiquetas 15/minuto; importações Shopee 10/minuto; catálogo da loja própria 6/minuto. O limite ocorre antes da chamada externa e devolve HTTP 429 com Retry-After. Contadores expirados são removidos durante as próximas operações.
- Auditoria de gravações concluídas de empresa, cadastro fiscal e logo, na mesma transação D1 da alteração. Sem conteúdo de formulário, tokens, certificados, CNPJ, imagens ou dados de comprador no evento. A auditoria não cobre todas as rotas nem recupera histórico anterior à sua ativação.

## Bloqueios antes da produção

1. Emissor fiscal, A1 e regras tributárias por operação, inclusive alterações de layout aplicáveis; validação em homologação de autorização, XML e DANFE.
2. Fluxo logístico e download de etiqueta oficial; o canal de teste retornou indisponibilidade dentro da Shopee.
3. Rotina recorrente completa de retenção e descarte dos dados de compradores, cobrindo caches, exportações e backups. A política definida é até 90 dias, mas a execução completa ainda não está comprovada.
4. Recuperação de dados, observabilidade, alertas e resposta a incidentes com evidências de teste.
5. Revisão da proteção de borda e avaliação independente de segurança. Os limites do aplicativo não comprovam proteção DDoS.

## Antes de equipe ou terceiros

- Isolar o catálogo legado da loja própria por conta e empresa. Atualmente ele é exclusivo da operação privada do proprietário; não está preparado para SaaS.
- Implementar e testar permissões de equipe, revogação e controles entre usuários.
- Conectar consumo de eventos enquanto o ERP estiver fechado; hoje o receptor recebe e armazena, mas o consumo depende do painel.

## Limites da verificação

Testes de validação, migrações, transações, contadores, leases e compilação não substituem teste operacional com SEFAZ/Shopee, avaliação de segurança independente ou ensaio de restauração. Nenhuma conformidade ou prontidão para produção é declarada automaticamente por este painel.

## Privacidade dos cadastros

As consultas gerais de empresas devolvem CNPJ mascarado. CNPJ completo e dados fiscais completos só são carregados por ações explícitas de edição autorizadas no servidor e registradas no histórico. Inscrição estadual e endereço são ocultados na consulta fiscal comum. O nome comercial, a logo, a UF e os campos operacionais necessários permanecem visíveis. Não existe alegação de máscara normativa universal nem de anonimização: o dado original continua necessário para cadastro e futura emissão.

O fluxo inicial usa emissão manual externa no Sebrae; a escolha da integração para emissão automática permanece aberta. Nenhum plano foi contratado e nenhum certificado ou token fiscal é coletado por esta preparação.

## Homologação gratuita inicial

O caminho inicial escolhido é o emissor gratuito do Sebrae com configuração e emissão externas. O JoleanUP lê o XML no navegador e recebe somente um resumo de teste. XML bruto, assinatura, certificado, endereço, telefone, nome e demais dados do comprador não são enviados nessa importação. Os resumos são separados por empresa, têm chave/protocolo mascarados, controle de duplicidade, limite de operações e auditoria transacional.

O resumo aceita apenas ambiente 2, modelo 55 e campos consistentes com o emitente. A presença estrutural de assinatura e protocolo informado não autentica o XML, não equivale a validação XSD completa e não comprova autorização atual da SEFAZ. Todos os registros mantêm a verificação externa pendente. O XML original e o DANFE devem permanecer no arquivo do contribuinte/emissor; o JoleanUP ainda não fornece arquivo fiscal completo.

## Comprovante de CNPJ

PDFs originais com texto (até 2 MB e 5 páginas) são processados por PDF.js e worker hospedado no próprio Site, no navegador. O arquivo, texto integral, e-mail, telefone e quadro societário não são enviados ao servidor nem armazenados. A prévia mantém CNPJ mascarado e oculta endereço completo. Aplicar preenche um rascunho para revisão; somente o salvamento explícito usa as rotas existentes, com validação, escopo por empresa e auditoria. Importação fiscal exige correspondência ao CNPJ cadastrado, preserva campos não extraídos e não infere IE, CRT, código IBGE ou série. Leitura não comprova autenticidade ou situação atual da Receita e não inclui OCR. Nenhum arquivo é guardado em localStorage.

O endpoint de homologação Sebrae documentado retornou 404 na revisão. O botão principal aponta para orientações oficiais, sem encaminhar testes para produção. Disponibilidade externa e teste real com A1 continuam pendentes.

## CCMEI e consulta cadastral

Leitura local aceita CCMEI e identifica CNPJ e campos empresariais selecionados. Após escolher o documento, ou usar o botão de consulta manual, envia somente CNPJ à rota autenticada POST /api/companies/registry. O backend consulta endereço fixo HTTPS da BrasilAPI, sem redirecionamento, com timeout de 12 segundos e resposta limitada a 128 KB. A operação limita consultas por usuário/empresa a seis por minuto. O provedor recebe CNPJ; PDF, CPF, assinatura, quadro societário e certificado não são enviados. O retorno selecionado descarta sócios, CPF, contatos e outros campos excedentes antes de responder ao navegador e não grava o cadastro automaticamente. A consulta é externa, sem garantia de atualidade nem prova de autenticidade do documento. CNPJ alfanumérico não é consultado neste endpoint; leitura local e preenchimento manual permanecem disponíveis. Não há logs de payload ou cache cadastral na aplicação.

## Impressão assistida de etiquetas

O botão por pacote encadeia prepare, até cinco consultas com espera progressiva e download oficial apenas após READY. Não repete criação após timeout e não organiza coleta/envio automaticamente. A janela é aberta antes de solicitar a Shopee para detectar bloqueio de popup. PDF.js já instalado renderiza o PDF oficial em memória no navegador, preservando dimensões em pontos; a impressão oferece botão manual e tenta abrir o diálogo padrão. PDFs limitados a 10 MB, renderização até 10 páginas e 60 milhões de pixels. PDFs e imagens não são persistidos pela aplicação. Falha de renderização oferece download do original. Confirmação de impressão permanece explícita após o usuário efetivamente imprimir, sem inferir sucesso pelo diálogo do navegador. O Sandbox e pacotes não liberados pela Shopee continuam podendo bloquear a geração. Não houve validação física em impressora nem primeiro PDF real liberado nesta alteração.

## Manutenção operacional

Uma rotina de serviço no Site privado remove pedidos Shopee, itens, pacotes e registros operacionais associados por criação, com janela ativa de 59 dias. Eventos usam janela de 59 dias. A exclusão de filhos e pais acontece na mesma transação D1; contagens sem identificadores são registradas por execução. Limites por lote evitam execução ilimitada. A janela conservadora deixa margem ao histórico do provedor, sem comprovar descarte irrecuperável. Agendamento deve ser verificado por chamada de serviço e leitura do resultado. Base legada, receptor separado, logs, backups reais e recuperação D1/R2 seguem pendentes; detalhes em RECOVERY.md. Ensaio de restauração SQLite sintético não é ensaio real da hospedagem.

## Eventos sem painel aberto

POST /api/system/events permite a automação de serviço no Site owner-private consumir a fila autenticada existente. O mesmo processamento é reutilizado pela consulta do painel. Escopo fixo às conexões Sandbox da empresa principal; shop IDs ambíguos são rejeitados. Leases de 120 segundos evitam concorrência do job; IDs existentes tornam reaplicação segura, e ACK ocorre depois da persistência. Registros antigos fora da janela de 59 dias são reconhecidos sem serem novamente armazenados. Resultado sem payloads é registrado em background_tasks. A política de acesso depende do serviço nativo Sites no Site privado e precisa ser revista antes de qualquer abertura do público. Produto, estoque e preço são notificações selecionadas, não sincronização automática completa; pedidos desconhecidos ficam aguardando importação. Não há mudança para produção, coleta física ou emissão fiscal.
