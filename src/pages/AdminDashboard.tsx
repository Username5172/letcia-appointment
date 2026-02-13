import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Navigate } from "react-router-dom";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { format, startOfWeek, addDays, startOfDay, endOfDay } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Calendar, Clock, Plus, Pencil, Trash2, RefreshCw, X, Loader2 } from "lucide-react";

const DIAS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const statusColors: Record<string, string> = {
  confirmado: "bg-green-100 text-green-800 border-green-200",
  reagendado: "bg-amber-100 text-amber-800 border-amber-200",
  cancelado: "bg-red-100 text-red-800 border-red-200",
};

export default function AdminDashboard() {
  const { user, role, loading: authLoading } = useAuth();
  const queryClient = useQueryClient();

  if (!authLoading && (!user || role !== "admin")) {
    return <Navigate to="/" />;
  }

  return (
    <div className="container mx-auto max-w-6xl px-4 py-6">
      <h1 className="text-3xl font-bold font-display mb-6">Painel Administrativo</h1>
      <Tabs defaultValue="agenda">
        <TabsList className="mb-6">
          <TabsTrigger value="agenda"><Calendar className="mr-1.5 h-4 w-4" /> Agenda</TabsTrigger>
          <TabsTrigger value="servicos"><Clock className="mr-1.5 h-4 w-4" /> Serviços</TabsTrigger>
          <TabsTrigger value="horarios"><RefreshCw className="mr-1.5 h-4 w-4" /> Horários</TabsTrigger>
        </TabsList>

        <TabsContent value="agenda"><AgendaTab /></TabsContent>
        <TabsContent value="servicos"><ServicosTab /></TabsContent>
        <TabsContent value="horarios"><HorariosTab /></TabsContent>
      </Tabs>
    </div>
  );
}

