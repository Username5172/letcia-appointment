import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { LogOut, Calendar, Settings, User, Menu, X } from "lucide-react";
import { useState } from "react";

export default function AppHeader() {
  const { user, role, profile, signOut } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSignOut = async () => {
    await signOut();
    navigate("/");
  };

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-card/90 backdrop-blur-md">
      <div className="container mx-auto flex h-16 items-center justify-between px-4">
        <Link to="/" className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary">
            <span className="text-sm font-bold text-primary-foreground font-display">L</span>
          </div>
          <span className="text-xl font-semibold font-display text-foreground">Letícia</span>
        </Link>

        {/* Desktop nav */}
        <nav className="hidden items-center gap-2 md:flex">
          <Button variant="ghost" size="sm" asChild>
            <Link to="/"><Calendar className="mr-1 h-4 w-4" /> Agendar</Link>
          </Button>

          {user && (
            <Button variant="ghost" size="sm" asChild>
              <Link to="/meus-agendamentos"><User className="mr-1 h-4 w-4" /> Meus Horários</Link>
            </Button>
          )}

          {role === "admin" && (
            <Button variant="ghost" size="sm" asChild>
              <Link to="/admin"><Settings className="mr-1 h-4 w-4" /> Painel Admin</Link>
            </Button>
          )}

          {user ? (
            <div className="ml-2 flex items-center gap-3">
              <span className="text-sm text-muted-foreground">{profile?.nome || user.email}</span>
              <Button variant="outline" size="sm" onClick={handleSignOut}>
                <LogOut className="mr-1 h-4 w-4" /> Sair
              </Button>
            </div>
          ) : (
            <Button size="sm" asChild>
              <Link to="/auth">Entrar</Link>
            </Button>
          )}
        </nav>

        {/* Mobile toggle */}
        <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setMobileOpen(!mobileOpen)}>
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </Button>
      </div>

      {/* Mobile nav */}
      {mobileOpen && (
        <nav className="flex flex-col gap-1 border-t border-border bg-card p-4 md:hidden animate-fade-in">
          <Button variant="ghost" size="sm" className="justify-start" asChild onClick={() => setMobileOpen(false)}>
            <Link to="/"><Calendar className="mr-2 h-4 w-4" /> Agendar</Link>
          </Button>
          {user && (
            <Button variant="ghost" size="sm" className="justify-start" asChild onClick={() => setMobileOpen(false)}>
              <Link to="/meus-agendamentos"><User className="mr-2 h-4 w-4" /> Meus Horários</Link>
            </Button>
          )}
          {role === "admin" && (
            <Button variant="ghost" size="sm" className="justify-start" asChild onClick={() => setMobileOpen(false)}>
              <Link to="/admin"><Settings className="mr-2 h-4 w-4" /> Painel Admin</Link>
            </Button>
          )}
          {user ? (
            <Button variant="outline" size="sm" className="mt-2 justify-start" onClick={handleSignOut}>
              <LogOut className="mr-2 h-4 w-4" /> Sair
            </Button>
          ) : (
            <Button size="sm" className="mt-2" asChild onClick={() => setMobileOpen(false)}>
              <Link to="/auth">Entrar</Link>
            </Button>
          )}
        </nav>
      )}
    </header>
  );
}
