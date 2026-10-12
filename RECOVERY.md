# Recuperação e retenção — JoleanUP

Status: limpeza operacional preparada; ensaio SQLite sintético disponível. Restauração real D1/R2 e política do histórico do provedor ainda não comprovadas. Não declarar produção pronta.

## Dados

- Pedidos Shopee, itens, identificadores de pacote/impressão e eventos: janela ativa conservadora de 59 dias, por criação/evento; cada execução remove até 100 pedidos e 1.000 eventos de cada tabela, com filhos excluídos antes dos pais, em transação.
- Tokens e credenciais: criptografados; não entram no relatório de manutenção e não são removidos pela política de pedidos.
- Comprovantes PDF e etiquetas: não são armazenados pelo ERP; arquivos baixados no dispositivo são responsabilidade do usuário.
- Dados fiscais do emitente e resumos de homologação: política distinta de cadastro/documentos; não são excluídos como dados do comprador.
- Base legada hub_orders, receptor Shopee separado, logs, cache, histórico D1 e cópias externas: ainda precisam de verificação e escopo próprio. Não atribuir descarte completo à rotina atual.

## Manutenção hospedada

POST /api/system/maintenance, sem corpo, cabeçalho X-Jolean-Maintenance: retention-v1. Só utilizar no Site owner-private. Autenticação de automações pelo serviço nativo Sites; o token deve ser obtido por get_site e enviado exclusivamente ao próprio Site em OAI-Sites-Authorization. Endpoint fixo não aceita SQL, empresa ou identificadores arbitrários. Retorna apenas contagens e data, sem dados pessoais. É obrigatório rever a autorização antes de mudar o público do Site. Rotina não depende do painel aberto depois do agendamento, mas cada ocorrência precisa de acesso de serviço válido. Não guardar o token no agendamento, arquivos ou logs.

## Recuperação real pendente

1. Identificar o banco/conta de hospedagem e confirmar a janela Time Travel efetiva. Cloudflare documenta 7 dias no plano gratuito e até 30 dias no pago; essa informação não confirma o plano desta hospedagem.
2. Obter ponto de recuperação e exportação protegida por ferramenta suportada da hospedagem; nunca publicar credenciais ou dumps.
3. Ensaiar recuperação em ambiente isolado. Time Travel pode sobrescrever o banco original; não executar como ensaio no banco de trabalho.
4. Bloquear tráfego após restauração e executar descarte com o relógio atual antes de disponibilizar os dados restaurados. Conferir integridade, isolamento de empresas, login e tokens sem exibir segredos.
5. Documentar tempo de recuperação, perda possível de dados e tratamento do R2/logos. Não confundir teste local SQLite com restauração D1/R2.

A exclusão SQL não comprova destruição irrecuperável do histórico do provedor. Recuperação e descarte de compradores precisam de avaliação específica, incluindo os termos atuais da Shopee, antes de dados reais.
