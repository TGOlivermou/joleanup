import{index,integer,real,sqliteTable,text,uniqueIndex,primaryKey,foreignKey}from"drizzle-orm/sqlite-core";
export const hubProducts=sqliteTable("hub_products",{id:text("id").primaryKey(),source:text("source").notNull(),sourceProductId:text("source_product_id").notNull(),slug:text("slug").notNull(),name:text("name").notNull(),image:text("image"),price:real("price").notNull().default(0),status:text("status").notNull().default("active"),sourceUpdatedAt:text("source_updated_at"),syncedAt:text("synced_at").notNull()},t=>[uniqueIndex("uq_hub_products_source_id").on(t.source,t.sourceProductId),index("idx_hub_products_source_status").on(t.source,t.status)]);
export const hubVariants=sqliteTable("hub_variants",{id:text("id").primaryKey(),productId:text("product_id").notNull().references(()=>hubProducts.id),sku:text("sku").notNull(),color:text("color").notNull(),size:text("size").notNull(),stock:integer("stock").notNull().default(0),syncedAt:text("synced_at").notNull()},t=>[uniqueIndex("uq_hub_variants_sku").on(t.sku),index("idx_hub_variants_product").on(t.productId)]);
export const hubSyncRuns=sqliteTable("hub_sync_runs",{id:text("id").primaryKey(),source:text("source").notNull(),status:text("status").notNull(),productsReceived:integer("products_received").notNull().default(0),variantsReceived:integer("variants_received").notNull().default(0),message:text("message"),startedAt:text("started_at").notNull(),completedAt:text("completed_at"),actorId:text("actor_id").notNull()},t=>[index("idx_hub_sync_runs_source_started").on(t.source,t.startedAt)]);
export const hubOrders=sqliteTable("hub_orders",{id:text("id").primaryKey(),source:text("source").notNull(),externalId:text("external_id").notNull(),status:text("status").notNull(),customerJson:text("customer_json").notNull().default("{}"),itemsJson:text("items_json").notNull().default("[]"),shippingJson:text("shipping_json").notNull().default("{}"),fiscalStatus:text("fiscal_status").notNull().default("pending"),labelStatus:text("label_status").notNull().default("pending"),createdAt:text("created_at").notNull(),updatedAt:text("updated_at").notNull()},t=>[uniqueIndex("uq_hub_orders_source_external").on(t.source,t.externalId),index("idx_hub_orders_status").on(t.status)]);

