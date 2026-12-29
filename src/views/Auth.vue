<script setup lang="ts">
import { ref, computed } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useSession } from "../stores/session";
import { demo, supabase, unwrap, resetDemo } from "../services/api";
import { ElMessage } from "element-plus";
import logo from "../assets/paratus-logo.jpeg";
const s = useSession(),
  router = useRouter(),
  route = useRoute(),
  mode = ref("login"),
  name = ref(""),
  email = ref(""),
  password = ref(""),
  busy = ref(false);
const reset = computed(() => route.path === "/reset-password");
async function go(id: string) {
  await s.enterDemo(id);
  router.push(s.staff ? "/admin/overview" : "/dashboard");
}
async function submit() {
  busy.value = true;
  try {
    if (reset.value) {
      unwrap(await supabase!.auth.updateUser({ password: password.value }));
      ElMessage.success("Password updated");
      router.push("/login");
    } else if (mode.value === "forgot") {
      unwrap(
        await supabase!.auth.resetPasswordForEmail(email.value, {
          redirectTo: location.origin + "/reset-password",
        }),
      );
      ElMessage.success("Check your email");
    } else if (mode.value === 'signup') {
  await s.signup(name.value, email.value, password.value)

  ElMessage.success('Account created successfully')

  if (s.profile) {
    await router.replace('/profile')
  } else {
    mode.value = 'login'
  }
}else {
      await s.login(email.value, password.value);
      router.push(s.staff ? "/admin/overview" : "/dashboard");
    }
  } catch (e: any) {
    ElMessage.error(e.message);
  } finally {
    busy.value = false;
  }
}
</script>
<template>
  <div class="auth-wrap">
    <div class="auth-art ag-grad">
      <img :src="logo" alt="Paratus" />
      <div>
        <div class="eyebrow">PARATUS LOANS</div>
        <h1>Finance your<br />next chapter.</h1>
        <p>
          Apply, track and repay at your own pace. One secure place for your
          borrowing journey.
        </p>
        <div class="art-icon">
          <i class="fa-solid fa-hand-holding-dollar"></i>
        </div>
      </div>
      <small>Clear terms. Responsible lending.</small>
    </div>
    <div class="auth-panel">
      <img :src="logo" class="auth-logo" alt="Paratus" />
      <h1>
        {{
          reset
            ? "Set your password"
            : mode === "signup"
              ? "Create your account"
              : mode === "forgot"
                ? "Reset your password"
                : "Welcome back"
        }}
      </h1>
      <p>Manage your loans with Paratus.</p>
      <div v-if="demo" class="stack mt-6">
        <button class="primary" @click="go('customer')">
          Explore customer demo <i class="fa-solid fa-arrow-right"></i></button
        ><button class="secondary" @click="go('admin')">
          Explore admin demo</button
        ><button class="secondary" @click="go('checker')">
          Explore finance checker</button
        ><button
          class="text-link"
          @click="
            resetDemo();
            ElMessage.success('Demo reset');
          "
        >
          Reset synthetic data
        </button>
      </div>
      <form v-else class="stack mt-6" @submit.prevent="submit">
        <label v-if="mode === 'signup' && !reset"
          >Full name<input v-model="name" required autocomplete="name" /></label
        ><label v-if="!reset"
          >Email<input
            v-model="email"
            type="email"
            required
            autocomplete="email" /></label
        ><label v-if="mode !== 'forgot' || reset"
          >Password<input
            v-model="password"
            type="password"
            required
            minlength="8"
            :autocomplete="
              mode === 'login' ? 'current-password' : 'new-password'
            " /></label
        ><button class="primary" :disabled="busy">
          {{
            busy
              ? "Please wait…"
              : reset
                ? "Update password"
                : mode === "signup"
                  ? "Create account"
                  : mode === "forgot"
                    ? "Send reset link"
                    : "Sign in"
          }}</button
        ><button
          v-if="!reset"
          type="button"
          class="text-link"
          @click="mode = mode === 'signup' ? 'login' : 'signup'"
        >
          {{
            mode === "signup"
              ? "Already have an account? Sign in"
              : "Create an account"
          }}</button
        ><button
          v-if="!reset"
          type="button"
          class="text-link"
          @click="mode = mode === 'forgot' ? 'login' : 'forgot'"
        >
          {{ mode === "forgot" ? "Back to login" : "Forgot password?" }}
        </button>
      </form>
    </div>
  </div>
</template>
