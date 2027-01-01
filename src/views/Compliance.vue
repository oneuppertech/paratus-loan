<script setup lang="ts">
import { ref, reactive, computed, onMounted, watch } from "vue";
import { useSession } from "../stores/session";
import {
  rows,
  rpc,
  edge,
  uploadEvidence,
  openDocument,
  downloadDocument,
  demo,
  type Row,
} from "../services/api";
import ActionDialog from "../components/ActionDialog.vue";
import Records from "../components/Records.vue";
import DateField from "../components/DateField.vue";
import nigeria from "../data/nigeria.json";
import Camera from "../components/Camera.vue";
import {
  documentOptions,
  docLabel,
  documentQualifies,
} from "../data/documentSettings";
const s = useSession(),
  data = reactive<Record<string, Row[]>>({}),
  loading = ref(true),
  busy = ref(false),
  error = ref(""),
  message = ref(""),
  dialog = ref(false),
  review = ref(false),
  loanReview = ref(false),
  step = ref(1),
  tab = ref("customers"),
  selected = ref<Row>(),
  loan = ref<Row>();
const own = computed(
    () => data.compliance_cases?.find((x) => x.id === s.profile?.id) || {},
  ),
  details = reactive<Row>({
  country: 'Nigeria',
  nationality: 'Nigeria',
  employment: 'Employed',
  pep: 'No'
}),
  decl = reactive<Row>({}),
  checks = ["privacy", "terms", "accuracy", "credit", "fees"],
  titles = [
    "Personal & consent",
    "Identity & biometrics",
    "Address",
    "Employment",
    "Next of kin & bank",
    "Documents & submit",
  ];
const states = Object.keys(nigeria);
const lgas = computed(
  () => nigeria[details.state as keyof typeof nigeria] || [],
);
watch(
  () => details.state,
  () => {
    if (!lgas.value.includes(details.lga)) details.lga = "";
  },
  { flush: "sync" },
);
const required = computed<string[]>(
  () => data.app_settings?.[0]?.required_documents || [],
);
const missingRequired = computed(() =>
  required.value.filter(
    (k) =>
      !mine("documents").some(
        (d) =>
          d.customer_id === s.profile?.id &&
          d.kind === k &&
          documentQualifies(d, own.value.status === "approved"),
      ),
  ),
);
const docReview = ref(false),
  reviewDoc = ref<Row>();
const bvn = ref(""),
  nin = ref(""),
  otp = ref(""),
  sms = ref(""),
  bank = reactive({ code: "", number: "", name: "" }),
  kind = ref("identity"),
  issued = ref(""),
  file = ref<File>(),
  gps = ref<{ lat: number; lng: number }>(),
  status = ref("under_review"),
  comments = ref(""),
  gstatus = ref("pending"),
  credit = ref(false),
  screen = ref(false),
  media = ref(false);
watch(dialog, (v) => {
  if (!v) {
    bvn.value = "";
    nin.value = "";
    otp.value = "";
    sms.value = "";
  }
});
const options = documentOptions.map((x) => x.value);
const requestReview = ref(false),
  profileRequest = ref<Row>(),
  profileNotes = ref("");
const statuses = [
  "under_review",
  "needs_info",
  "approved",
  "rejected",
  "escalated",
  "on_hold",
];
const mine = (k: string) => data[k] || [],
  cols = (...p: [string, string][]) =>
    p.map(([key, label]) => ({ key, label }));