// ===== AGENDA TAB =====
function AgendaTab() {
  const [viewDate, setViewDate] = useState(new Date());
  const queryClient = useQueryClient();
  const [rescheduleId, setRescheduleId] = useState<string | null>(null);
  const [newDate, setNewDate] = useState("");
  const [newTime, setNewTime] = useState("");
  const [rescheduleNote, setRescheduleNote] = useState("");

  const { data: appointments = [], isLoading } = useQuery({
    queryKey: ["admin_appointments", viewDate.toISOString()],
    queryFn: async () => {
      const dayStart = startOfDay(viewDate).toISOString();
      const dayEnd = endOfDay(viewDate).toISOString();
      const { data, error } = await supabase
        .from("appointments")
        .select("*, services(nome, duracao_minutos), profiles!appointments_user_id_fkey(nome, telefone)")
        .gte("start_time", dayStart)
        .lte("start_time", dayEnd)
        .order("start_time");
      if (error) throw error;
      return data;
    },
  });

  const cancelMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("appointments").update({ status: "cancelado" }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Agendamento cancelado");
      queryClient.invalidateQueries({ queryKey: ["admin_appointments"] });
    },
  });

  const rescheduleMutation = useMutation({
    mutationFn: async () => {
      if (!rescheduleId || !newDate || !newTime) throw new Error("Preencha todos os campos");
      const apt = appointments.find(a => a.id === rescheduleId);
      if (!apt) throw new Error("Agendamento não encontrado");
      const duration = (apt as any).services?.duracao_minutos || 60;
      const start = new Date(`${newDate}T${newTime}:00`);
      const end = new Date(start.getTime() + duration * 60000);
      const { error } = await supabase.from("appointments").update({
        start_time: start.toISOString(),
        end_time: end.toISOString(),
        status: "reagendado",
        nota_reagendamento: rescheduleNote || "Horário reagendado pela administradora.",
      }).eq("id", rescheduleId);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Agendamento reagendado");
      setRescheduleId(null);
      setNewDate("");
      setNewTime("");
      setRescheduleNote("");
      queryClient.invalidateQueries({ queryKey: ["admin_appointments"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  // Week navigation
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const start = startOfWeek(viewDate, { weekStartsOn: 1 });
    return addDays(start, i);
  });

  return (
    <div>
      {/* Day selector */}
      <div className="flex gap-1.5 mb-6 overflow-x-auto pb-2">
        {weekDays.map(day => (
          <Button
            key={day.toISOString()}
            variant={format(day, "yyyy-MM-dd") === format(viewDate, "yyyy-MM-dd") ? "default" : "outline"}
            size="sm"
            onClick={() => setViewDate(day)}
            className="flex-shrink-0 flex-col h-auto py-2 px-3 min-w-[60px]"
          >
            <span className="text-xs uppercase">{format(day, "EEE", { locale: ptBR })}</span>
            <span className="text-lg font-semibold">{format(day, "d")}</span>
          </Button>
        ))}
      </div>

      <div className="flex items-center justify-between mb-4">
        <h2 className="font-display text-lg font-semibold">
          {format(viewDate, "EEEE, d 'de' MMMM", { locale: ptBR })}
        </h2>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setViewDate(addDays(viewDate, -7))}>← Semana</Button>
          <Button variant="outline" size="sm" onClick={() => setViewDate(new Date())}>Hoje</Button>
          <Button variant="outline" size="sm" onClick={() => setViewDate(addDays(viewDate, 7))}>Semana →</Button>
        </div>
      </div>

      {isLoading ? (
        <div className="text-center py-8 text-muted-foreground">Carregando...</div>
      ) : appointments.length === 0 ? (
        <Card className="glass-card">
          <CardContent className="py-12 text-center text-muted-foreground">
            Nenhum agendamento para este dia.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {appointments.map(apt => (
            <Card key={apt.id} className="glass-card animate-fade-in">
              <CardContent className="p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">{format(new Date(apt.start_time), "HH:mm")} - {format(new Date(apt.end_time), "HH:mm")}</span>
                      <Badge variant="outline" className={statusColors[apt.status]}>
                        {apt.status}
                      </Badge>
                    </div>
                    <p className="text-sm">{(apt as any).services?.nome}</p>
                    <p className="text-sm text-muted-foreground">
                      Cliente: {(apt as any).profiles?.nome || "—"} 
                      {(apt as any).profiles?.telefone && ` • ${(apt as any).profiles.telefone}`}
                    </p>
                  </div>
                  {apt.status !== "cancelado" && (
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" onClick={() => { setRescheduleId(apt.id); setNewDate(""); setNewTime(""); setRescheduleNote(""); }}>
                        <RefreshCw className="mr-1 h-3.5 w-3.5" /> Reagendar
                      </Button>
                      <Button variant="outline" size="sm" className="text-destructive" onClick={() => cancelMutation.mutate(apt.id)}>
                        <X className="mr-1 h-3.5 w-3.5" /> Cancelar
                      </Button>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Reschedule Dialog */}
      <Dialog open={!!rescheduleId} onOpenChange={() => setRescheduleId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="font-display">Reagendar Horário</DialogTitle>
            <DialogDescription>Defina a nova data e horário</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Nova data</Label>
              <Input type="date" value={newDate} onChange={e => setNewDate(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Novo horário</Label>
              <Input type="time" value={newTime} onChange={e => setNewTime(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Nota para o cliente</Label>
              <Textarea value={rescheduleNote} onChange={e => setRescheduleNote(e.target.value)} placeholder="Informar motivo do reagendamento..." />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRescheduleId(null)}>Cancelar</Button>
            <Button onClick={() => rescheduleMutation.mutate()} disabled={rescheduleMutation.isPending}>
              {rescheduleMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Reagendar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ===== SERVIÇOS TAB =====
function ServicosTab() {
  const queryClient = useQueryClient();
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState({ nome: "", duracao_minutos: "60", preco: "", ativo: true });

  const { data: services = [] } = useQuery({
    queryKey: ["admin_services"],
    queryFn: async () => {
      const { data, error } = await supabase.from("services").select("*").order("nome");
      if (error) throw error;
      return data;
    },
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        nome: form.nome,
        duracao_minutos: parseInt(form.duracao_minutos),
        preco: form.preco ? parseFloat(form.preco) : null,
        ativo: form.ativo,
      };
      if (editId) {
        const { error } = await supabase.from("services").update(payload).eq("id", editId);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("services").insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      toast.success(editId ? "Serviço atualizado" : "Serviço criado");
      queryClient.invalidateQueries({ queryKey: ["admin_services"] });
      resetForm();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("services").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Serviço excluído");
      queryClient.invalidateQueries({ queryKey: ["admin_services"] });
    },
  });

  const resetForm = () => {
    setEditId(null);
    setForm({ nome: "", duracao_minutos: "60", preco: "", ativo: true });
  };

  const startEdit = (s: any) => {
    setEditId(s.id);
    setForm({ nome: s.nome, duracao_minutos: String(s.duracao_minutos), preco: s.preco ? String(s.preco) : "", ativo: s.ativo });
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* Form */}
      <Card className="glass-card">
        <CardHeader>
          <CardTitle className="font-display text-lg">{editId ? "Editar Serviço" : "Novo Serviço"}</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={e => { e.preventDefault(); saveMutation.mutate(); }} className="space-y-4">
            <div className="space-y-2">
              <Label>Nome</Label>
              <Input value={form.nome} onChange={e => setForm(p => ({ ...p, nome: e.target.value }))} required />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Duração (min)</Label>
                <Input type="number" value={form.duracao_minutos} onChange={e => setForm(p => ({ ...p, duracao_minutos: e.target.value }))} required />
              </div>
              <div className="space-y-2">
                <Label>Preço (R$)</Label>
                <Input type="number" step="0.01" value={form.preco} onChange={e => setForm(p => ({ ...p, preco: e.target.value }))} />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Switch checked={form.ativo} onCheckedChange={v => setForm(p => ({ ...p, ativo: v }))} />
              <Label>Ativo</Label>
            </div>
            <div className="flex gap-2">
              <Button type="submit" disabled={saveMutation.isPending}>
                {saveMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {editId ? "Salvar" : "Criar"}
              </Button>
              {editId && <Button type="button" variant="outline" onClick={resetForm}>Cancelar</Button>}
            </div>
          </form>
        </CardContent>
      </Card>

      {/* List */}
      <div className="space-y-3">
        {services.map(s => (
          <Card key={s.id} className="glass-card">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold">{s.nome}</span>
                  {!s.ativo && <Badge variant="secondary" className="text-xs">Inativo</Badge>}
                </div>
                <p className="text-sm text-muted-foreground">
                  {s.duracao_minutos} min {s.preco && `• R$ ${Number(s.preco).toFixed(2)}`}
                </p>
              </div>
              <div className="flex gap-1.5">
                <Button variant="ghost" size="icon" onClick={() => startEdit(s)}><Pencil className="h-4 w-4" /></Button>
                <Button variant="ghost" size="icon" className="text-destructive" onClick={() => deleteMutation.mutate(s.id)}><Trash2 className="h-4 w-4" /></Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

// ===== HORÁRIOS TAB =====
function HorariosTab() {
  const queryClient = useQueryClient();

  const { data: availability = [] } = useQuery({
    queryKey: ["admin_availability"],
    queryFn: async () => {
      const { data, error } = await supabase.from("availability").select("*").order("dia_semana");
      if (error) throw error;
      return data;
    },
  });

  const { data: blockedDates = [] } = useQuery({
    queryKey: ["admin_blocked_dates"],
    queryFn: async () => {
      const { data, error } = await supabase.from("blocked_dates").select("*").order("data");
      if (error) throw error;
      return data;
    },
  });

  const [editAvail, setEditAvail] = useState<{ dia_semana: number; hora_inicio: string; hora_fim: string } | null>(null);
  const [newBlock, setNewBlock] = useState({ data: "", motivo: "" });

  const saveAvailMutation = useMutation({
    mutationFn: async () => {
      if (!editAvail) return;
      const existing = availability.find(a => a.dia_semana === editAvail.dia_semana);
      if (existing) {
        const { error } = await supabase.from("availability").update({
          hora_inicio: editAvail.hora_inicio,
          hora_fim: editAvail.hora_fim,
        }).eq("id", existing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("availability").insert(editAvail);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      toast.success("Horário atualizado");
      setEditAvail(null);
      queryClient.invalidateQueries({ queryKey: ["admin_availability"] });
    },
  });

  const deleteAvailMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("availability").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Dia removido");
      queryClient.invalidateQueries({ queryKey: ["admin_availability"] });
    },
  });

  const addBlockMutation = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("blocked_dates").insert({ data: newBlock.data, motivo: newBlock.motivo || null });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Data bloqueada");
      setNewBlock({ data: "", motivo: "" });
      queryClient.invalidateQueries({ queryKey: ["admin_blocked_dates"] });
    },
  });

  const removeBlockMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("blocked_dates").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Bloqueio removido");
      queryClient.invalidateQueries({ queryKey: ["admin_blocked_dates"] });
    },
  });

  const availMap = Object.fromEntries(availability.map(a => [a.dia_semana, a]));

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* Availability per day */}
      <Card className="glass-card">
        <CardHeader>
          <CardTitle className="font-display text-lg">Horários de Atendimento</CardTitle>
          <CardDescription>Configure os horários por dia da semana</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {DIAS.map((dia, idx) => {
            const avail = availMap[idx];
            return (
              <div key={idx} className="flex items-center justify-between rounded-lg border border-border p-3">
                <div>
                  <span className="font-medium text-sm">{dia}</span>
                  {avail ? (
                    <span className="text-sm text-muted-foreground ml-2">{avail.hora_inicio} - {avail.hora_fim}</span>
                  ) : (
                    <span className="text-sm text-muted-foreground ml-2">Fechado</span>
                  )}
                </div>
                <div className="flex gap-1">
                  <Button variant="ghost" size="sm" onClick={() => setEditAvail({
                    dia_semana: idx,
                    hora_inicio: avail?.hora_inicio || "08:00",
                    hora_fim: avail?.hora_fim || "18:00",
                  })}>
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  {avail && (
                    <Button variant="ghost" size="sm" className="text-destructive" onClick={() => deleteAvailMutation.mutate(avail.id)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* Blocked dates */}
      <div className="space-y-6">
        <Card className="glass-card">
          <CardHeader>
            <CardTitle className="font-display text-lg">Bloquear Data</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={e => { e.preventDefault(); addBlockMutation.mutate(); }} className="space-y-3">
              <div className="space-y-2">
                <Label>Data</Label>
                <Input type="date" value={newBlock.data} onChange={e => setNewBlock(p => ({ ...p, data: e.target.value }))} required />
              </div>
              <div className="space-y-2">
                <Label>Motivo (opcional)</Label>
                <Input value={newBlock.motivo} onChange={e => setNewBlock(p => ({ ...p, motivo: e.target.value }))} />
              </div>
              <Button type="submit" size="sm"><Plus className="mr-1 h-3.5 w-3.5" /> Bloquear</Button>
            </form>
          </CardContent>
        </Card>

        {blockedDates.length > 0 && (
          <Card className="glass-card">
            <CardHeader>
              <CardTitle className="font-display text-lg">Datas Bloqueadas</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {blockedDates.map(b => (
                <div key={b.id} className="flex items-center justify-between rounded-lg border border-border p-3">
                  <div>
                    <span className="font-medium text-sm">{format(new Date(b.data + "T12:00:00"), "dd/MM/yyyy")}</span>
                    {b.motivo && <span className="text-sm text-muted-foreground ml-2">— {b.motivo}</span>}
                  </div>
                  <Button variant="ghost" size="sm" className="text-destructive" onClick={() => removeBlockMutation.mutate(b.id)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>
        )}
      </div>

      {/* Edit availability dialog */}
      <Dialog open={!!editAvail} onOpenChange={() => setEditAvail(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="font-display">Editar Horário — {editAvail && DIAS[editAvail.dia_semana]}</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-4 py-2">
            <div className="space-y-2">
              <Label>Início</Label>
              <Input type="time" value={editAvail?.hora_inicio || ""} onChange={e => setEditAvail(p => p && ({ ...p, hora_inicio: e.target.value }))} />
            </div>
            <div className="space-y-2">
              <Label>Fim</Label>
              <Input type="time" value={editAvail?.hora_fim || ""} onChange={e => setEditAvail(p => p && ({ ...p, hora_fim: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditAvail(null)}>Cancelar</Button>
            <Button onClick={() => saveAvailMutation.mutate()}>Salvar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
