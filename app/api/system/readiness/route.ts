import {env} from 'cloudflare:workers';
import {getChatGPTUser} from '@/app/chatgpt-auth';
import {activeCompany} from '@/lib/companies/server';
import {runtimeConfig,json} from '@/lib/shopee/server';
import {maintenanceRuns,backgroundTasks} from '@/db/schema';
import {profilePending} from '@/lib/fiscal/input';
import {getDb} from '@/db';
import {fiscalCompanyProfiles,securityAuditEvents,shopeeConnections,shopeeShippingDocuments} from '@/db/schema';
import {and,eq,desc,count,isNotNull} from 'drizzle-orm';
export async function GET(){
 const user=await getChatGPTUser();if(!user)return json({error:'unauthorized'},401);const company=await activeCompany(user.userId),db=getDb(),scope=and(eq(shopeeConnections.actorId,user.userId),eq(shopeeConnections.companyId,company.id));
 const [profiles,connections,downloads,audit,maintenance,tasks]=await Promise.all([
  db.select().from(fiscalCompanyProfiles).where(eq(fiscalCompanyProfiles.companyId,company.id)).limit(1),
  db.select({value:count()}).from(shopeeConnections).where(and(scope,eq(shopeeConnections.environment,'sandbox'))),
  db.select({value:count()}).from(shopeeShippingDocuments).innerJoin(shopeeConnections,eq(shopeeConnections.id,shopeeShippingDocuments.connectionId)).where(and(scope,eq(shopeeConnections.environment,'sandbox'),isNotNull(shopeeShippingDocuments.downloadedAt))),
  db.select({action:securityAuditEvents.action,createdAt:securityAuditEvents.createdAt}).from(securityAuditEvents).where(and(eq(securityAuditEvents.companyId,company.id),eq(securityAuditEvents.actorId,user.userId))).orderBy(desc(securityAuditEvents.createdAt)).limit(20),
  db.select().from(maintenanceRuns).orderBy(desc(maintenanceRuns.completedAt)).limit(1),
  db.select().from(backgroundTasks).where(eq(backgroundTasks.id,'shopee-sandbox-events')).limit(1)
 ]);
 const fiscalMissing=profilePending(profiles[0]??null,company.cnpj),cryptoConfig=runtimeConfig();
 return json({companyId:company.id,checkedAt:new Date().toISOString(),productionReady:false,emissionEnabled:false,checks:[
  {id:'background_events',title:'Eventos com o ERP fechado',status:tasks[0]?.lastStatus==='success'?'tested':'pending',detail:tasks[0]?.lastCompletedAt?`Última execução de serviço: ${tasks[0].lastCompletedAt}. Resultado: ${tasks[0].lastStatus}; eventos processados: ${tasks[0].processed}. O registro não comprova disponibilidade contínua.`:'Processamento de serviço preparado; aguardando execução e agendamento.'},
  {id:'retention',title:'Limpeza de dados de trabalho',status:maintenance.length?'tested':'pending',detail:maintenance.length?`Última execução registrada: ${maintenance[0].completedAt}. Pedidos: ${maintenance[0].ordersDeleted}; eventos: ${maintenance[0].eventsDeleted}. Janela ativa de 59 dias. Backups e descarte completo ainda precisam de comprovação.`:'Rotina preparada; aguardando primeira execução e agendamento.'},
  {id:'identity',title:'Conta e empresa',status:'active',detail:'Sessão autenticada e empresa ativa conferidas pelo servidor.'},
  {id:'encryption',title:'Criptografia de credenciais Shopee',status:cryptoConfig.masterReady?'configured':'pending',detail:cryptoConfig.masterReady?'Chave de criptografia configurada. Tokens e Partner Key usam AES-GCM no servidor.':'Configuração da chave de criptografia pendente.'},
  {id:'logo',title:'Armazenamento da logo',status:env.BUCKET?'configured':'pending',detail:env.BUCKET?'Armazenamento conectado; leitura e alteração exigem a conta dona da empresa.':'Armazenamento de imagens ainda indisponível.'},
  {id:'audit',title:'Histórico de alterações',status:'active',detail:'Alterações de empresa, cadastro fiscal e logo são registradas junto com a gravação. Sem conteúdo dos formulários ou arquivos.'},
  {id:'limits',title:'Operações repetidas',status:'active',detail:'Limites por conta, empresa e operação nas alterações de cadastro, logos, importações e etiquetas. Não substituem proteção de borda.'},
  {id:'shopee',title:'Shopee Sandbox',status:connections[0].value?'configured':'pending',detail:`${connections[0].value} loja(s) conectada(s) nesta empresa. Produção ainda não habilitada.`},
  {id:'fiscal',title:'Cadastro do emitente',status:fiscalMissing.length?'pending':'filled',detail:fiscalMissing.length?`${fiscalMissing.length} campos pendentes: ${fiscalMissing.join(', ')}.`:'Cadastro preenchido. Enquadramento tributário e credenciamento ainda precisam ser validados.'},
  {id:'label_test',title:'PDF de etiqueta no Sandbox',status:downloads[0].value?'tested':'pending',detail:downloads[0].value?`${downloads[0].value} pacote(s) com download registrado. O fluxo em produção ainda exige validação.`:'Nenhum download oficial registrado. O canal logístico de teste foi reportado como indisponível.'}
 ],blockers:[
  {id:'fiscal_emitter',title:'Conectar emissor e certificado A1',detail:'Importação de resumos externos disponível. O endereço de homologação do Sebrae foi observado retornando 404; primeiro é necessário um emissor de testes disponível. A emissão automática e a confirmação independente seguem pendentes.',priority:1},
  {id:'tax_rules',title:'Completar regras fiscais por operação',detail:'Revisar classificação, CFOP, CSOSN/CST, alíquotas e IBS/CBS conforme o enquadramento. Nenhuma regra será inferida automaticamente.',priority:1},
  {id:'logistics',title:'Validar logística e etiqueta oficial',detail:'Resolver o canal do Sandbox e testar o fluxo completo. Repetir a validação antes de operar uma loja em produção.',priority:1},
  {id:'background_events',title:'Eventos com o ERP fechado',status:tasks[0]?.lastStatus==='success'?'tested':'pending',detail:tasks[0]?.lastCompletedAt?`Última execução de serviço: ${tasks[0].lastCompletedAt}. Resultado: ${tasks[0].lastStatus}; eventos processados: ${tasks[0].processed}. O registro não comprova disponibilidade contínua.`:'Processamento de serviço preparado; aguardando execução e agendamento.'},
  {id:'retention',title:'Comprovar retenção e descarte',detail:'Implantar rotina recorrente, mapear caches, exportações e backups e testar o descarte dos dados de compradores. Limpeza da base operacional preparada com janela de 59 dias; execução recorrente, base legada, logs e histórico de backups precisam de comprovação.',priority:1},
  {id:'recovery',title:'Testar recuperação e observabilidade',detail:'Validar restauração, falhas de integração, alertas e resposta a incidentes antes da operação real.',priority:1},
  {id:'automation',title:'Processar eventos com ERP fechado',detail:'Processador de serviço preparado e histórico de execução disponível. Conferir o agendamento e monitorar falhas; produtos e pedidos desconhecidos ainda exigem importação.',priority:2},
  {id:'access_roles',title:'Preparar acesso de equipe e terceiros',detail:'Papéis, testes de isolamento entre contas e empresas, revisão de segurança e segregação da integração legada da loja própria.',priority:2}
 ],audit});
}
