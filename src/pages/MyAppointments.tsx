import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Calendar, Clock, X, AlertCircle } from "lucide-react";
import { Navigate } from "react-router-dom";

const statusColors: Record<string, string> = {
  confirmado: "bg-green-100 text-green-800 border-green-200",
  reagendado: "bg-amber-100 text-amber-800 border-amber-200",
  cancelado: "bg-red-100 text-red-800 border-red-200",
};

const statusLabels: Record<string, string> = {
  confirmado: "Confirmado",
  reagendado: "Reagendado",
  cancelado: "Cancelado",
};

export default function MyAppointments() {
  const { user, loading } = useAuth();
  const queryClient = useQueryClient();

  const { data: appointments = [], isLoading } = useQuery({
    queryKey: ["my_appointments", user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await supabase
        .from("appointments")
        .select("*, services(nome, duracao_minutos, preco)")
        .eq("user_id", user.id)
        .order("start_time", { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  const cancelMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("appointments").update({ status: "cancelado" }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Agendamento cancelado");
      queryClient.invalidateQueries({ queryKey: ["my_appointments"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  if (!loading && !user) return <Navigate to="/auth" />;

  const upcoming = appointments.filter(a => a.status !== "cancelado" && new Date(a.start_time) >= new Date());
  const past = appointments.filter(a => a.status === "cancelado" || new Date(a.start_time) < new Date());

  return (
    <div className="container mx-auto max-w-3xl px-4 py-6">
      <h1 className="text-3xl font-bold font-display mb-6">Meus Agendamentos</h1>

      {isLoading ? (
        <div className="text-center py-12 text-muted-foreground">Carregando...</div>
      ) : appointments.length === 0 ? (
        <Card className="glass-card">
          <CardContent className="flex flex-col items-center py-12 text-center">
            <Calendar className="h-12 w-12 text-muted-foreground mb-3" />
            <p className="text-muted-foreground">Você não tem agendamentos ainda.</p>
            <Button className="mt-4" asChild>
              <a href="/">Agendar Agora</a>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          {upcoming.length > 0 && (
            <div className="mb-8">
              <h2 className="text-lg font-semibold font-display mb-3">Próximos</h2>
              <div className="space-y-3">
                {upcoming.map(apt => (
                  <Card key={apt.id} className="glass-card animate-fade-in">
                    <CardContent className="p-4">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <div className="flex items-center gap-2 mb-1">
                            <h3 className="font-semibold">{(apt as any).services?.nome}</h3>
                            <Badge variant="outline" className={statusColors[apt.status]}>
                              {statusLabels[apt.status]}
                            </Badge>
                          </div>
                          <div className="flex items-center gap-4 text-sm text-muted-foreground">
                            <span className="flex items-center gap-1">
                              <Calendar className="h-3.5 w-3.5" />
                              {format(new Date(apt.start_time), "dd/MM/yyyy", { locale: ptBR })}
                            </span>
                            <span className="flex items-center gap-1">
                              <Clock className="h-3.5 w-3.5" />
                              {format(new Date(apt.start_time), "HH:mm")} - {format(new Date(apt.end_time), "HH:mm")}
                            </span>
                          </div>
                          {apt.nota_reagendamento && (
                            <div className="mt-2 flex items-start gap-1.5 text-sm text-amber-700 bg-amber-50 rounded-md px-2 py-1.5">
                              <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
                              {apt.nota_reagendamento}
                            </div>
                          )}
                        </div>
                        {apt.status !== "cancelado" && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-destructive hover:text-destructive"
                            onClick={() => cancelMutation.mutate(apt.id)}
                          >
                            <X className="mr-1 h-3.5 w-3.5" /> Cancelar
                          </Button>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {past.length > 0 && (
            <div>
              <h2 className="text-lg font-semibold font-display mb-3 text-muted-foreground">Histórico</h2>
              <div className="space-y-2">
                {past.map(apt => (
                  <Card key={apt.id} className="glass-card opacity-60">
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <span className="font-medium text-sm">{(apt as any).services?.nome}</span>
                          <span className="text-sm text-muted-foreground ml-3">
                            {format(new Date(apt.start_time), "dd/MM/yyyy HH:mm")}
                          </span>
                        </div>
                        <Badge variant="outline" className={statusColors[apt.status]}>
                          {statusLabels[apt.status]}
                        </Badge>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
