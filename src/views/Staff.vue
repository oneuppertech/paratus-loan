<script setup lang="ts">
import { ref, computed, onMounted, reactive } from "vue";
import { rows, rpc, edge, type Row } from "../services/api";
import { useSession } from "../stores/session";
import { staffRoles, permissionNames } from "../data/permissions";
import ActionDialog from "../components/ActionDialog.vue";
import Records from "../components/Records.vue";
const s = useSession(),
  profiles = ref<Row[]>([]),
  roles = ref<Row[]>([]),
  error = ref(""),
  message = ref(""),
  busy = ref(false),
  loading = ref(true),
  editOpen = ref(false),
  inviteOpen = ref(false),
  permOpen = ref(false),
  selected = ref<Row>(),
  role = ref("reviewer"),
  active = ref(true),
  permissions = ref<string[]>([]),
  roleName = ref("reviewer"),
  invite = reactive({ name: "", email: "", role: "reviewer" }),
  tab = ref("staff");
const manage = computed(() => s.can("users.manage"));
const users = computed(() =>
  profiles.value.filter((p) =>
    tab.value === "customers" ? p.role === "customer" : p.role !== "customer",
  ),
);
const cols = [
  { key: "id", label: "Account ID" },
  { key: "full_name", label: "Name" },
  { key: "role", label: "Role" },
  { key: "active", label: "Active" },
];
async function load() {
  loading.value = true;
  try {
    profiles.value = await rows("profiles");
    roles.value = await rows("role_permissions");
  } finally {
    loading.value = false;
  }
}
async function run(fn: () => Promise<any>, msg: string) {
  busy.value = true;
  error.value = "";
  message.value = "";
  try {
    await fn();
    await load();
    message.value = msg;
  } catch (e: any) {
    error.value = e.message;
  } finally {
    busy.value = false;
  }
}
function edit(p: Row) {
  selected.value = p;
  role.value = p.role;
  active.value = p.active;
  editOpen.value = true;
}
function choose(r: Row) {
  roleName.value = r.role;
  permissions.value = [...r.permissions];
  permOpen.value = true;
}
onMounted(() => run(load, ""));
</script>
<template>
  <div class="page-heading">
    <div>
      <h1>User management</h1>
      <p>Staff accounts, customer access and lending role permissions.</p>
    </div>
    <button v-if="manage" class="primary" @click="inviteOpen = true">
      Invite staff
    </button>
  </div>
  <div
    v-if="error && !editOpen && !permOpen && !inviteOpen"
    class="alert error"
  >
    {{ error }}
  </div>
  <div v-if="message" class="alert success">{{ message }}</div>
  <v-skeleton-loader v-if="loading" type="card,table" /><template v-else
    ><v-tabs v-model="tab" color="primary"
      ><v-tab value="staff">Staffs</v-tab
      ><v-tab value="customers">Customers</v-tab
      ><v-tab value="roles">Roles & permissions</v-tab></v-tabs
    >
    <div v-if="tab !== 'roles'" class="card mt-4">
      <Records :records="users" :columns="cols" actions
        ><template #actions="{ row }"
          ><button
            v-if="
              manage &&
              row.id !== s.profile?.id &&
              (s.profile?.role === 'super_admin' ||
                !['admin', 'super_admin'].includes(row.role))
            "
            class="secondary"
            @click="edit(row)"
          >
            Manage
          </button></template
        ></Records
      ><ActionDialog v-model="editOpen" hide-trigger title="Manage account"
        ><div v-if="error" class="alert error">{{ error }}</div>
        <p>{{ selected?.full_name }}</p>
        <BrandSelect
          v-if="selected?.role !== 'customer'"
          v-model="role"
          :items="
            staffRoles.filter(
              (r) =>
                s.profile?.role === 'super_admin' ||
                !['admin', 'super_admin'].includes(r),
            )
          "
          label="Role"
          variant="outlined"
        /><v-switch
          v-model="active"
          label="Account active"
          color="primary"
        /><button
          class="primary"
          :disabled="busy"
          @click="
            run(async () => {
              await rpc(
                selected?.role === 'customer'
                  ? 'set_customer_active'
                  : 'set_staff',
                selected?.role === 'customer'
                  ? { p_id: selected.id, p_active: active }
                  : { p_id: selected!.id, p_role: role, p_active: active },
              );
              editOpen = false;
            }, 'Access updated')
          "
        >
          Save changes</button
        ><button
          v-if="
            selected?.role !== 'customer' && selected?.role !== 'super_admin'
          "
          class="secondary"
          :disabled="busy"
          @click="
            run(
              () => edge('staff-admin', { action: 'reset', id: selected!.id }),
              'Recovery email requested',
            )
          "
        >
          Send password reset
        </button></ActionDialog
      >
    </div>
    <div v-else class="card mt-4">
      <h2>Role permissions</h2>
      <p>
        Super administrator is protected. Page access and action permissions are
        separate.
      </p>
      <div v-for="r in roles" :key="r.role" class="checkline">
        <div>
          <b>{{ r.role.replaceAll("_", " ") }}</b>
          <p>{{ r.permissions.length }} permissions</p>
        </div>
        <button
          v-if="s.profile?.role === 'super_admin'"
          class="secondary"
          @click="choose(r)"
        >
          Edit
        </button>
      </div>
      <ActionDialog v-model="permOpen" hide-trigger title="Role permissions"
        ><div v-if="error" class="alert error">{{ error }}</div>
        <h3>{{ roleName.replaceAll("_", " ") }}</h3>
        <v-checkbox
          v-for="p in permissionNames.filter(
            (x) => x !== 'users.manage' || roleName === 'admin',
          )"
          :key="p"
          v-model="permissions"
          :value="p"
          :label="p.replaceAll('.', ' / ').replaceAll('-', ' ')"
          hide-details
          density="compact"
        /><button
          class="primary"
          :disabled="busy"
          @click="
            run(async () => {
              await rpc('set_role_permissions', {
                p_role: roleName,
                p_permissions: permissions,
              });
              permOpen = false;
            }, 'Permissions updated')
          "
        >
          Save permissions
        </button></ActionDialog
      >
    </div></template
  ><ActionDialog v-model="inviteOpen" hide-trigger title="Invite staff"
    ><div v-if="error" class="alert error">{{ error }}</div>
    <BrandTextField
      v-model="invite.name"
      label="Full name"
      variant="outlined"
    /><BrandTextField
      v-model="invite.email"
      label="Work email"
      type="email"
      variant="outlined"
    /><BrandSelect
      v-model="invite.role"
      :items="
        staffRoles.filter(
          (r) =>
            r !== 'super_admin' &&
            (r !== 'admin' || s.profile?.role === 'super_admin'),
        )
      "
      label="Role"
      variant="outlined"
    /><button
      class="primary"
      :disabled="busy || !invite.name || !invite.email"
      @click="
        run(async () => {
          await edge('staff-admin', { action: 'invite', ...invite });
          inviteOpen = false;
        }, 'Staff invitation requested')
      "
    >
      Invite
    </button></ActionDialog
  >
</template>
