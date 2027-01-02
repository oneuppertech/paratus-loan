<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'
import { rows, rpc, edge, demo, type Row } from '../services/api'
import { money } from '../utils/money.mjs'
import { useSession } from '../stores/session'
import ActionDialog from '../components/ActionDialog.vue'
import Records from '../components/Records.vue'

const s = useSession()

// Data
const facilities = ref<Row[]>([])
const funding = ref<Row[]>([])
const balance = ref<Row[]>([])
const history = ref<Row[]>([])

// Loading states
const loading = ref(true)
const loaded = ref(false)
const busy = ref(false)
const error = ref('')

// Dialog states
const dialog = ref(false)
const check = ref(false)
const selected = ref<Row>()

// Funding form
const id = ref('')
const amount = ref(0)
const reference = ref('')

// Permissions
const allowed = computed(() => s.can('wallet'))

// Paystack balance
const ngnBalance = computed(() => {
  return balance.value.find(b => b.currency === 'NGN')?.balance ?? null
})

// Paystack environment
const environment = computed(() => {
  if (demo) return 'demo'

  return history.value.find(item => item.domain)?.domain || ''
})

// Form validation
const validFunding = computed(() => {
  const value = Number(amount.value)

  return (
    !!id.value &&
    Number.isFinite(value) &&
    value > 0 &&
    Number.isSafeInteger(Math.round(value * 100)) &&
    !!reference.value.trim()
  )
})

// Format Paystack history
const walletHistory = computed(() =>
  history.value.map(item => {
    const difference = Number(
      item.difference ?? (demo ? item.amount : 0) ?? 0
    )

    return {
      ...item,

      ledger_id: item.id,

      difference,

      activity:
        difference > 0
          ? 'Inflow'
          : difference < 0
            ? 'Outflow'
            : 'No change',

      description:
        item.reason ||
        item.model_responsible ||
        'Balance change',

      formatted_date: item.createdAt
        ? new Date(item.createdAt).toLocaleString('en-NG', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            timeZone: 'Africa/Lagos'
          })
        : '—'
    }
  })
)

// Load all wallet data together
async function load() {
  loading.value = true
  loaded.value = false
  error.value = ''

  try {
    const [facilityData, fundingData, walletData] =
      await Promise.all([
        rows('facilities'),
        rows('wallet_funding'),
        edge('paystack-wallet', {})
      ])

    if (
      !Array.isArray(walletData?.balance) ||
      !Array.isArray(walletData?.history) ||
      walletData?.warnings?.length
    ) {
      throw new Error(
        walletData?.warnings?.join(' • ') ||
        'Unable to retrieve complete wallet information'
      )
    }

    facilities.value = facilityData
    funding.value = fundingData
    balance.value = walletData.balance
    history.value = walletData.history

    loaded.value = true
  } catch (e: any) {
    error.value = e.message || 'Unable to load wallet information'
  } finally {
    loading.value = false
  }
}

// Execute financial operations and refresh
async function run(f: () => Promise<any>) {
  if (busy.value) return

  busy.value = true
  error.value = ''

  try {
    await f()
    await load()
  } catch (e: any) {
    error.value = e.message || 'Operation failed'
  } finally {
    busy.value = false
  }
}

// Reset funding form
function openFundingDialog() {
  id.value = ''
  amount.value = 0
  reference.value = ''
  dialog.value = true
}

// Create funding request
async function submitFunding() {
  if (!validFunding.value) return

  await run(async () => {
    await rpc('request_wallet_funding', {
      p_facility: id.value,
      p_amount: Math.round(Number(amount.value) * 100),
      p_reference: reference.value.trim()
    })

    dialog.value = false
  })
}

// Check review permission
function canReview(row: Row) {
  return (
    s.can('wallet.check') &&
    row.status === 'pending' &&
    (
      row.maker !== s.profile?.id ||
      s.profile?.role === 'super_admin'
    )
  )
}

// Open review dialog
function openReview(row: Row) {
  if (!canReview(row)) return

  selected.value = row
  check.value = true
}

// Approve or reject funding
async function reviewFunding(approve: boolean) {
  if (!selected.value || !canReview(selected.value)) return

  await run(async () => {
    await rpc('check_wallet_funding', {
      p_id: selected.value!.id,
      p_approve: approve
    })

    check.value = false
    selected.value = undefined
  })
}

// Initial page load
onMounted(() => {
  if (allowed.value) {
    load()
  } else {
    loading.value = false
  }
})
</script>

