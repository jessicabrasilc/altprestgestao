import {
  boolean,
  decimal,
  int,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  varchar,
  date,
} from "drizzle-orm/mysql-core";

// ─── Users ───────────────────────────────────────────────────────────────────
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  // Identificador de login próprio (substitui o antigo login via Manus OAuth).
  email: varchar("email", { length: 320 }).notNull().unique(),
  passwordHash: varchar("passwordHash", { length: 255 }).notNull(),
  name: text("name"),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin", "comprador", "estoquista"]).default("user").notNull(),
  buyerName: mysqlEnum("buyerName", ["Kagila", "Virgílio", "Andressa"]),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

// ─── Categories ──────────────────────────────────────────────────────────────
export const categories = mysqlTable("categories", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 120 }).notNull(),
  description: text("description"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Category = typeof categories.$inferSelect;

// ─── Suppliers ───────────────────────────────────────────────────────────────
export const suppliers = mysqlTable("suppliers", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 200 }).notNull(),
  cnpj: varchar("cnpj", { length: 20 }),
  email: varchar("email", { length: 320 }),
  phone: varchar("phone", { length: 30 }),
  address: text("address"),
  contactPerson: varchar("contactPerson", { length: 120 }),
  notes: text("notes"),
  active: boolean("active").default(true).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Supplier = typeof suppliers.$inferSelect;

// ─── Clients ─────────────────────────────────────────────────────────────────
export const clients = mysqlTable("clients", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 200 }).notNull(),
  cnpj: varchar("cnpj", { length: 20 }),
  email: varchar("email", { length: 320 }),
  phone: varchar("phone", { length: 30 }),
  address: text("address"),
  contactPerson: varchar("contactPerson", { length: 120 }),
  notes: text("notes"),
  active: boolean("active").default(true).notNull(),
  isNew: boolean("isNew").default(true).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Client = typeof clients.$inferSelect;

// ─── Products ─────────────────────────────────────────────────────────────────
export const products = mysqlTable("products", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 200 }).notNull(),
  genericName: varchar("genericName", { length: 200 }),
  manufacturer: varchar("manufacturer", { length: 200 }),
  categoryId: int("categoryId").references(() => categories.id),
  sku: varchar("sku", { length: 80 }),
  barcode: varchar("barcode", { length: 80 }),
  unit: varchar("unit", { length: 20 }).default("UN").notNull(),
  minStock: int("minStock").default(0).notNull(),
  currentStock: int("currentStock").default(0).notNull(),
  costPrice: decimal("costPrice", { precision: 12, scale: 2 }),
  salePrice: decimal("salePrice", { precision: 12, scale: 2 }),
  marketAvgPrice: decimal("marketAvgPrice", { precision: 12, scale: 2 }),
  description: text("description"),
  active: boolean("active").default(true).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Product = typeof products.$inferSelect;

