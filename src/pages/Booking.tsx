import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useNavigate } from "react-router-dom";
import { Calendar } from "@/components/ui/calendar";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import { Clock, Check, Loader2, ArrowRight } from "lucide-react";
import { format, addMinutes, setHours, setMinutes, isBefore, isAfter, isSameDay, startOfDay } from "date-fns";
import { ptBR } from "date-fns/locale";

export default function Booking() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [selectedService, setSelectedService] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(undefined);
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [booking, setBooking] = useState(false);

  // Fetch services
  const { data: services = [] } = useQuery({
    queryKey: ["services"],
    queryFn: async () => {
      const { data, error } = await supabase.from("services").select("*").eq("ativo", true).order("nome");
      if (error) throw error;
      return data;
    },
  });

  // Fetch availability
  const { data: availability = [] } = useQuery({
    queryKey: ["availability"],
    queryFn: async () => {
      const { data, error } = await supabase.from("availability").select("*");
      if (error) throw error;
      return data;
    },
  });

  // Fetch blocked dates
  const { data: blockedDates = [] } = useQuery({
    queryKey: ["blocked_dates"],
    queryFn: async () => {
      const { data, error } = await supabase.from("blocked_dates").select("*");
      if (error) throw error;
      return data;
    },
  });

  // Fetch appointments for selected date
  const { data: dayAppointments = [] } = useQuery({
    queryKey: ["appointments_day", selectedDate?.toISOString()],
    queryFn: async () => {
      if (!selectedDate) return [];
      const dayStart = startOfDay(selectedDate).toISOString();
      const dayEnd = new Date(selectedDate.getFullYear(), selectedDate.getMonth(), selectedDate.getDate(), 23, 59, 59).toISOString();
      const { data, error } = await supabase
        .from("appointments")
        .select("start_time, end_time, status")
        .gte("start_time", dayStart)
        .lte("start_time", dayEnd)
        .neq("status", "cancelado");
      if (error) throw error;
      return data;
    },
    enabled: !!selectedDate,
  });

  const service = services.find(s => s.id === selectedService);

  // Available days of week
  const availableDays = useMemo(() => new Set(availability.map(a => a.dia_semana)), [availability]);
  const blockedDateSet = useMemo(() => new Set(blockedDates.map(b => b.data)), [blockedDates]);

  const isDateDisabled = (date: Date) => {
    if (isBefore(date, startOfDay(new Date()))) return true;
    const dow = date.getDay();
    if (!availableDays.has(dow)) return true;
    const dateStr = format(date, "yyyy-MM-dd");
    if (blockedDateSet.has(dateStr)) return true;
    return false;
  };

  // Generate time slots
  const timeSlots = useMemo(() => {
    if (!selectedDate || !service) return [];
    const dow = selectedDate.getDay();
    const avail = availability.find(a => a.dia_semana === dow);
    if (!avail) return [];

    const [startH, startM] = avail.hora_inicio.split(":").map(Number);
    const [endH, endM] = avail.hora_fim.split(":").map(Number);
    const duration = service.duracao_minutos;

    const slots: { time: string; available: boolean }[] = [];
    let current = setMinutes(setHours(selectedDate, startH), startM);
    const end = setMinutes(setHours(selectedDate, endH), endM);

    while (isBefore(addMinutes(current, duration), end) || format(addMinutes(current, duration), "HH:mm") === format(end, "HH:mm")) {
      const slotEnd = addMinutes(current, duration);
      const slotStart = current;

      // Check conflicts
      const hasConflict = dayAppointments.some(apt => {
        const aptStart = new Date(apt.start_time);
        const aptEnd = new Date(apt.end_time);
        return isBefore(slotStart, aptEnd) && isAfter(slotEnd, aptStart);
      });

      // Don't show past slots for today
      const isPast = isSameDay(selectedDate, new Date()) && isBefore(current, new Date());

      slots.push({
        time: format(current, "HH:mm"),
        available: !hasConflict && !isPast,
      });

      current = addMinutes(current, 30); // 30-min intervals
    }

    return slots;
  }, [selectedDate, service, availability, dayAppointments]);

  const bookMutation = useMutation({
    mutationFn: async () => {
      if (!user || !selectedDate || !selectedSlot || !service) throw new Error("Dados incompletos");

      const [h, m] = selectedSlot.split(":").map(Number);
      const startTime = setMinutes(setHours(selectedDate, h), m);
      const endTime = addMinutes(startTime, service.duracao_minutos);

      const { error } = await supabase.from("appointments").insert({
        user_id: user.id,
        service_id: service.id,
        start_time: startTime.toISOString(),
        end_time: endTime.toISOString(),
        status: "confirmado",
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Horário agendado com sucesso!");
      queryClient.invalidateQueries({ queryKey: ["appointments_day"] });
      setConfirmOpen(false);
      setSelectedSlot(null);
      setSelectedDate(undefined);
      setSelectedService(null);
    },
    onError: (err: Error) => {
      toast.error("Erro ao agendar: " + err.message);
    },
  });

  const handleConfirm = () => {
    if (!user) {
      toast.info("Faça login para agendar um horário");
      navigate("/auth");
      return;
    }
    setConfirmOpen(true);
  };

  return (
    <div className="container mx-auto max-w-6xl px-4 py-6">
      <div className="mb-6">
        <h1 className="text-3xl font-bold font-display text-foreground">Agendar Horário</h1>
        <p className="text-muted-foreground mt-1">Escolha um serviço, data e horário disponível</p>
      </div>

      {/* Step 1: Services */}
      <div className="mb-8">
        <h2 className="text-lg font-semibold font-display mb-3 flex items-center gap-2">
          <Badge variant="outline" className="rounded-full px-2.5 py-0.5 text-xs">1</Badge>
          Escolha o serviço
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {services.map(s => (
            <Card
              key={s.id}
              className={`cursor-pointer transition-all hover:shadow-md ${
                selectedService === s.id ? "ring-2 ring-primary shadow-md" : "glass-card"
              }`}
              onClick={() => {
                setSelectedService(s.id);
                setSelectedSlot(null);
              }}
            >
              <CardContent className="p-4">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-semibold text-foreground">{s.nome}</h3>
                    <div className="mt-1.5 flex items-center gap-3 text-sm text-muted-foreground">
                      <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{s.duracao_minutos} min</span>
                      {/* Preço propositalmente oculto (pedido do cliente) */}
                    </div>
                  </div>
                  {selectedService === s.id && (
                    <div className="flex h-6 w-6 items-center justify-center rounded-full bg-primary">
                      <Check className="h-3.5 w-3.5 text-primary-foreground" />
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* Step 2 & 3: Date & Time */}
      {selectedService && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 animate-fade-in">
          {/* Calendar */}
          <div>
            <h2 className="text-lg font-semibold font-display mb-3 flex items-center gap-2">
              <Badge variant="outline" className="rounded-full px-2.5 py-0.5 text-xs">2</Badge>
              Escolha a data
            </h2>
            <Card className="glass-card">
              <CardContent className="p-4 flex justify-center">
                <Calendar
                  mode="single"
                  selected={selectedDate}
                  onSelect={(date) => { setSelectedDate(date); setSelectedSlot(null); }}
                  disabled={isDateDisabled}
                  locale={ptBR}
                  className="rounded-lg"
                />
              </CardContent>
            </Card>
          </div>

          {/* Time slots */}
          <div>
            <h2 className="text-lg font-semibold font-display mb-3 flex items-center gap-2">
              <Badge variant="outline" className="rounded-full px-2.5 py-0.5 text-xs">3</Badge>
              Escolha o horário
            </h2>
            {selectedDate ? (
              <Card className="glass-card">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base font-display">
                    {format(selectedDate, "EEEE, d 'de' MMMM", { locale: ptBR })}
                  </CardTitle>
                  <CardDescription>{service?.nome} — {service?.duracao_minutos} min</CardDescription>
                </CardHeader>
                <CardContent>
                  {timeSlots.length === 0 ? (
                    <p className="text-sm text-muted-foreground py-4 text-center">Nenhum horário disponível nesta data.</p>
                  ) : (
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                      {timeSlots.map(slot => (
                        <Button
                          key={slot.time}
                          variant={selectedSlot === slot.time ? "default" : "outline"}
                          size="sm"
                          disabled={!slot.available}
                          onClick={() => setSelectedSlot(slot.time)}
                          className="text-sm"
                        >
                          {slot.time}
                        </Button>
                      ))}
                    </div>
                  )}

                  {selectedSlot && (
                    <div className="mt-4 flex justify-end animate-fade-in">
                      <Button onClick={handleConfirm} className="gap-1">
                        Confirmar <ArrowRight className="h-4 w-4" />
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            ) : (
              <Card className="glass-card">
                <CardContent className="flex items-center justify-center py-12 text-muted-foreground">
                  Selecione uma data no calendário
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      )}

      {/* Confirmation Dialog */}
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="font-display">Confirmar Agendamento</DialogTitle>
            <DialogDescription>Revise os detalhes do seu agendamento</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Serviço</span>
              <span className="font-medium">{service?.nome}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Data</span>
              <span className="font-medium">{selectedDate && format(selectedDate, "dd/MM/yyyy")}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Horário</span>
              <span className="font-medium">{selectedSlot}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Duração</span>
              <span className="font-medium">{service?.duracao_minutos} min</span>
            </div>
            {/* Valor propositalmente oculto */}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmOpen(false)}>Cancelar</Button>
            <Button onClick={() => bookMutation.mutate()} disabled={bookMutation.isPending}>
              {bookMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Confirmar Agendamento
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