async function load() {
  const tables = [
    "compliance_cases",
    "documents",
    "kyc_sessions",
    "bank_accounts",
    "loan_compliance",
    "app_settings",
    "profile_change_requests",
  ];
  await Promise.all(tables.map(async (t) => (data[t] = await rows(t))));
  if (!s.staff && !dialog.value) {
    Object.assign(details, own.value.details || {});
    Object.assign(decl, own.value.declarations || {});
  }
}
async function run(f: () => Promise<any>, msg = "Saved") {
  busy.value = true;
  error.value = "";
  message.value = "";
  try {
    await f();
    await load();
    message.value = msg;
  } catch (e: any) {
    error.value = e.message;
  } finally {
    busy.value = false;
  }
}
onMounted(async () => {
  try {
    await load();
  } catch (e: any) {
    error.value = e.message;
  } finally {
    loading.value = false;
  }
});
const checksEnabled = computed(
  () =>
    data.app_settings?.[0]?.verification_checks || [
      "email",
      "identity",
      "phone",
      "face",
    ],
);
const enabled = (key: string) => checksEnabled.value.includes(key);
const guarantorEnabled = computed(
  () => data.app_settings?.[0]?.guarantor_required !== false,
);
const alerts = computed(() =>
  [
    ["email_verified", "Email OTP", "email"],
    ["bvn_verified", "BVN", "identity"],
    ["nin_verified", "NIN", "identity"],
    ["phone_verified", "Phone OTP", "phone"],
    [
      "biometric_verified",
      s.staff ? "Dojah face match / liveness" : "Face match / liveness check",
      "face",
    ],
  ].filter((a) => enabled(a[2])),
);
const fields: Record<
  number,
  { key: string; label: string; items?: string[]; type?: string }[]