// ─── Batches ─────────────────────────────────────────────────────────────────
export const batches = mysqlTable("batches", {
  id: int("id").autoincrement().primaryKey(),
  productId: int("productId").notNull().references(() => products.id),
  batchNumber: varchar("batchNumber", { length: 80 }).notNull(),
  quantity: int("quantity").notNull(),
  manufactureDate: varchar("manufactureDate", { length: 10 }),
  expiryDate: varchar("expiryDate", { length: 10 }).notNull(),
  supplierId: int("supplierId").references(() => suppliers.id),
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Batch = typeof batches.$inferSelect;

// ─── Stock Movements ─────────────────────────────────────────────────────────
export const stockMovements = mysqlTable("stock_movements", {
  id: int("id").autoincrement().primaryKey(),
  productId: int("productId").notNull().references(() => products.id),
  batchId: int("batchId").references(() => batches.id),
  userId: int("userId").references(() => users.id),
  type: mysqlEnum("type", ["in", "out"]).notNull(),
  quantity: int("quantity").notNull(),
  reason: varchar("reason", { length: 200 }),
  reference: varchar("reference", { length: 100 }),
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type StockMovement = typeof stockMovements.$inferSelect;

// ─── Purchase Orders ──────────────────────────────────────────────────────────
export const purchaseOrders = mysqlTable("purchase_orders", {
  id: int("id").autoincrement().primaryKey(),
  ocNumber: varchar("ocNumber", { length: 20 }).notNull().unique(),
  status: mysqlEnum("status", ["pendente", "aprovado", "a_pagar", "faturado", "finalizado", "rejeitado"]).default("pendente").notNull(),
  clientId: int("clientId").references(() => clients.id),
  supplierId: int("supplierId").references(() => suppliers.id),
  buyerName: mysqlEnum("buyerName", ["Kagila", "Virgílio", "Andressa"]).notNull(),
  paymentMethod: varchar("paymentMethod", { length: 100 }),
  deliveryDate: varchar("deliveryDate", { length: 10 }),
  purchaseValue: decimal("purchaseValue", { precision: 14, scale: 2 }).default("0").notNull(),
  saleValue: decimal("saleValue", { precision: 14, scale: 2 }).default("0").notNull(),
  notes: text("notes"),
  responseTime: int("responseTime"),
  isWon: boolean("isWon").default(false),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type PurchaseOrder = typeof purchaseOrders.$inferSelect;

// ─── Purchase Order Items ─────────────────────────────────────────────────────
export const purchaseOrderItems = mysqlTable("purchase_order_items", {
  id: int("id").autoincrement().primaryKey(),
  purchaseOrderId: int("purchaseOrderId").notNull().references(() => purchaseOrders.id, { onDelete: "cascade" }),
  productId: int("productId").references(() => products.id),
  productName: varchar("productName", { length: 200 }).notNull(),
  quantity: int("quantity").notNull(),
  unitCostPrice: decimal("unitCostPrice", { precision: 12, scale: 2 }).notNull(),
  unitSalePrice: decimal("unitSalePrice", { precision: 12, scale: 2 }).notNull(),
  totalCostPrice: decimal("totalCostPrice", { precision: 14, scale: 2 }).notNull(),
  totalSalePrice: decimal("totalSalePrice", { precision: 14, scale: 2 }).notNull(),
});

export type PurchaseOrderItem = typeof purchaseOrderItems.$inferSelect;

// ─── OC Counter ───────────────────────────────────────────────────────────────
export const ocCounter = mysqlTable("oc_counter", {
  id: int("id").autoincrement().primaryKey(),
  year: int("year").notNull(),
  lastNumber: int("lastNumber").default(0).notNull(),
});

// ─── Quotations (Cotações recebidas de fornecedores) ──────────────────────────
export const quotations = mysqlTable("quotations", {
  id: int("id").autoincrement().primaryKey(),
  // Número sequencial automático: COT-2026-0001
  quotationNumber: varchar("quotationNumber", { length: 30 }).notNull().unique(),
  // Número da cotação enviada pelo cliente (referência externa)
  clientQuotationRef: varchar("clientQuotationRef", { length: 100 }),
  // Status do ciclo da cotação
  status: mysqlEnum("status", [
    "recebida",       // comprador acabou de cadastrar
    "enviada",        // PDF enviado ao cliente
    "aprovada",       // cliente aprovou → gera OC
    "rejeitada",      // cliente rejeitou
  ]).default("recebida").notNull(),
  // Status financeiro da OC gerada (preenchido após aprovação)
  ocStatus: mysqlEnum("ocStatus", [
    "em_aprovacao",   // OC gerada, aguardando aprovação interna
    "em_aberto",      // aprovada internamente, aguardando pagamento
    "pendente",       // pagamento pendente / parcial
    "pago",           // pagamento concluído
  ]),
  clientId: int("clientId").references(() => clients.id),
  supplierId: int("supplierId").references(() => suppliers.id),
  buyerName: mysqlEnum("buyerName", ["Kagila", "Virgílio", "Andressa"]).notNull(),
  paymentMethod: varchar("paymentMethod", { length: 100 }),
  deliveryDate: varchar("deliveryDate", { length: 10 }),
  // Totais calculados
  totalCostValue: decimal("totalCostValue", { precision: 14, scale: 2 }).default("0").notNull(),
  totalSaleValue: decimal("totalSaleValue", { precision: 14, scale: 2 }).default("0").notNull(),
  // Margem aplicada (padrão 1.8)
  margin: decimal("margin", { precision: 5, scale: 2 }).default("1.80").notNull(),
  // Observações internas
  notes: text("notes"),
  // ID da OC gerada após aprovação
  purchaseOrderId: int("purchaseOrderId").references(() => purchaseOrders.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Quotation = typeof quotations.$inferSelect;

// ─── Quotation Items ──────────────────────────────────────────────────────────
export const quotationItems = mysqlTable("quotation_items", {
  id: int("id").autoincrement().primaryKey(),
  quotationId: int("quotationId").notNull().references(() => quotations.id, { onDelete: "cascade" }),
  productId: int("productId").references(() => products.id),
  productName: varchar("productName", { length: 200 }).notNull(),
  unit: varchar("unit", { length: 20 }).default("UN").notNull(),
  quantity: int("quantity").notNull(),
  unitCostPrice: decimal("unitCostPrice", { precision: 12, scale: 2 }).notNull(),
  unitSalePrice: decimal("unitSalePrice", { precision: 12, scale: 2 }).notNull(),
  totalCostPrice: decimal("totalCostPrice", { precision: 14, scale: 2 }).notNull(),
  totalSalePrice: decimal("totalSalePrice", { precision: 14, scale: 2 }).notNull(),
  notes: text("notes"),
});

export type QuotationItem = typeof quotationItems.$inferSelect;

// ─── Quotation Attachments (Anexos da cotação recebida) ───────────────────────
export const quotationAttachments = mysqlTable("quotation_attachments", {
  id: int("id").autoincrement().primaryKey(),
  quotationId: int("quotationId").notNull().references(() => quotations.id, { onDelete: "cascade" }),
  fileName: varchar("fileName", { length: 255 }).notNull(),
  fileUrl: varchar("fileUrl", { length: 500 }).notNull(),
  fileKey: varchar("fileKey", { length: 500 }).notNull(),
  mimeType: varchar("mimeType", { length: 100 }),
  fileSize: int("fileSize"),
  uploadedAt: timestamp("uploadedAt").defaultNow().notNull(),
});

export type QuotationAttachment = typeof quotationAttachments.$inferSelect;

// ─── Quotation Counter ────────────────────────────────────────────────────────
export const quotationCounter = mysqlTable("quotation_counter", {
  id: int("id").autoincrement().primaryKey(),
  year: int("year").notNull(),
  lastNumber: int("lastNumber").default(0).notNull(),
});
