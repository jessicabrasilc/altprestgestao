import { and, desc, eq, gte, lte, sql } from "drizzle-orm";
import { z } from "zod";
import { clients, products, purchaseOrderItems, purchaseOrders, suppliers } from "../../drizzle/schema";
import { protectedProcedure, router } from "../_core/trpc";
import { getDb } from "../db";

const MONTHS = ["Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];

export const dashboardRouter = router({
  monthly: protectedProcedure
    .input(z.object({ year: z.number() }))
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db) return MONTHS.map((m, i) => ({ month: m, monthNum: i + 1 }));

      const startOfYear = `${input.year}-01-01`;
      const endOfYear = `${input.year}-12-31`;

      const ocs = await db
        .select({
          id: purchaseOrders.id,
          status: purchaseOrders.status,
          purchaseValue: purchaseOrders.purchaseValue,
          saleValue: purchaseOrders.saleValue,
          isWon: purchaseOrders.isWon,
          createdAt: purchaseOrders.createdAt,
        })
        .from(purchaseOrders)
        .where(and(
          gte(purchaseOrders.createdAt, new Date(startOfYear)),
          lte(purchaseOrders.createdAt, new Date(endOfYear + " 23:59:59"))
        ));

      const allProducts = await db.select({ currentStock: products.currentStock }).from(products).where(eq(products.active, true));
      const totalStock = allProducts.reduce((s, p) => s + p.currentStock, 0);

      return MONTHS.map((month, idx) => {
        const monthOcs = ocs.filter((o) => new Date(o.createdAt).getMonth() === idx);
        const orders = monthOcs.filter((o) => o.isWon || o.status === "finalizado" || o.status === "faturado");
        const revenue = orders.reduce((s, o) => s + parseFloat(o.saleValue ?? "0"), 0);
        const cost = orders.reduce((s, o) => s + parseFloat(o.purchaseValue ?? "0"), 0);
        const profit = revenue - cost;
        const margin = revenue > 0 ? (profit / revenue) * 100 : 0;
        const quotations = monthOcs.length;
        const pedidos = orders.length;
        const conversion = quotations > 0 ? (pedidos / quotations) * 100 : 0;
        const purchases = cost;
        return {
          month,
          monthNum: idx + 1,
          revenue,
          profit,
          margin,
          quotations,
          orders: pedidos,
          conversion,
          purchases,
          stock: idx === new Date().getMonth() ? totalStock : null,
        };
      });
    }),

  commercial: protectedProcedure
    .input(z.object({ year: z.number(), month: z.number() }))
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db) return null;

      const startCurr = new Date(input.year, input.month - 1, 1);
      const endCurr = new Date(input.year, input.month, 0, 23, 59, 59);
      const startPrev = new Date(input.year, input.month - 2, 1);
      const endPrev = new Date(input.year, input.month - 1, 0, 23, 59, 59);

      const [currOcs, prevOcs] = await Promise.all([
        db.select().from(purchaseOrders)
          .leftJoin(clients, eq(purchaseOrders.clientId, clients.id))
          .leftJoin(suppliers, eq(purchaseOrders.supplierId, suppliers.id))
          .where(and(gte(purchaseOrders.createdAt, startCurr), lte(purchaseOrders.createdAt, endCurr))),
        db.select().from(purchaseOrders)
          .where(and(gte(purchaseOrders.createdAt, startPrev), lte(purchaseOrders.createdAt, endPrev))),
      ]);

      type FlatOC = { id: number; status: string; isWon: boolean | null; saleValue: string; purchaseValue: string; responseTime: number | null; buyerName: string; supplierId: number | null; clientId: number | null };
      const flatCurrOcs: FlatOC[] = currOcs.map((o) => ({ ...o.purchase_orders }));
      const flatPrevOcs: FlatOC[] = prevOcs.map((o) => ({ ...o }));

      const calcIndicators = (ocs: FlatOC[]) => {
        const total = ocs.length;
        const responded = ocs.filter((o) => ["aprovado", "a_pagar", "faturado", "finalizado"].includes(o.status));
        const won = ocs.filter((o) => o.isWon || ["a_pagar", "faturado", "finalizado"].includes(o.status));
        const lost = ocs.filter((o) => o.status === "rejeitado");
        const revenue = won.reduce((s, o) => s + parseFloat(o.saleValue ?? "0"), 0);
        const avgTicket = won.length > 0 ? revenue / won.length : 0;
        const avgOcValue = total > 0 ? ocs.reduce((s, o) => s + parseFloat(o.saleValue ?? "0"), 0) / total : 0;
        const avgResponse = ocs.filter((o) => o.responseTime).reduce((s, o, _, arr) => s + (o.responseTime ?? 0) / arr.length, 0);
        return { total, responded: responded.length, won: won.length, lost: lost.length, revenue, avgTicket, avgOcValue, avgResponse, conversion: total > 0 ? (won.length / total) * 100 : 0 };
      };

      const curr = calcIndicators(flatCurrOcs);
      const prev = calcIndicators(flatPrevOcs);

      // Buyer ranking
      const buyers = ["Kagila", "Virgílio", "Andressa"] as const;
      const buyerRanking = buyers.map((name) => {
        const bOcs = flatCurrOcs.filter((o) => o.buyerName === name);
        const won = bOcs.filter((o) => o.isWon || ["a_pagar", "faturado", "finalizado"].includes(o.status));
        const lost = bOcs.filter((o) => o.status === "rejeitado");
        const revenue = won.reduce((s, o) => s + parseFloat(o.saleValue ?? "0"), 0);
        return {
          name,
          quotations: bOcs.length,
          won: won.length,
          lost: lost.length,
          conversion: bOcs.length > 0 ? (won.length / bOcs.length) * 100 : 0,
          revenue,
          avgTicket: won.length > 0 ? revenue / won.length : 0,
        };
      });

      // Supplier ranking
      const supplierMap = new Map<number, { name: string; total: number; count: number; economy: number }>();
      for (const o of currOcs) {
        if (!o.purchase_orders.supplierId) continue;
        const sid = o.purchase_orders.supplierId!;
        const sname = o.suppliers?.name ?? "Desconhecido";
        const pv = parseFloat(o.purchase_orders.purchaseValue ?? "0");
        const sv = parseFloat(o.purchase_orders.saleValue ?? "0");
        const existing = supplierMap.get(sid) ?? { name: sname, total: 0, count: 0, economy: 0 };
        supplierMap.set(sid, { name: sname, total: existing.total + pv, count: existing.count + 1, economy: existing.economy + (sv - pv) });
      }
      const supplierRanking = Array.from(supplierMap.entries())
        .map(([id, v]) => ({ id, ...v }))
        .sort((a, b) => b.total - a.total);

      // Products bought
      const ocIds = flatCurrOcs.filter((o) => o.isWon || o.status === "finalizado").map((o) => o.id);
      let productsBought: { productName: string; quantity: number; totalCost: number; avgCost: number; marketAvg: number | null; diff: number; economy: number }[] = [];
      if (ocIds.length > 0) {
        const items = await db.select({
          productName: purchaseOrderItems.productName,
          productId: purchaseOrderItems.productId,
          quantity: purchaseOrderItems.quantity,
          totalCostPrice: purchaseOrderItems.totalCostPrice,
          unitCostPrice: purchaseOrderItems.unitCostPrice,
        }).from(purchaseOrderItems).where(sql`${purchaseOrderItems.purchaseOrderId} IN (${sql.join(ocIds.map(id => sql`${id}`), sql`, `)})`);

        const productMap = new Map<string, { qty: number; cost: number; productId: number | null | undefined }>();
        for (const item of items) {
          const key = item.productName;
          const ex = productMap.get(key) ?? { qty: 0, cost: 0, productId: item.productId };
          productMap.set(key, { qty: ex.qty + item.quantity, cost: ex.cost + parseFloat(item.totalCostPrice), productId: item.productId });
        }

        const productIds = Array.from(new Set(items.map((i) => i.productId).filter(Boolean)));
        const prods = productIds.length > 0
          ? await db.select({ id: products.id, marketAvgPrice: products.marketAvgPrice }).from(products).where(sql`${products.id} IN (${sql.join(productIds.map(id => sql`${id}`), sql`, `)})`)
          : [];
        const priceMap = new Map(prods.map((p) => [p.id, p.marketAvgPrice]));

        productsBought = Array.from(productMap.entries()).map(([name, v]) => {
          const avgCost = v.qty > 0 ? v.cost / v.qty : 0;
          const marketAvg = v.productId ? parseFloat(priceMap.get(v.productId) ?? "0") : null;
          const diff = marketAvg ? ((avgCost - marketAvg) / marketAvg) * 100 : 0;
          const economy = marketAvg ? (marketAvg - avgCost) * v.qty : 0;
          return { productName: name, quantity: v.qty, totalCost: v.cost, avgCost, marketAvg, diff, economy };
        }).sort((a, b) => b.totalCost - a.totalCost);
      }

      // New vs recurring clients
      const clientIds = Array.from(new Set(flatCurrOcs.map((o) => o.clientId).filter(Boolean)));
      const prevClientIds = new Set(flatPrevOcs.map((o) => o.clientId).filter(Boolean));
      const newClients = clientIds.filter((id) => !prevClientIds.has(id)).length;
      const recurringClients = clientIds.filter((id) => prevClientIds.has(id)).length;

      return {
        current: { ...curr, newClients, recurringClients },
        previous: prev,
        buyerRanking,
        supplierRanking,
        productsBought,
      };
    }),

  managerial: protectedProcedure
    .input(z.object({ year: z.number(), month: z.number() }))
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db) return null;

      const startCurr = new Date(input.year, input.month - 1, 1);
      const endCurr = new Date(input.year, input.month, 0, 23, 59, 59);
      const startPrev = new Date(input.year, input.month - 2, 1);
      const endPrev = new Date(input.year, input.month - 1, 0, 23, 59, 59);

      const [currOcs, prevOcs] = await Promise.all([
        db.select().from(purchaseOrders).where(and(gte(purchaseOrders.createdAt, startCurr), lte(purchaseOrders.createdAt, endCurr))),
        db.select().from(purchaseOrders).where(and(gte(purchaseOrders.createdAt, startPrev), lte(purchaseOrders.createdAt, endPrev))),
      ]);

      const won = currOcs.filter((o) => o.isWon || ["a_pagar", "faturado", "finalizado"].includes(o.status));
      const lost = currOcs.filter((o) => o.status === "rejeitado");
      const revenue = won.reduce((s, o) => s + parseFloat(o.saleValue ?? "0"), 0);
      const cost = won.reduce((s, o) => s + parseFloat(o.purchaseValue ?? "0"), 0);
      const profit = revenue - cost;
      const prevRevenue = prevOcs.filter((o) => o.isWon || ["a_pagar", "faturado", "finalizado"].includes(o.status)).reduce((s, o) => s + parseFloat(o.saleValue ?? "0"), 0);

      // Supplier stats
      const supplierMap = new Map<number, { name: string; total: number; count: number }>();
      const allSuppliers = await db.select().from(suppliers);
      const supplierNameMap = new Map(allSuppliers.map((s) => [s.id, s.name]));
      for (const o of currOcs) {
        if (!o.supplierId) continue;
        const ex = supplierMap.get(o.supplierId) ?? { name: supplierNameMap.get(o.supplierId) ?? "?", total: 0, count: 0 };
        supplierMap.set(o.supplierId, { ...ex, total: ex.total + parseFloat(o.purchaseValue ?? "0"), count: ex.count + 1 });
      }
      const topSupplier = Array.from(supplierMap.entries()).sort((a, b) => b[1].total - a[1].total)[0];

      const allProducts = await db.select({ currentStock: products.currentStock }).from(products).where(eq(products.active, true));
      const totalStock = allProducts.reduce((s, p) => s + p.currentStock, 0);

      return {
        kpis: {
          quotations: currOcs.length,
          conversion: currOcs.length > 0 ? (won.length / currOcs.length) * 100 : 0,
          avgTicket: won.length > 0 ? revenue / won.length : 0,
          revenue,
          profit,
          margin: revenue > 0 ? (profit / revenue) * 100 : 0,
          ordersWon: won.length,
          ordersLost: lost.length,
          totalPurchased: cost,
          economy: profit,
          topSupplier: topSupplier ? topSupplier[1].name : null,
          totalStock,
          revenueGrowth: prevRevenue > 0 ? ((revenue - prevRevenue) / prevRevenue) * 100 : null,
        },
        insights: {
          improved: revenue > prevRevenue ? `Receita cresceu ${((revenue - prevRevenue) / Math.max(prevRevenue, 1) * 100).toFixed(1)}% em relação ao mês anterior.` : "Receita abaixo do mês anterior — revisar pipeline de cotações.",
          lostOpportunities: lost.length > 0 ? `${lost.length} pedido(s) rejeitado(s) este mês. Analisar motivos e fornecedores alternativos.` : "Nenhum pedido rejeitado este mês.",
          bestBuyer: (() => {
            const buyers = ["Kagila", "Virgílio", "Andressa"] as const;
            const ranked = buyers.map((name) => {
              const bOcs = currOcs.filter((o) => o.buyerName === name);
              const bWon = bOcs.filter((o) => o.isWon || o.status === "finalizado" || o.status === "faturado");
              return { name, conversion: bOcs.length > 0 ? bWon.length / bOcs.length : 0, revenue: bWon.reduce((s, o) => s + parseFloat(o.saleValue ?? "0"), 0) };
            }).sort((a, b) => b.revenue - a.revenue);
            const best = ranked[0];
            return best && best.revenue > 0 ? `${best.name} liderou o mês com R$ ${best.revenue.toLocaleString("pt-BR", { minimumFractionDigits: 2 })} em vendas e ${(best.conversion * 100).toFixed(0)}% de conversão.` : "Dados insuficientes para ranking de compradores.";
          })(),
          suppliersToExpand: topSupplier ? `Ampliar volume com ${topSupplier[1].name} — maior fornecedor do período com ${topSupplier[1].count} pedido(s).` : "Nenhum fornecedor com volume significativo este mês.",
          suppliersToReplace: lost.length > 2 ? "Avaliar substituição de fornecedores com alto índice de rejeição." : "Nenhum fornecedor crítico identificado para substituição.",
          nextMonthActions: `Focar em converter as ${currOcs.filter((o) => o.status === "pendente").length} cotações pendentes. Revisar estoque atual de ${totalStock} unidades.`,
        },
      };
    }),
});
