import { defineStore } from "pinia";
import { demo, rows, supabase, unwrap, type Row } from "../services/api";
export const useSession = defineStore("session", {
  state: () => ({ profile: null as Row | null, ready: false }),
  getters: { staff: (s) => !!s.profile && s.profile.role !== "customer" },
  actions: {
    async init() {
      if (demo) {
        const u = localStorage.getItem("paratus-demo-user");
        this.profile =
          (await rows("profiles")).find((x: Row) => x.id === u) || null;
      } else {
        const s = unwrap(await supabase!.auth.getSession());
        if (s.session) {
          this.profile = unwrap(
            await supabase!
              .from("profiles")
              .select("*")
              .eq("id", s.session.user.id)
              .single(),
          );
          if (!this.profile?.active) {
            await supabase!.auth.signOut();
            this.profile = null;
          }
        }
      }
      this.ready = true;
    },
    async enterDemo(id: string) {
      if (!demo) throw new Error("Demo disabled");
      localStorage.setItem("paratus-demo-user", id);
      await this.init();
    },
    async login(email: string, password: string) {
      unwrap(await supabase!.auth.signInWithPassword({ email, password }));
      await this.init();
    },
   async signup(name: string, email: string, password: string) {
  const data = unwrap(
    await supabase!.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
      options: {
        data: {
          full_name: name.trim()
        }
      }
    })
  )

  await this.init()

  return data
},
    async logout() {
      if (demo) localStorage.removeItem("paratus-demo-user");
      else unwrap(await supabase!.auth.signOut());
      this.profile = null;
    },
  },
});
