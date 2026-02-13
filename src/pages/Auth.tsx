import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

export default function Auth() {
  const { signIn, signUp } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);

  const [loginForm, setLoginForm] = useState({ telefone: "", password: "" });
  const [registerForm, setRegisterForm] = useState({ nome: "", sobrenome: "", telefone: "", password: "" });

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const { error } = await signIn(loginForm.telefone, loginForm.password);
    setLoading(false);
    if (error) {
      toast.error("Erro ao entrar: " + error.message);
    } else {
      toast.success("Bem-vinda de volta!");
      navigate("/");
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const nomeCompleto = `${registerForm.nome} ${registerForm.sobrenome}`.trim();
    const { error } = await signUp(nomeCompleto, registerForm.telefone, registerForm.password);
    setLoading(false);
    if (error) {
      toast.error("Erro ao criar conta: " + error.message);
    } else {
      toast.success("Conta criada! Você já pode entrar com seu telefone e senha.");
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center p-4">
      <Card className="w-full max-w-md glass-card animate-fade-in">
        <CardHeader className="text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-primary">
            <span className="text-2xl font-bold text-primary-foreground font-display">L</span>
          </div>
          <CardTitle className="text-2xl font-display">Letícia Massoterapia</CardTitle>
          <CardDescription>Acesse sua conta para agendar horários</CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="login">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="login">Entrar</TabsTrigger>
              <TabsTrigger value="register">Criar Conta</TabsTrigger>
            </TabsList>

            <TabsContent value="login">
              <form onSubmit={handleLogin} className="space-y-4 pt-4">
                <div className="space-y-2">
                  <Label htmlFor="login-telefone">Telefone</Label>
                  <Input
                    id="login-telefone"
                    type="tel"
                    required
                    value={loginForm.telefone}
                    onChange={e => setLoginForm(p => ({ ...p, telefone: e.target.value }))}
                    placeholder="(19) 99999-9999"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="login-password">Senha</Label>
                  <Input id="login-password" type="password" required minLength={6} value={loginForm.password}
                    onChange={e => setLoginForm(p => ({ ...p, password: e.target.value }))} />
                </div>
                <Button type="submit" className="w-full" disabled={loading}>
                  {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                  Entrar
                </Button>
              </form>
            </TabsContent>

            <TabsContent value="register">
              <form onSubmit={handleRegister} className="space-y-4 pt-4">
                <div className="space-y-2">
                  <Label htmlFor="reg-nome">Nome</Label>
                  <Input id="reg-nome" required value={registerForm.nome}
                    onChange={e => setRegisterForm(p => ({ ...p, nome: e.target.value }))} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="reg-sobrenome">Sobrenome</Label>
                  <Input id="reg-sobrenome" required value={registerForm.sobrenome}
                    onChange={e => setRegisterForm(p => ({ ...p, sobrenome: e.target.value }))} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="reg-telefone">Telefone</Label>
                  <Input id="reg-telefone" type="tel" required value={registerForm.telefone}
                    onChange={e => setRegisterForm(p => ({ ...p, telefone: e.target.value }))} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="reg-password">Senha</Label>
                  <Input id="reg-password" type="password" required minLength={6} value={registerForm.password}
                    onChange={e => setRegisterForm(p => ({ ...p, password: e.target.value }))} />
                </div>
                <Button type="submit" className="w-full" disabled={loading}>
                  {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                  Criar Conta
                </Button>
              </form>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}
