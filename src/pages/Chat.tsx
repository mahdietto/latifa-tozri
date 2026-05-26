import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Send, MessageCircle } from "lucide-react";
import Header from "@/components/Header";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";

type AdminUser = {
  user_id: string;
  display_name: string | null;
};

type ChatMessage = {
  id: string;
  sender_id: string;
  recipient_id: string;
  content: string;
  created_at: string;
};

const Chat = () => {
  const { user, isAdmin, loading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [selectedAdminId, setSelectedAdminId] = useState<string>("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [onlineUserIds, setOnlineUserIds] = useState<Set<string>>(new Set());
  const seenMessageIdsRef = useRef<Set<string>>(new Set());

  const selectedAdmin = useMemo(
    () => admins.find((a) => a.user_id === selectedAdminId) || null,
    [admins, selectedAdminId]
  );

  useEffect(() => {
    if (!loading && !isAdmin) navigate("/library");
  }, [loading, isAdmin, navigate]);

  useEffect(() => {
    if (!user || !isAdmin) return;
    const loadAdmins = async () => {
      const [{ data: profiles, error: profilesError }, { data: roles, error: rolesError }] = await Promise.all([
        supabase.from("profiles").select("user_id, display_name"),
        supabase.from("user_roles").select("user_id, role").eq("role", "admin"),
      ]);

      if (profilesError || rolesError || !profiles || !roles) {
        toast({
          title: "Erreur chargement admins",
          description: profilesError?.message || rolesError?.message || "Impossible de charger les admins",
          variant: "destructive",
        });
        return;
      }

      const adminIds = new Set(roles.map((r: any) => r.user_id));
      const list = profiles
        .filter((p: any) => adminIds.has(p.user_id))
        .map((p: any) => ({ user_id: p.user_id as string, display_name: p.display_name as string | null }))
        .sort((a, b) => (a.display_name || "").localeCompare(b.display_name || ""));

      setAdmins(list);
      if (!selectedAdminId) {
        const firstOther = list.find((a) => a.user_id !== user.id);
        if (firstOther) setSelectedAdminId(firstOther.user_id);
      }
    };

    void loadAdmins();
  }, [user, isAdmin, selectedAdminId, toast]);

  useEffect(() => {
    if (!user || !isAdmin) return;

    const presenceChannel = supabase.channel("admin-chat-presence", {
      config: { presence: { key: user.id } },
    });

    presenceChannel
      .on("presence", { event: "sync" }, () => {
        const state = presenceChannel.presenceState() as Record<string, Array<{ user_id: string }>>;
        const online = new Set<string>();
        Object.values(state).forEach((entries) => {
          entries.forEach((entry) => {
            if (entry.user_id) online.add(entry.user_id);
          });
        });
        setOnlineUserIds(online);
      })
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          await presenceChannel.track({ user_id: user.id, at: new Date().toISOString() });
        }
      });

    return () => {
      supabase.removeChannel(presenceChannel);
    };
  }, [user, isAdmin]);

  useEffect(() => {
    if (!user || !selectedAdminId || !isAdmin) return;

    const loadMessages = async () => {
      const { data, error } = await supabase
        .from("admin_messages")
        .select("id, sender_id, recipient_id, content, created_at")
        .or(`and(sender_id.eq.${user.id},recipient_id.eq.${selectedAdminId}),and(sender_id.eq.${selectedAdminId},recipient_id.eq.${user.id})`)
        .order("created_at", { ascending: true });

      if (error) {
        toast({ title: "Erreur messages", description: error.message, variant: "destructive" });
        return;
      }
      const next = (data || []) as ChatMessage[];
      const unseenIncoming = next.filter(
        (m) => !seenMessageIdsRef.current.has(m.id) && m.sender_id !== user.id
      );
      unseenIncoming.forEach((m) => seenMessageIdsRef.current.add(m.id));
      next.forEach((m) => seenMessageIdsRef.current.add(m.id));
      if (unseenIncoming.length > 0) {
        toast({
          title: "Nouveau message",
          description: `${unseenIncoming.length} nouveau${unseenIncoming.length > 1 ? "x" : ""} message${unseenIncoming.length > 1 ? "s" : ""} de ${selectedAdmin?.display_name || "admin"}.`,
        });
      }
      setMessages(next);
    };

    void loadMessages();
    const pollId = window.setInterval(() => {
      void loadMessages();
    }, 2000);

    const messageChannel = supabase
      .channel(`admin-chat-${user.id}-${selectedAdminId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "admin_messages" },
        (payload) => {
          const row = payload.new as ChatMessage;
          const involved =
            (row.sender_id === user.id && row.recipient_id === selectedAdminId) ||
            (row.sender_id === selectedAdminId && row.recipient_id === user.id);
          if (involved) {
            setMessages((prev) => {
              if (prev.some((m) => m.id === row.id)) return prev;
              seenMessageIdsRef.current.add(row.id);
              if (row.sender_id !== user.id) {
                toast({
                  title: "Nouveau message",
                  description: `${selectedAdmin?.display_name || "Admin"} t'a envoyé un message.`,
                });
              }
              return [...prev, row];
            });
          }
        }
      )
      .subscribe();

    return () => {
      window.clearInterval(pollId);
      supabase.removeChannel(messageChannel);
    };
  }, [user, selectedAdminId, isAdmin, toast]);

  const sendMessage = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !selectedAdminId || !draft.trim() || sending) return;

    setSending(true);
    const content = draft.trim();
    const { data, error } = await supabase
      .from("admin_messages")
      .insert({
        sender_id: user.id,
        recipient_id: selectedAdminId,
        content,
      })
      .select("id, sender_id, recipient_id, content, created_at")
      .single();
    setSending(false);

    if (error) {
      toast({ title: "Erreur d'envoi", description: error.message, variant: "destructive" });
      return;
    }

    setDraft("");
    if (data) {
      setMessages((prev) => (prev.some((m) => m.id === data.id) ? prev : [...prev, data as ChatMessage]));
    }
  };

  if (loading || !isAdmin) return null;

  return (
    <div className="min-h-screen overflow-x-hidden pt-20">
      <Header />
      <motion.main
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-screen-xl mx-auto px-4 py-8"
      >
        <div className="mb-6 flex items-center gap-3">
          <div className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-primary/15 text-primary">
            <MessageCircle className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-foreground">Chat Admin</h1>
            <p className="text-sm text-muted-foreground font-body">Messagerie privée entre admins.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-[280px,1fr] h-auto md:h-[560px] rounded-2xl border border-border/70 bg-card/90 backdrop-blur-sm overflow-hidden shadow-xl">
          <div className="border-r border-border/60">
            <div className="px-4 py-3 border-b border-border/60 text-xs uppercase tracking-wider text-muted-foreground font-body">
              Admins
            </div>
            <ScrollArea className="h-56 md:h-[calc(560px-3rem)]">
              <div className="py-2">
                {admins.map((admin) => {
                  const active = selectedAdminId === admin.user_id;
                  const online = onlineUserIds.has(admin.user_id);
                  return (
                    <button
                      key={admin.user_id}
                      type="button"
                      onClick={() => setSelectedAdminId(admin.user_id)}
                      className={`w-full px-4 py-2.5 text-left flex items-center gap-3 ${
                        active ? "bg-primary/10 border-l-2 border-primary" : "hover:bg-muted/40"
                      }`}
                    >
                      <div className="relative">
                        <div className="h-9 w-9 rounded-full bg-primary/15 text-primary flex items-center justify-center text-sm font-bold">
                          {(admin.display_name || "?")[0]?.toUpperCase()}
                        </div>
                        <span
                          className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border border-background ${
                            online ? "bg-emerald-500" : "bg-red-500"
                          }`}
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-body font-semibold text-foreground truncate">
                          {admin.display_name || "Sans nom"} {admin.user_id === user?.id ? "(toi)" : ""}
                        </p>
                        <p className="text-[11px] text-muted-foreground">{online ? "En ligne" : "Hors ligne"}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </ScrollArea>
          </div>

            <div className="flex flex-col min-h-[360px]">
            <div className="px-4 py-3 border-b border-border/60">
              <p className="font-body text-sm font-semibold text-foreground">
                {selectedAdmin ? `Conversation avec ${selectedAdmin.display_name || "admin"}` : "Choisis un admin"}
              </p>
            </div>

            <ScrollArea className="flex-1 px-4 py-3">
              <div className="space-y-2">
                {messages.map((m) => {
                  const mine = m.sender_id === user?.id;
                  return (
                    <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                      <div
                        className={`max-w-[76%] rounded-2xl px-3 py-2 text-sm font-body ${
                          mine
                            ? "bg-primary text-primary-foreground rounded-br-sm"
                            : "bg-background border border-border/60 text-foreground rounded-bl-sm"
                        }`}
                      >
                        {m.content}
                      </div>
                    </div>
                  );
                })}
              </div>
            </ScrollArea>

            <form onSubmit={sendMessage} className="p-3 border-t border-border/60 flex items-center gap-2">
              <Input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={selectedAdmin ? "Écris un message..." : "Choisis un admin d'abord"}
                disabled={!selectedAdmin || sending}
                className="font-body text-base min-h-[44px]"
              />
              <Button type="submit" size="icon" disabled={!selectedAdmin || !draft.trim() || sending} className="h-11 w-11 min-h-[44px] min-w-[44px]">
                <Send className="w-4 h-4" />
              </Button>
            </form>
          </div>
        </div>
      </motion.main>
    </div>
  );
};

export default Chat;

