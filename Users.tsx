import { useAuth } from "@/_core/hooks/useAuth";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { trpc } from "@/lib/trpc";
import { Shield, Users } from "lucide-react";
import { toast } from "sonner";

const ROLE_LABELS: Record<string, { label: string; color: string }> = {
  admin:      { label: "Admin",      color: "bg-purple-100 text-purple-700 border-purple-200" },
  comprador:  { label: "Comprador",  color: "bg-blue-100 text-blue-700 border-blue-200" },
  estoquista: { label: "Estoquista", color: "bg-green-100 text-green-700 border-green-200" },
  user:       { label: "Usuário",    color: "bg-gray-100 text-gray-600 border-gray-200" },
};

export default function UsersPage() {
  const { user: me } = useAuth();
  const utils = trpc.useUtils();
  const { data: usersList = [], isLoading } = trpc.users.list.useQuery(undefined, { enabled: me?.role === "admin" });
  const updateRole = trpc.users.updateRole.useMutation({
    onSuccess: () => { utils.users.list.invalidate(); toast.success("Perfil atualizado!"); },
    onError: (e) => toast.error("Erro: " + e.message),
  });

  if (me?.role !== "admin") {
    return (
      <div className="p-8 text-center text-muted-foreground">
        <Shield className="w-12 h-12 mx-auto mb-3 opacity-30" />
        <p className="font-medium">Acesso restrito ao administrador.</p>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
          <Users className="w-6 h-6 text-primary" /> Gestão de Usuários
        </h1>
        <p className="text-muted-foreground text-sm mt-1">Defina o perfil de acesso de cada usuário do sistema.</p>
      </div>

      <Card className="border-0 shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Perfis de Acesso</CardTitle>
          <div className="flex flex-wrap gap-3 mt-2">
            {Object.entries(ROLE_LABELS).map(([key, val]) => (
              <span key={key} className={`inline-flex items-center text-xs px-2.5 py-1 rounded-full border font-medium ${val.color}`}>
                {val.label}
              </span>
            ))}
          </div>
          <div className="mt-3 text-xs text-muted-foreground space-y-1">
            <p><strong>Admin</strong> — acesso total ao sistema</p>
            <p><strong>Comprador</strong> — Compras, Cotações, OCs, Clientes, Fornecedores, Dashboards</p>
            <p><strong>Estoquista</strong> — apenas Estoque (Produtos, Lotes, Movimentações, Categorias)</p>
            <p><strong>Usuário</strong> — acesso básico (somente Painel)</p>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 text-center text-muted-foreground">Carregando usuários...</div>
          ) : usersList.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">Nenhum usuário encontrado. Os usuários aparecem aqui após o primeiro login.</div>
          ) : (
            <table className="w-full">
              <thead>
                <tr className="border-b border-border/50 bg-muted/20">
                  <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide px-6 py-3">Usuário</th>
                  <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide px-4 py-3">E-mail</th>
                  <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide px-4 py-3">Último acesso</th>
                  <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide px-4 py-3">Perfil</th>
                </tr>
              </thead>
              <tbody>
                {usersList.map((u) => {
                  const rc = ROLE_LABELS[u.role] ?? ROLE_LABELS.user;
                  const isMe = u.id === me?.id;
                  return (
                    <tr key={u.id} className="border-b border-border/30 hover:bg-muted/20 transition-colors">
                      <td className="px-6 py-3">
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold text-primary">
                            {u.name?.charAt(0).toUpperCase() ?? "?"}
                          </div>
                          <div>
                            <p className="text-sm font-medium">{u.name ?? "—"}</p>
                            {isMe && <span className="text-xs text-muted-foreground">(você)</span>}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-sm text-muted-foreground">{u.email ?? "—"}</td>
                      <td className="px-4 py-3 text-sm text-muted-foreground">
                        {u.lastSignedIn ? new Date(u.lastSignedIn).toLocaleDateString("pt-BR") : "—"}
                      </td>
                      <td className="px-4 py-3">
                        {isMe ? (
                          <Badge className={`text-xs border ${rc.color}`}>{rc.label}</Badge>
                        ) : (
                          <Select
                            value={u.role}
                            onValueChange={(v) => updateRole.mutate({ id: u.id, role: v as any })}
                          >
                            <SelectTrigger className="h-8 w-36 text-xs">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="admin">Admin</SelectItem>
                              <SelectItem value="comprador">Comprador</SelectItem>
                              <SelectItem value="estoquista">Estoquista</SelectItem>
                              <SelectItem value="user">Usuário</SelectItem>
                            </SelectContent>
                          </Select>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