<template>
  <template v-if="allowed">

    <!-- ======================== -->
    <!-- PAGE SKELETONS -->
    <!-- ======================== -->

    <div v-if="loading" class="wallet-skeleton">

      <v-skeleton-loader
        type="heading, text"
        class="mb-4"
      />

      <v-skeleton-loader
        type="image"
        class="wallet-balance-skeleton mb-4"
      />

      <v-skeleton-loader
        type="article, actions"
        class="mb-4"
      />

      <v-skeleton-loader
        type="table-heading, table-thead, table-tbody"
        class="mb-4"
      />

      <v-skeleton-loader
        type="table-heading, table-thead, table-tbody"
      />
    </div>

    <!-- ======================== -->
    <!-- INITIAL LOADING ERROR -->
    <!-- ======================== -->

    <div v-else-if="!loaded" class="card wallet-error">

      <div class="error-icon">
        <i class="fas fa-circle-exclamation"></i>
      </div>

      <h2>Unable to load wallet</h2>

      <p>
        {{ error || 'Something went wrong while retrieving wallet information.' }}
      </p>

      <button class="primary mt-4" @click="load">
        <i class="fas fa-rotate-right"></i>
        Try again
      </button>

    </div>

    <!-- ======================== -->
    <!-- COMPLETE WALLET PAGE -->
    <!-- ======================== -->

    <template v-else>

      <!-- Page heading -->
      <div class="page-heading wallet-heading">

        <div>
          <h1>Funding wallet</h1>

          <p>
            Paystack balance and internal funding authorizations
          </p>
        </div>

        <button
          class="secondary"
          :disabled="busy || loading"
          @click="load"
        >
          <i class="fas fa-rotate-right"></i>
          Refresh
        </button>

      </div>

      <!-- Financial operation errors -->
      <div v-if="error" class="alert error">
        <i class="fas fa-circle-exclamation mr-2"></i>
        {{ error }}
      </div>

      <!-- ======================== -->
      <!-- PAYSTACK BALANCE -->
      <!-- ======================== -->

      <div class="hero ag-grad">

        <div>

          <div class="wallet-balance-label">
            <span>
              {{ demo ? 'Synthetic' : 'Actual Paystack' }}
              NGN balance
            </span>

            <span
              v-if="environment"
              class="wallet-mode"
            >
              <i class="fas fa-circle"></i>

              {{
                environment === 'demo'
                  ? 'Demo'
                  : environment === 'test'
                    ? 'Test Mode'
                    : environment === 'live'
                      ? 'Live Mode'
                      : environment
              }}
            </span>
          </div>

          <h2>
            {{
              ngnBalance !== null
                ? money(ngnBalance)
                : 'Unavailable'
            }}
          </h2>

          <p>
            Provider balance is independent of the internal facility limit.
          </p>

        </div>

        <i class="fas fa-wallet hero-icon"></i>

      </div>

      <!-- ======================== -->
      <!-- FUND PAYSTACK -->
      <!-- ======================== -->

      <div class="card">

        <div class="section-head">

          <div>
            <h2>Fund Paystack</h2>

            <p class="mt-2">
              Fund your Paystack balance using its authorized funding
              instructions. After confirmation, record the external
              funding reference and request approval to increase the
              internal facility.
            </p>
          </div>

        </div>

        <div class="wallet-actions">

          <a
            href="https://dashboard.paystack.com/"
            target="_blank"
            rel="noopener noreferrer"
            class="secondary"
          >
            <i class="fas fa-arrow-up-right-from-square"></i>
            Open Paystack funding dashboard
          </a>

          <button
            v-if="s.can('wallet.make')"
            class="primary"
            :disabled="busy"
            @click="openFundingDialog"
          >
            <i class="fas fa-plus"></i>
            Record confirmed funding
          </button>

        </div>

      </div>

      <!-- ======================== -->
      <!-- INTERNAL FUNDING HISTORY -->
      <!-- ======================== -->

      <div class="card">

        <div class="section-head">

          <div>
            <h2>Internal funding history</h2>

            <p>
              Manage funding requests, approvals and facility allocations.
            </p>
          </div>

          <RouterLink
            v-if="s.can('cashflow')"
            class="secondary"
            to="/admin/cashflow"
          >
            <i class="fas fa-chart-line"></i>
            Trace cash flow
          </RouterLink>

        </div>

        <Records
          :records="funding"
          :columns="[
            {
              key: 'tracking_id',
              label: 'Funding ID'
            },
            {
              key: 'reference',
              label: 'Reference'
            },
            {
              key: 'amount',
              label: 'Amount',
              money: true
            },
            {
              key: 'status',
              label: 'Status'
            }
          ]"
          actions
        >

          <template #actions="{ row }">

            <button
              v-if="canReview(row)"
              class="secondary"
              :disabled="busy"
              @click="openReview(row)"
            >
              <i class="fas fa-clipboard-check"></i>
              Review
            </button>

            <small
              v-else-if="
                row.status === 'pending' &&
                row.maker === s.profile?.id
              "
            >
              Awaiting independent review
            </small>

            <small v-else-if="row.test_self_review">
              Test self-review
            </small>

          </template>

        </Records>

      </div>

      <!-- ======================== -->
      <!-- PAYSTACK BALANCE HISTORY -->
      <!-- ======================== -->

      <div class="card">

        <div class="section-head">

          <div>
            <h2>Paystack balance history</h2>

            <p>
              Track wallet inflows, outflows and running balances.
            </p>
          </div>

          <span
            v-if="environment"
            :class="[
              'badge',
              environment === 'live' ? 'good' : 'warn'
            ]"
          >
            {{
              environment === 'demo'
                ? 'Demo'
                : environment === 'test'
                  ? 'Test Mode'
                  : environment === 'live'
                    ? 'Live Mode'
                    : environment
            }}
          </span>

        </div>

        <Records
          :records="walletHistory"
          :columns="[
            {
              key: 'ledger_id',
              label: 'Ledger ID'
            },
            {
              key: 'model_row',
              label: 'Resource ID'
            },
            {
              key: 'activity',
              label: 'Activity'
            },
            {
              key: 'model_responsible',
              label: 'Type'
            },
            {
              key: 'description',
              label: 'Description'
            },
            {
              key: 'difference',
              label: 'Amount',
              money: true
            },
            {
              key: 'balance',
              label: 'Balance After',
              money: true
            },
            {
              key: 'formatted_date',
              label: 'Date'
            }
          ]"
        />

      </div>

      <!-- ======================== -->
      <!-- RECORD FUNDING DIALOG -->
      <!-- ======================== -->

      <ActionDialog
        v-model="dialog"
        hide-trigger
        title="Record wallet funding"
      >

        <div class="wallet-dialog-form">

          <div class="funding-notice">

            <i class="fas fa-circle-info"></i>

            <p>
              Only record funding that has already been confirmed
              in your Paystack balance history.
            </p>

          </div>

          <div v-if="error" class="alert error">
            {{ error }}
          </div>

          <BrandSelect
            v-model="id"
            :items="facilities"
            item-title="name"
            item-value="id"
            label="Facility"
            variant="outlined"
          />

          <BrandTextField
            v-model.number="amount"
            type="number"
            min="0.01"
            step="0.01"
            label="Confirmed amount (₦)"
            variant="outlined"
          />

          <BrandTextField
            v-model="reference"
            label="External funding reference"
            variant="outlined"
          />

          <div class="wallet-dialog-actions">

            <button
              class="secondary"
              :disabled="busy"
              @click="dialog = false"
            >
              Cancel
            </button>

            <button
              class="primary"
              :disabled="busy || !validFunding"
              @click="submitFunding"
            >

              <i
                :class="
                  busy
                    ? 'fas fa-spinner fa-spin'
                    : 'fas fa-paper-plane'
                "
              ></i>

              {{ busy ? 'Submitting...' : 'Request approval' }}

            </button>

          </div>

        </div>

      </ActionDialog>

      <!-- ======================== -->
      <!-- FUNDING REVIEW DIALOG -->
      <!-- ======================== -->

      <ActionDialog
        v-model="check"
        hide-trigger
        title="Funding review"
      >

        <div class="wallet-dialog-form">

          <template v-if="selected">

            <div
              v-if="selected.maker === s.profile?.id"
              class="funding-notice"
            >

              <i class="fas fa-triangle-exclamation"></i>

              <p>
                You created this request. Self-approval is available
                only when the temporary Super Admin test exception is
                enabled in the backend.
              </p>

            </div>

            <div v-if="error" class="alert error">
              {{ error }}
            </div>

            <div class="funding-review-summary">

              <div class="checkline">
                <span>Funding ID</span>
                <b>{{ selected.tracking_id }}</b>
              </div>

              <div class="checkline">
                <span>Reference</span>
                <b>{{ selected.reference }}</b>
              </div>

              <div class="checkline">
                <span>Amount</span>

                <b class="funding-review-amount">
                  {{ money(selected.amount) }}
                </b>
              </div>

              <div class="checkline">
                <span>Status</span>
                <span class="badge warn">Pending</span>
              </div>

            </div>

            <p class="mt-3">
              Verify the funding reference and amount against the
              Paystack balance statement before approving.
            </p>

            <div class="wallet-dialog-actions">

              <button
                class="danger"
                :disabled="busy"
                @click="reviewFunding(false)"
              >
                <i class="fas fa-times-circle"></i>
                Reject
              </button>

              <button
                class="primary"
                :disabled="busy"
                @click="reviewFunding(true)"
              >

                <i
                  :class="
                    busy
                      ? 'fas fa-spinner fa-spin'
                      : 'fas fa-check-circle'
                  "
                ></i>

                {{ busy ? 'Processing...' : 'Approve funding' }}

              </button>

            </div>

          </template>

        </div>

      </ActionDialog>

    </template>

  </template>

  <!-- ======================== -->
  <!-- ACCESS DENIED -->
  <!-- ======================== -->

  <div v-else class="card wallet-error">

    <div class="error-icon">
      <i class="fas fa-lock"></i>
    </div>

    <h2>Access restricted</h2>

    <p>
      You do not have permission to access the funding wallet.
    </p>

  </div>

