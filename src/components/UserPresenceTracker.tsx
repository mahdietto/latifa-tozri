import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";

type PresenceActivity = {
  type?: "fable" | "game" | "page";
  fableTitle?: string;
  gameTitle?: string;
  gameType?: string;
};

type PresenceSnapshot = Record<
  string,
  {
    path?: string;
    activity?: PresenceActivity;
    stars?: number;
  }
>;

declare global {
  interface Window {
    __presenceSnapshot?: PresenceSnapshot;
  }
}

const PRESENCE_CHANNEL = "global-user-presence";
const ACTIVITY_KEY = "app_presence_activity";
const STARS_KEY = "app_total_stars";

const UserPresenceTracker = () => {
  const { user } = useAuth();
  const location = useLocation();

  useEffect(() => {
    if (!user) return;

    // #region agent log
    const __dbg = (hypothesisId: string, message: string, data: Record<string, unknown>) => {
      if (!import.meta.env.DEV) return;
      fetch("http://127.0.0.1:7421/ingest/c6053bea-9487-4841-81bf-5bdbee3fc35f", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Debug-Session-Id": "f7f7b3" },
        body: JSON.stringify({
          sessionId: "f7f7b3",
          runId: "post-fix",
          hypothesisId,
          location: "src/components/UserPresenceTracker.tsx",
          message,
          data,
          timestamp: Date.now(),
        }),
      }).catch(() => {});
    };
    // #endregion agent log

    const channel = supabase.channel(PRESENCE_CHANNEL, {
      config: { presence: { key: user.id } },
    });

    const buildPayload = () => {
      let activity: PresenceActivity = { type: "page" };
      try {
        const raw = localStorage.getItem(ACTIVITY_KEY);
        if (raw) activity = JSON.parse(raw) as PresenceActivity;
      } catch {
        // ignore malformed data
      }

      const stars = Number(localStorage.getItem(STARS_KEY) || "0");

      return {
        user_id: user.id,
        path: location.pathname,
        activity,
        stars: Number.isFinite(stars) ? stars : 0,
        online_at: new Date().toISOString(),
      };
    };

    const syncPresence = async () => {
      await channel.track(buildPayload());
    };

    channel.on("presence", { event: "sync" }, () => {
      const state = channel.presenceState() as Record<string, Array<any>>;
      const snapshot: PresenceSnapshot = {};
      Object.values(state).forEach((entries) => {
        entries.forEach((entry) => {
          if (entry.user_id) {
            snapshot[entry.user_id] = {
              path: entry.path,
              activity: entry.activity,
              stars: Number(entry.stars || 0),
            };
          }
        });
      });
      window.__presenceSnapshot = snapshot;
      window.dispatchEvent(new Event("presence-snapshot-updated"));
      // #region agent log
      __dbg("H_PRESENCE_ON_ORDER", "presence:sync", { users: Object.keys(snapshot).length });
      // #endregion agent log
    });

    channel.subscribe(async (status) => {
      // #region agent log
      __dbg("H_PRESENCE_ON_ORDER", "presence:subscribe-status", { status });
      // #endregion agent log
      if (status === "SUBSCRIBED") {
        await syncPresence();
      }
    });

    const intervalId = window.setInterval(() => {
      void syncPresence();
    }, 5000);

    const onStorage = (e: StorageEvent) => {
      if (e.key === ACTIVITY_KEY || e.key === STARS_KEY) {
        void syncPresence();
      }
    };

    const onPresenceUpdate = () => {
      void syncPresence();
    };

    window.addEventListener("storage", onStorage);
    window.addEventListener("presence-activity-updated", onPresenceUpdate);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("presence-activity-updated", onPresenceUpdate);
      supabase.removeChannel(channel);
    };
  }, [location.pathname, user]);

  return null;
};

export default UserPresenceTracker;