export const shopeeOAuthAttempts=sqliteTable('shopee_oauth_attempts',{
 companyId:text('company_id'),stateHash:text('state_hash').primaryKey(),actorId:text('actor_id').notNull(),expiresAt:integer('expires_at').notNull(),consumedAt:integer('consumed_at')
});
export const shopeeConnections=sqliteTable('shopee_connections',{
 id:text('id').primaryKey(),companyId:text('company_id').references(()=>companies.id),actorId:text('actor_id').notNull(),environment:text('environment').notNull(),partnerId:integer('partner_id').notNull(),shopId:integer('shop_id').notNull(),tokensCiphertext:text('tokens_ciphertext').notNull(),accessExpiresAt:integer('access_expires_at').notNull(),updatedAt:text('updated_at').notNull()
},t=>[uniqueIndex('uq_shopee_actor_environment_shop').on(t.actorId,t.environment,t.shopId)]);
export const shopeeCredentials=sqliteTable('shopee_credentials',{
 actorId:text('actor_id').notNull(),environment:text('environment').notNull(),partnerId:integer('partner_id').notNull(),keyCiphertext:text('key_ciphertext').notNull(),updatedAt:text('updated_at').notNull()
},t=>[uniqueIndex('uq_shopee_credentials_actor_environment').on(t.actorId,t.environment)]);
export const shopeeShopProfiles=sqliteTable('shopee_shop_profiles',{
 connectionId:text('connection_id').primaryKey().references(()=>shopeeConnections.id),
 shopName:text('shop_name').notNull(),region:text('region'),shopStatus:text('shop_status'),syncedAt:text('synced_at').notNull()
});
export const shopeeProducts=sqliteTable('shopee_products',{
 connectionId:text('connection_id').notNull().references(()=>shopeeConnections.id),itemId:integer('item_id').notNull(),name:text('name').notNull(),sku:text('sku'),status:text('status'),currency:text('currency'),priceMin:real('price_min'),priceMax:real('price_max'),totalStock:integer('total_stock'),hasModels:integer('has_models',{mode:'boolean'}).notNull(),syncedAt:text('synced_at').notNull()
},t=>[primaryKey({columns:[t.connectionId,t.itemId]})]);
export const shopeeProductImports=sqliteTable('shopee_product_imports',{
 connectionId:text('connection_id').primaryKey().references(()=>shopeeConnections.id),nextOffset:integer('next_offset').notNull().default(0),hasNext:integer('has_next',{mode:'boolean'}).notNull().default(false),totalReported:integer('total_reported'),importedInRun:integer('imported_in_run').notNull().default(0),syncedAt:text('synced_at'),lockUntil:integer('lock_until').notNull().default(0)
});
export const shopeeModels=sqliteTable('shopee_models',{
 connectionId:text('connection_id').notNull(),itemId:integer('item_id').notNull(),modelId:integer('model_id').notNull(),label:text('label').notNull(),sku:text('sku'),status:text('status'),currency:text('currency'),priceMin:real('price_min'),priceMax:real('price_max'),availableStock:integer('available_stock'),syncedAt:text('synced_at').notNull()
},t=>[primaryKey({columns:[t.connectionId,t.itemId,t.modelId]}),foreignKey({columns:[t.connectionId,t.itemId],foreignColumns:[shopeeProducts.connectionId,shopeeProducts.itemId]})]);
export const shopeeModelSyncs=sqliteTable('shopee_model_syncs',{
 connectionId:text('connection_id').notNull(),itemId:integer('item_id').notNull(),syncedAt:text('synced_at'),lockUntil:integer('lock_until').notNull().default(0)
},t=>[primaryKey({columns:[t.connectionId,t.itemId]}),foreignKey({columns:[t.connectionId,t.itemId],foreignColumns:[shopeeProducts.connectionId,shopeeProducts.itemId]})]);
export const shopeeProductDrafts=sqliteTable('shopee_product_drafts',{
 connectionId:text('connection_id').notNull(),itemId:integer('item_id').notNull(),modelId:integer('model_id').notNull().default(0),name:text('name'),sku:text('sku'),price:real('price'),stock:integer('stock'),sourceSyncedAt:text('source_synced_at').notNull(),updatedAt:text('updated_at').notNull()
},t=>[primaryKey({columns:[t.connectionId,t.itemId,t.modelId]}),foreignKey({columns:[t.connectionId,t.itemId],foreignColumns:[shopeeProducts.connectionId,shopeeProducts.itemId]})]);
export const shopeeTokenRefreshes=sqliteTable('shopee_token_refreshes',{
 connectionId:text('connection_id').primaryKey().references(()=>shopeeConnections.id),lockUntil:integer('lock_until').notNull().default(0),leaseId:text('lease_id'),lastRefreshedAt:text('last_refreshed_at')
});
export const shopeeOrders=sqliteTable('shopee_orders',{
 connectionId:text('connection_id').notNull().references(()=>shopeeConnections.id),orderSn:text('order_sn').notNull(),status:text('status').notNull(),currency:text('currency'),totalAmount:real('total_amount'),createTime:integer('create_time').notNull(),updateTime:integer('update_time').notNull(),syncedAt:text('synced_at').notNull()
},t=>[primaryKey({columns:[t.connectionId,t.orderSn]})]);
export const shopeeOrderItems=sqliteTable('shopee_order_items',{
 connectionId:text('connection_id').notNull(),orderSn:text('order_sn').notNull(),line:integer('line').notNull(),itemId:integer('item_id').notNull(),modelId:integer('model_id').notNull(),name:text('name').notNull(),sku:text('sku'),modelName:text('model_name'),quantity:integer('quantity').notNull(),unitPrice:real('unit_price'),imageUrl:text('image_url')
},t=>[primaryKey({columns:[t.connectionId,t.orderSn,t.line]}),foreignKey({columns:[t.connectionId,t.orderSn],foreignColumns:[shopeeOrders.connectionId,shopeeOrders.orderSn]})]);
export const shopeeOrderImports=sqliteTable('shopee_order_imports',{
 connectionId:text('connection_id').primaryKey().references(()=>shopeeConnections.id),timeFrom:integer('time_from').notNull().default(0),timeTo:integer('time_to').notNull().default(0),cursor:text('cursor').notNull().default(''),hasNext:integer('has_next',{mode:'boolean'}).notNull().default(false),importedInRun:integer('imported_in_run').notNull().default(0),syncedAt:text('synced_at'),lockUntil:integer('lock_until').notNull().default(0),leaseId:text('lease_id')
});
export const companies=sqliteTable('companies',{
 id:text('id').primaryKey(),actorId:text('actor_id').notNull(),name:text('name').notNull(),cnpj:text('cnpj'),activity:text('activity').notNull(),createdAt:text('created_at').notNull(),updatedAt:text('updated_at').notNull()
},t=>[index('idx_companies_actor').on(t.actorId),uniqueIndex('uq_companies_actor_cnpj').on(t.actorId,t.cnpj)]);
export const shopeePushEvents=sqliteTable('shopee_push_events',{
 id:text('id').primaryKey(),connectionId:text('connection_id').notNull().references(()=>shopeeConnections.id),orderSn:text('order_sn').notNull(),status:text('status').notNull(),eventTime:integer('event_time').notNull(),receivedAt:text('received_at').notNull(),result:text('result').notNull().default('received')
},t=>[index('idx_shopee_push_connection_time').on(t.connectionId,t.eventTime)]);
export const shopeeShippingDocuments=sqliteTable('shopee_shipping_documents',{
 connectionId:text('connection_id').notNull(),orderSn:text('order_sn').notNull(),packageNumber:text('package_number').notNull().default(''),documentType:text('document_type'),status:text('status').notNull().default('NEW'),errorCode:text('error_code'),updatedAt:text('updated_at').notNull(),downloadedAt:text('downloaded_at'),printedAt:text('printed_at')
},t=>[primaryKey({columns:[t.connectionId,t.orderSn,t.packageNumber]}),foreignKey({columns:[t.connectionId,t.orderSn],foreignColumns:[shopeeOrders.connectionId,shopeeOrders.orderSn]})]);
export const shopeeLabelOperations=sqliteTable('shopee_label_operations',{
 connectionId:text('connection_id').notNull(),orderSn:text('order_sn').notNull(),lockUntil:integer('lock_until').notNull().default(0),leaseId:text('lease_id')
},t=>[primaryKey({columns:[t.connectionId,t.orderSn]}),foreignKey({columns:[t.connectionId,t.orderSn],foreignColumns:[shopeeOrders.connectionId,shopeeOrders.orderSn]})]);
export const shopeeOrderWorkflows=sqliteTable('shopee_order_workflows',{
 connectionId:text('connection_id').notNull(),orderSn:text('order_sn').notNull(),stage:text('stage').notNull().default('received'),fiscalStatus:text('fiscal_status').notNull().default('pending'),shippingStatus:text('shipping_status').notNull().default('pending'),updatedAt:text('updated_at').notNull()
},t=>[primaryKey({columns:[t.connectionId,t.orderSn]}),foreignKey({columns:[t.connectionId,t.orderSn],foreignColumns:[shopeeOrders.connectionId,shopeeOrders.orderSn]})]);
export const shopeeNotifications=sqliteTable('shopee_notifications',{
 id:text('id').primaryKey(),connectionId:text('connection_id').notNull().references(()=>shopeeConnections.id),code:integer('code').notNull(),entityType:text('entity_type').notNull(),reference:text('reference'),packageNumber:text('package_number'),itemId:integer('item_id'),modelId:integer('model_id'),status:text('status'),eventTime:integer('event_time').notNull(),receivedAt:text('received_at').notNull(),reviewedAt:text('reviewed_at')
},t=>[index('idx_shopee_notifications_connection_time').on(t.connectionId,t.eventTime)]);
export const fiscalCompanyProfiles=sqliteTable('fiscal_company_profiles',{
 companyId:text('company_id').primaryKey().references(()=>companies.id),legalName:text('legal_name').notNull().default(''),stateRegistration:text('state_registration').notNull().default(''),taxRegime:text('tax_regime').notNull().default(''),street:text('street').notNull().default(''),number:text('number').notNull().default(''),complement:text('complement').notNull().default(''),district:text('district').notNull().default(''),city:text('city').notNull().default(''),state:text('state').notNull().default(''),municipalityCode:text('municipality_code').notNull().default(''),postalCode:text('postal_code').notNull().default(''),homologationSeries:text('homologation_series').notNull().default(''),updatedAt:text('updated_at').notNull()
});
export const fiscalProductProfiles=sqliteTable('fiscal_product_profiles',{
 companyId:text('company_id').notNull().references(()=>companies.id),connectionId:text('connection_id').notNull(),itemId:integer('item_id').notNull(),ncm:text('ncm').notNull().default(''),cest:text('cest').notNull().default(''),origin:text('origin').notNull().default(''),unit:text('unit').notNull().default(''),updatedAt:text('updated_at').notNull()
},t=>[primaryKey({columns:[t.companyId,t.connectionId,t.itemId]}),foreignKey({columns:[t.connectionId,t.itemId],foreignColumns:[shopeeProducts.connectionId,shopeeProducts.itemId]})]);
export const companyBranding=sqliteTable('company_branding',{
 companyId:text('company_id').primaryKey().references(()=>companies.id),imageKey:text('image_key'),version:text('version'),updatedAt:text('updated_at'),lockUntil:integer('lock_until').notNull().default(0),leaseId:text('lease_id')
});
export const securityAuditEvents=sqliteTable('security_audit_events',{
 id:text('id').primaryKey(),companyId:text('company_id').notNull().references(()=>companies.id),actorId:text('actor_id').notNull(),action:text('action').notNull(),createdAt:text('created_at').notNull()
},t=>[index('idx_security_audit_company_time').on(t.companyId,t.createdAt)]);
export const operationRateLimits=sqliteTable('operation_rate_limits',{
 id:text('id').primaryKey(),windowStart:integer('window_start').notNull(),count:integer('count').notNull(),expiresAt:integer('expires_at').notNull()
},t=>[index('idx_operation_rate_expiry').on(t.expiresAt)]);
export const fiscalTestSummaries=sqliteTable('fiscal_test_summaries',{
 id:text('id').primaryKey(),companyId:text('company_id').notNull().references(()=>companies.id),keyHash:text('key_hash').notNull(),keyMasked:text('key_masked').notNull(),number:integer('number').notNull(),series:integer('series').notNull(),issuedAt:text('issued_at').notNull(),totalCents:integer('total_cents').notNull(),protocolMasked:text('protocol_masked').notNull(),sourceHash:text('source_hash').notNull(),importedAt:text('imported_at').notNull()
},t=>[uniqueIndex('uq_fiscal_test_company_key').on(t.companyId,t.keyHash),index('idx_fiscal_test_company_time').on(t.companyId,t.importedAt)]);
export const maintenanceRuns=sqliteTable('maintenance_runs',{
 id:text('id').primaryKey(),startedAt:text('started_at').notNull(),completedAt:text('completed_at').notNull(),ordersDeleted:integer('orders_deleted').notNull(),eventsDeleted:integer('events_deleted').notNull(),policyVersion:text('policy_version').notNull()
},t=>[index('idx_maintenance_completed').on(t.completedAt)]);
export const backgroundTasks=sqliteTable('background_tasks',{
 id:text('id').primaryKey(),leaseId:text('lease_id'),lockUntil:integer('lock_until').notNull().default(0),lastStartedAt:text('last_started_at'),lastCompletedAt:text('last_completed_at'),lastStatus:text('last_status'),processed:integer('processed').notNull().default(0),ackPending:integer('ack_pending',{mode:'boolean'}).notNull().default(false)
});