</template>

<style scoped>
/* Skeleton loaders */

.wallet-skeleton :deep(.v-skeleton-loader) {
  border-radius: 17px;
  border: 1px solid #f0e1e1;
  background-color: #ffffff;
  overflow: hidden;
}

.wallet-balance-skeleton :deep(.v-skeleton-loader__image) {
  height: 180px;
}

/* Loading errors */

.wallet-error {
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  text-align: center;
  min-height: 300px;
  padding: 30px;
}

.error-icon {
  width: 64px;
  height: 64px;
  display: grid;
  place-items: center;
  border-radius: 18px;
  background: #fff0f0;
  color: #d90b0b;
  font-size: 26px;
  margin-bottom: 16px;
}

/* Wallet balance */

.wallet-balance-label {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 8px;
}

.wallet-mode {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: rgba(255, 255, 255, 0.15);
  border: 1px solid rgba(255, 255, 255, 0.25);
  padding: 5px 10px;
  border-radius: 20px;
  font-weight: 700;
  font-size: 11px !important;
}

.wallet-mode i {
  font-size: 7px;
}

/* Buttons */

.wallet-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 16px;
}

/* Dialogs */

.wallet-dialog-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.wallet-dialog-form :deep(.brand-field) {
  margin-bottom: 0;
}