> = {
  1: [
    { key: "first_name", label: "First name" },
    { key: "middle_name", label: "Middle name" },
    { key: "last_name", label: "Last name" },
    { key: "dob", label: "Date of birth", type: "date" },
    { key: "gender", label: "Gender", items: ["Female", "Male"] },
    { key: "origin", label: "State of origin", items: states },
    {
  key: 'nationality',
  label: 'Nationality',
  items: ['Nigeria']
},
    {
      key: "marital",
      label: "Marital status",
      items: ["Single", "Married", "Divorced", "Widowed"],
    },
    { key: "phone", label: "Registered phone", type: "tel" },
    { key: "pep", label: "Politically exposed person?", items: ["No", "Yes"] },
    { key: "pep_details", label: "PEP details (if applicable)" },
  ],
  3: [
    { key: "house", label: "House number" },
    { key: "street", label: "Street" },
    { key: "landmark", label: "Landmark" },
    { key: "bus_stop", label: "Nearest bus stop" },
    { key: "state", label: "State", items: states },
    { key: "lga", label: "Local government area", items: [] },
    { key: "country", label: "Country", items: ["Nigeria"] },
  ],
  4: [
    {
      key: "employment",
      label: "Employment",
      items: ["Employed", "Self-employed", "Other"],
    },
    { key: "company", label: "Company / business name" },
    { key: "company_address", label: "Company / business address" },
    { key: "job_title", label: "Job title / business activity" },
    { key: "official_email", label: "Official email", type: "email" },
    { key: "start_date", label: "Employment / business start", type: "date" },
    { key: "salary_date", label: "Salary payment day (1–31)", type: "number" },
    {
      key: "income",
      label: "Net monthly income in kobo (₦1 = 100)",
      type: "number",
    },
    {
      key: "income_range",
      label: "Net monthly salary range",
      items: [
        "Below ₦100,000",
        "₦100,000–₦250,000",
        "₦250,000–₦500,000",
        "Above ₦500,000",
      ],
    },
  ],
  5: [
    { key: "kin_name", label: "Next of kin full name" },
    { key: "kin_relation", label: "Relationship" },
    { key: "kin_phone", label: "Phone", type: "tel" },
    { key: "kin_address", label: "Address" },
  ],
};
async function next() {
  if (step.value === 2 && alerts.value.some((a) => !own.value[a[0]])) {
    error.value = "Complete verification to continue";
    return;
  }
  await run(async () => {
    if (step.value !== 2)
      await rpc("save_compliance", {
        p_details: Object.fromEntries(
          Object.entries(details).filter(
            ([k]) => !["id_number", "bvn", "nin"].includes(k),
          ),
        ),
        p_declarations: { ...decl },
      });
    step.value++;
  });
}
async function provider(action: string, extra: Row = {}) {
  await run(async () => {
    const res = await edge("compliance-provider", { action, ...extra });
    if (res.url) window.open(res.url, "_blank", "noopener,noreferrer");
    if (action === "biometric_status" && !res.ok)
      throw new Error("Face match / liveness checks are not yet verified");
  }, "Verification updated");
}
async function locationCapture(f: File) {
  file.value = f;
  kind.value = "address_photo";
  try {
    gps.value = await new Promise((resolve, reject) =>
      navigator.geolocation.getCurrentPosition(
        (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
        reject,
        { enableHighAccuracy: true, timeout: 15000 },
      ),
    );
    await sendDoc();
  } catch {
    error.value = "Camera photo needs GPS permission";
  }
}
async function sendDoc() {
  if (!file.value) return;
  await run(
    () =>
      uploadEvidence(
        kind.value,
        file.value!,
        s.profile!.id,
        issued.value || null,
        gps.value,
      ),
    "Evidence uploaded",
  );
  file.value = undefined;
}
function pick(c: Row) {
  selected.value = c;
  status.value = "under_review";
  comments.value = c.comments || "";
  review.value = true;
}
function pickLoan(c: Row) {
  loan.value = c;
  status.value = c.status;
  gstatus.value = c.guarantor_status;
  credit.value = !!c.credit_bureau;
  screen.value = !!c.screening;
  media.value = !!c.adverse_media;
  comments.value = c.findings || "";
  loanReview.value = true;
}
</script>
<template>
  <div class="page-heading">
    <div>
      <div class="eyebrow">PARATUS PAY</div>
      <h1>KYC and Compliance</h1>
      <p>
        {{
          s.staff
            ? "Onboarding, evidence and loan compliance desk"
            : "Verify your identity and prepare your account for borrowing."
        }}
      </p>
    </div>
    <button class="secondary" @click="run(load)">Refresh</button>
  </div>
  <div v-if="error" class="alert error">{{ error }}</div>
  <div v-if="message" class="alert success">{{ message }}</div>
  <v-skeleton-loader v-if="loading" type="card,article" /><template v-else>
    <template v-if="!s.staff"
      ><div class="hero ag-grad">
        <div>
          <span>Compliance status</span>
          <h2>{{ String(own.status || "draft").replaceAll("_", " ") }}</h2>
          <p>
            {{
              own.status === "approved"
                ? enabled("identity") && own.identity_linked === false
                  ? "Contact support to reopen your case for identity reverification before your next loan application."
                  : missingRequired.length
                    ? "New required documents need review. Contact support to reopen your case."
                    : "Your account is eligible for loan applications."
                : "Complete the checks and wait for the Compliance Team."
            }}
          </p>
        </div>
        <i class="fa-solid fa-shield-halved hero-icon"></i>
      </div>
      <div class="card">
        <div class="section-head">
          <h2>Verification checklist</h2>
          <button
            class="primary"
            v-if="
              ['draft', 'needs_info', 'rejected'].includes(
                own.status || 'draft',
              )
            "
            @click="
              step = 1;
              dialog = true;
            "
          >
            Complete KYC
          </button>
        </div>
        <div v-for="a in alerts" :key="a[0]" class="checkline">
          {{ a[1] }}
          <span :class="['badge', own[a[0]] ? 'good' : 'warn']">{{
            own[a[0]] ? "Verified" : "Pending"
          }}</span>
        </div>
        <p v-if="own.comments">{{ own.comments }}</p>
      </div>
      <div class="card">
        <h2>Uploaded documents</h2>
        <p v-if="required.length">
          <b>Required:</b> {{ required.map(docLabel).join(", ") }}.
        </p>
        <p v-else>No uploads are currently mandatory.</p>
        <p v-if="missingRequired.length" class="text-red-600">
          Missing, stale or unapproved:
          {{ missingRequired.map(docLabel).join(", ") }}
        </p>
        <p>
          Re-uploading replaces the current document while your case is
          editable. Approved cases are locked; contact support for corrections.
        </p>
        <div
          v-for="d in mine('documents').filter((d) => d.is_current !== false)"
          :key="d.id"
          class="checkline"
        >
          {{ docLabel(d.kind) }}
          <span class="badge neutral">{{ d.status }}</span
          ><button class="secondary" @click="run(() => openDocument(d.path))">
            View
          </button>
        </div>
        <p v-if="!mine('documents').length">No documents uploaded.</p>
      </div>
      <ActionDialog v-model="dialog" title="Customer onboarding" hide-trigger
        ><div class="wizard-head">
          <div class="wizard-progress">
            <span :style="{ width: (step / titles.length) * 100 + '%' }" />
          </div>
          <small>Step {{ step }} of {{ titles.length }}</small>
          <h2>{{ titles[step - 1] }}</h2>
        </div>
        <div v-if="error" class="alert error">{{ error }}</div>
        <div class="form-grid" v-if="fields[step]">
          <template v-for="f in fields[step]" :key="f.key"
            ><BrandSelect
              v-if="f.items"
              v-model="details[f.key]"
              :items="f.key === 'lga' ? lgas : f.items"
              :label="f.label"
              variant="outlined"
              density="comfortable"
              hide-details="auto" /><DateField
              v-else-if="f.type === 'date'"
              v-model="details[f.key]"
              :label="f.label" /><BrandTextField
              v-else
              v-model="details[f.key]"
              :label="f.label"
              :type="f.type || 'text'"
              variant="outlined"
              density="comfortable"
              hide-details="auto"
          /></template>
        </div>
        <div v-if="step === 1">
          <v-checkbox
            v-for="key in checks"
            :key="key"
            v-model="decl[key]"
            :label="
              (
                {
                  privacy:
                    'Consent to personal data, identity and biometric processing',
                  terms: 'Accept terms and conditions',
                  accuracy: 'Declare information accurate',
                  credit: 'Consent to credit bureau checks',
                  fees: 'Accept disclosed applicable fees',
                } as any
              )[key]
            "
            hide-details
            density="compact"
          />
        </div>
        <div v-if="step === 2" class="stack">
          <div v-if="enabled('email')" class="card">
            <h3>Email verification</h3>
            <p v-if="demo">Demo OTP: 123456</p>
            <BrandTextField
              v-model="otp"
              label="Email OTP"
              variant="outlined"
              maxlength="6"
            />
            <div class="row-actions">
              <button
                class="secondary"
                @click="provider('send_otp', { purpose: 'email' })"
              >
                Send code</button
              ><button
                class="primary"
                @click="provider('verify_otp', { purpose: 'email', code: otp })"
              >
                Verify code
              </button>
            </div>
          </div>
          <div v-if="enabled('identity')" class="card">
            <h3>Identity numbers</h3>
            <BrandTextField
              v-model="bvn"
              label="BVN (11 digits)"
              type="text"
              inputmode="numeric"
              autocomplete="off"
              variant="outlined"
              maxlength="11"
            /><BrandTextField
              v-model="nin"
              label="NIN (11 digits)"
              type="text"
              inputmode="numeric"
              autocomplete="off"
              variant="outlined"
              maxlength="11"
            /><button
              class="primary"
              @click="provider('identity', { bvn, nin })"
            >
              Verify BVN & NIN
            </button>
          </div>
          <div v-if="enabled('phone')" class="card">
            <h3>Verified phone</h3>
            <BrandTextField
              v-model="sms"
              label="SMS code"
              variant="outlined"
              maxlength="6"
            />
            <div class="row-actions">
              <button
                class="secondary"
                @click="provider('send_otp', { purpose: 'phone' })"
              >
                Send SMS</button
              ><button
                class="primary"
                @click="provider('verify_otp', { purpose: 'phone', code: sms })"
              >
                Verify phone
              </button>
            </div>
          </div>
          <div v-if="enabled('face')" class="card">
            <h3>Face match / liveness check</h3>
            <p>
              Complete the hosted camera check then return and check the result.
            </p>
            <div class="row-actions">
              <button
                class="primary"
                @click="provider('biometric_start', { bvn })"
              >
                Start face check</button
              ><button class="secondary" @click="provider('biometric_status')">
                Check result
              </button>
            </div>
          </div>
          <div v-for="a in alerts" :key="a[0]" class="checkline">
            {{ a[1] }}
            <span :class="['badge', own[a[0]] ? 'good' : 'warn']">{{
              own[a[0]] ? "Verified" : "Pending"
            }}</span>
          </div>
        </div>
        <div v-if="step === 5" class="card">
          <h3>Salary / operating account</h3>
          <BrandTextField
            v-model="bank.code"
            label="Paystack bank code"
            variant="outlined"
          /><BrandTextField
            v-model="bank.number"
            label="Account number"
            maxlength="10"
            variant="outlined"
          /><BrandTextField
            v-model="bank.name"
            label="Account name"
            variant="outlined"
          /><button
            class="primary"
            @click="
              run(async () => {
                const id = await rpc('save_bank', {
                  p_bank: bank.code,
                  p_number: bank.number,
                  p_name: bank.name,
                });
                await edge('bank-verify', { id });
              })
            "
          >
            Verify bank account
          </button>
          <div v-for="b in mine('bank_accounts')" :key="b.id">
            {{ b.account_name }} · {{ b.verified ? "Verified" : "Pending" }}
          </div>
        </div>
        <div v-if="step === 6" class="stack">
          <BrandSelect
            v-model="kind"
            :items="
              options.map((k) => ({
                title:
                  docLabel(k) +
                  (required.includes(k) ? ' · Required' : ' · Optional'),
                value: k,
              }))
            "
            label="Evidence type"
            variant="outlined"
          /><DateField
            v-if="['utility_bill', 'bank_statement'].includes(kind)"
            v-model="issued"
            label="Issue date"
          /><BrandFileInput
            label="Choose PDF or image"
            accept="application/pdf,image/*"
            variant="outlined"
            @update:model-value="
              (v: any) => (file = Array.isArray(v) ? v[0] : v)
            "
          /><button class="primary" :disabled="!file || busy" @click="sendDoc">
            Upload evidence
          </button>
          <p>
            <b>Required:</b>
            {{ required.length ? required.map(docLabel).join(", ") : "None" }}.
            Other documents are optional. Utility bills and bank statements must
            be dated within three months when provided. Re-uploading replaces
            the current version and requires a fresh review. Earlier versions
            are retained for audit.
          </p>
          <div v-for="k in required" :key="k" class="checkline">
            {{ docLabel(k) }}
            <span v-if="missingRequired.includes(k)" class="badge warn"
              >Missing / invalid</span
            ><span v-else class="badge good">Uploaded</span>
          </div>
          <div
            v-for="d in mine('documents').filter((d) => d.is_current !== false)"
            :key="d.id"
            class="checkline"
          >
            {{ docLabel(d.kind) }}
            <span class="badge neutral">{{ d.status }}</span
            ><button class="secondary" @click="run(() => openDocument(d.path))">
              View
            </button>
          </div>
          <details>
            <summary>Optional address photo</summary>
            <Camera mode="environment" @capture="locationCapture" />
          </details>
        </div>
        <div class="wizard-actions">
          <button
            class="secondary"
            :disabled="step === 1 || busy"
            @click="step--"
          >
            Back</button
          ><button
            v-if="step < 6"
            class="primary"
            :disabled="busy"
            @click="next"
          >
            Save & continue</button
          ><button
            v-else
            class="primary"
            :disabled="busy"
            @click="
              run(async () => {
                await rpc('submit_compliance');
                dialog = false;
              }, 'Submitted for review')
            "
          >
            Submit for review
          </button>
        </div></ActionDialog
      ></template
    >
    <template v-else
      ><div v-if="s.can('compliance.review')" class="card">
        <h2>Profile correction requests</h2>
        <Records
          :records="mine('profile_change_requests')"
          :columns="
            cols(
              ['customer_id', 'Customer'],
              ['reason', 'Request'],
              ['status', 'Status'],
            )
          "
          actions
          ><template #actions="{ row }"
            ><button
              v-if="row.status === 'pending'"
              class="secondary"
              @click="
                profileRequest = row;
                profileNotes = '';
                requestReview = true;
              "
            >
              Review
            </button></template
          ></Records
        >
      </div>
      <ActionDialog
        v-model="requestReview"
        hide-trigger
        title="Profile correction review"
        ><p>{{ profileRequest?.reason }}</p>
        <BrandTextarea
          v-model="profileNotes"
          label="Review notes"
          variant="outlined"
        />
        <div class="row-actions">
          <button
            v-for="approve in [true, false]"
            :key="String(approve)"
            :class="approve ? 'primary' : 'danger'"
            :disabled="busy || !profileNotes.trim()"
            @click="
              run(async () => {
                await rpc('review_profile_change', {
                  p_id: profileRequest!.id,
                  p_approve: approve,
                  p_notes: profileNotes,
                });
                requestReview = false;
              })
            "
          >
            {{ approve ? "Reopen profile" : "Reject" }}
          </button>
        </div></ActionDialog
      ><v-tabs v-model="tab" color="primary"
        ><v-tab value="customers">Customer KYC</v-tab
        ><v-tab value="loans">Loan & guarantor</v-tab
        ><v-tab value="documents">Documents</v-tab></v-tabs
      >
      <div class="card mt-4" v-if="tab === 'customers'">
        <Records
          :records="
            mine('compliance_cases').map((c) => ({
              ...c,
              name: [c.details?.first_name, c.details?.last_name].join(' '),
            }))
          "
          :columns="
            cols(
              ['name', 'Customer'],
              ['status', 'Status'],
              ['reviewed_at', 'Reviewed'],
            )
          "
          actions
          ><template #actions="{ row }"
            ><button
              class="secondary"
              v-if="s.can('compliance.review')"
              @click="pick(row)"
            >
              Review
            </button></template
          ></Records
        >
      </div>
      <div class="card mt-4" v-if="tab === 'loans'">
        <Records
          :records="mine('loan_compliance')"
          :columns="
            cols(
              ['id', 'Application'],
              ['status', 'Compliance'],
              ['guarantor_status', 'Guarantor'],
            )
          "
          actions
          ><template #actions="{ row }"
            ><button
              class="secondary"
              v-if="s.can('compliance.review')"
              @click="pickLoan(row)"
            >
              Review
            </button></template
          ></Records
        >
      </div>
      <div class="card mt-4" v-if="tab === 'documents'">
        <Records
          :records="mine('documents')"
          :columns="
            cols(
              ['customer_id', 'Customer'],
              ['kind', 'Document'],
              ['status', 'Status'],
              ['is_current', 'Current version'],
            )
          "
          actions
          ><template #actions="{ row }"
            ><button
              class="secondary"
              @click="run(() => openDocument(row.path))"
            >
              View</button
            ><button
              class="secondary"
              @click="run(() => downloadDocument(row.path))"
            >
              Download</button
            ><button
              v-if="row.is_current !== false && s.can('compliance.review')"
              class="secondary"
              @click="
                reviewDoc = row;
                docReview = true;
              "
            >
              Review
            </button></template
          ></Records
        >
      </div>
      <ActionDialog
        v-model="docReview"
        hide-trigger
        title="Review document evidence"
        ><p>
          {{ reviewDoc?.kind }} ·
          {{ reviewDoc?.issued_on || "No issue date" }} ·
          {{ reviewDoc?.status }}
        </p>
        <p v-if="reviewDoc?.latitude">
          GPS: {{ reviewDoc.latitude }}, {{ reviewDoc.longitude }}
        </p>
        <button
          class="secondary"
          @click="run(() => openDocument(reviewDoc!.path))"
        >
          Open private evidence
        </button>
        <div class="row-actions">
          <button
            class="primary"
            @click="
              run(async () => {
                await rpc('review_document', {
                  p_id: reviewDoc!.id,
                  p_approved: true,
                });
                docReview = false;
              })
            "
          >
            Approve</button
          ><button
            class="danger"
            @click="
              run(async () => {
                await rpc('review_document', {
                  p_id: reviewDoc!.id,
                  p_approved: false,
                });
                docReview = false;
              })
            "
          >
            Reject
          </button>
        </div></ActionDialog
      ><ActionDialog
        v-model="review"
        hide-trigger
        title="Review customer compliance"
        ><div v-if="selected">
          <div
            v-for="(v, k) in Object.fromEntries(
              Object.entries(selected.details || {}).filter(
                ([key]) => !['bvn', 'nin', 'id_number'].includes(key),
              ),
            )"
            :key="String(k)"
            class="checkline"
          >
            {{ String(k).replaceAll("_", " ") }} <b>{{ v }}</b>
          </div>
          <div v-for="a in alerts" :key="a[0]" class="checkline">
            {{ a[1] }} {{ selected[a[0]] ? "Verified" : "Pending" }}
          </div>
          <div
            v-for="d in mine('documents').filter(
              (d) => d.customer_id === selected?.id,
            )"
            :key="d.id"
            class="checkline"
          >
            {{ d.kind }} · {{ d.status }}
            <button class="secondary" @click="run(() => openDocument(d.path))">
              View
            </button>
          </div>
          <h3>Verified bank accounts</h3>
          <div
            v-for="b in mine('bank_accounts').filter(
              (b) => b.customer_id === selected?.id,
            )"
            :key="b.id"
            class="checkline"
          >
            {{ b.account_name }} · {{ b.account_number?.slice(-4) }}
            <b>{{ b.verified ? "Verified" : "Pending" }}</b>
          </div>
          <BrandSelect
            v-if="selected.status !== 'approved'"
            v-model="status"
            :items="statuses"
            label="Decision"
            variant="outlined"
          /><BrandTextarea
            v-model="comments"
            label="Findings and comments / reopen reason"
            variant="outlined"
          /><button
            v-if="selected.status === 'approved'"
            class="secondary"
            :disabled="busy || !comments"
            @click="
              run(async () => {
                await rpc('reopen_compliance', {
                  p_id: selected!.id,
                  p_reason: comments,
                });
                review = false;
              })
            "
          >
            Reopen for corrections / reverification</button
          ><button
            v-else
            class="primary"
            :disabled="busy || !comments"
            @click="
              run(async () => {
                await rpc('review_compliance', {
                  p_id: selected!.id,
                  p_status: status,
                  p_comments: comments,
                });
                review = false;
              })
            "
          >
            Save decision
          </button>
        </div></ActionDialog
      >
      <ActionDialog
        v-model="loanReview"
        hide-trigger
        title="Loan compliance & guarantor review"
        ><div v-if="loan">
          <template v-if="guarantorEnabled"
            ><h3>Guarantor</h3>
            <div
              v-for="(v, k) in loan.guarantor"
              :key="String(k)"
              class="checkline"
            >
              {{ k }} <b>{{ v }}</b>
            </div>
            <h3>Submitted declaration</h3>
            <button
              v-if="loan.guarantor_submission?.pdf_path"
              class="secondary"
              @click="
                run(() => openDocument(loan!.guarantor_submission.pdf_path))
              "
            >
              View signed PDF
            </button>
            <p v-if="!loan.guarantor_submission">Awaiting guarantor</p>
            <div
              v-for="(v, k) in loan.guarantor_submission"
              :key="String(k)"
              class="checkline"
            >
              {{ k }} <b>{{ v }}</b>
            </div>
            <BrandSelect
              v-model="gstatus"
              :items="[
                'pending',
                'submitted',
                'needs_info',
                'approved',
                'rejected',
              ]"
              label="Guarantor decision"
              variant="outlined" /></template
          ><v-checkbox
            v-model="credit"
            label="Credit bureau reviewed"
          /><v-checkbox
            v-model="screen"
            label="Customer screening reviewed"
          /><v-checkbox
            v-model="media"
            label="Adverse media reviewed"
          /><BrandSelect
            v-model="status"
            :items="statuses"
            label="Compliance decision"
            variant="outlined"
          /><BrandTextarea
            v-model="comments"
            label="Document references and review findings"
            variant="outlined"
          /><button
            class="primary"
            :disabled="busy || !comments"
            @click="
              run(async () => {
                await rpc('review_loan_compliance', {
                  p_id: loan!.id,
                  p_status: status,
                  p_guarantor_status: gstatus,
                  p_credit: credit,
                  p_screen: screen,
                  p_media: media,
                  p_findings: comments,
                });
                loanReview = false;
              })
            "
          >
            Save review
          </button>
        </div></ActionDialog
      ></template
    ></template
  >
</template>