.funding-notice {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  background: #fff5f5;
  border: 1px solid #fbe0e0;
  border-radius: 12px;
  padding: 14px;
  margin-bottom: 8px;
}

.funding-notice i {
  color: #d90b0b;
  margin-top: 3px;
  flex-shrink: 0;
}

.funding-notice p {
  font-size: 13px;
  color: #695557;
}

.wallet-dialog-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 12px;
}

.funding-review-summary {
  border: 1px solid #f0e1e1;
  border-radius: 14px;
  padding: 5px 14px;
}

.funding-review-summary .checkline:last-child {
  border-bottom: none;
}

.funding-review-summary b {
  text-align: right;
  overflow-wrap: anywhere;
}

.funding-review-amount {
  font-size: 18px;
  color: #d90b0b;
}

/* Mobile responsiveness */

@media (max-width: 600px) {
  .wallet-heading {
    align-items: center;
    flex-wrap: wrap;
  }

  .wallet-heading .secondary {
    font-size: 13px !important;
  }

  .wallet-actions {
    flex-direction: column;
    align-items: stretch;
    gap: 10px;
  }

  .wallet-actions > * {
    width: 100%;
    min-height: 46px;
  }

  .wallet-dialog-actions {
    flex-wrap: wrap;
  }

  .wallet-dialog-actions > * {
    flex: 1;
    min-height: 46px;
  }

  .wallet-balance-skeleton :deep(.v-skeleton-loader__image) {
    height: 155px;
  }

  .wallet-error {
    min-height: 250px;
    padding: 20px;
  }

  .funding-review-summary {
    padding: 5px 10px;
  }
}
</style>