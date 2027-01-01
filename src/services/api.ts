import { createClient } from "@supabase/supabase-js";
import { quote } from "../utils/money.mjs";
import { roleDefaults, permissionNames } from "../data/permissions";
import {
  defaultRequired,
  documentOptions,
  documentQualifies,
} from "../data/documentSettings";
export const demo =
  import.meta.env.VITE_DEMO_MODE === 'true' ||
  import.meta.env.VITE_PREVIEW_DEMO_MODE === 'true' ||
  (!import.meta.env.VITE_SUPABASE_URL && import.meta.env.DEV)
export const supabase = demo
  ? null
  : createClient(
      import.meta.env.VITE_SUPABASE_URL,
      import.meta.env.VITE_SUPABASE_ANON_KEY,
    );
export type Row = Record<string, any>;
const uid = () => crypto.randomUUID(),
  now = () => new Date().toISOString();
const initial: Record<string, Row[]> = {
  profiles: [
    { id: "customer", full_name: "Ada Okafor", role: "customer", active: true },
    {
      id: "admin",
      full_name: "Chidi Admin",
      role: "super_admin",
      active: true,
    },
    { id: "checker", full_name: "Bola Finance", role: "finance", active: true },
  ],
  customers: [
    {
      id: "customer",
      phone: "08000000000",
      address: "Lagos",
      employment: "Employed",
      income: 35000000,
      consent_at: now(),
    },
  ],
  products: [
    {
      id: "personal",
      name: "Personal loan",
      description: "For everyday plans and unexpected expenses.",
      min_amount: 5000000,
      max_amount: 50000000,
      min_months: 1,
      max_months: 12,
      rate_bps: 250,
      fee: 100000,
      active: true,
    },
    {
      id: "business",
      name: "Business loan",
      description: "Working capital for your next milestone.",
      min_amount: 10000000,
      max_amount: 200000000,
      min_months: 3,
      max_months: 24,
      rate_bps: 200,
      fee: 250000,
      active: true,
    },
    {
      id: "salary",
      name: "Salary advance",
      description: "Bridge the gap between paydays.",
      min_amount: 2000000,
      max_amount: 20000000,
      min_months: 1,
      max_months: 3,
      rate_bps: 300,
      fee: 50000,
      active: true,
    },
  ],
  applications: [
    {
      id: "sample-app",
      customer_id: "customer",
      product_id: "personal",
      amount: 10000000,
      months: 3,
      purpose: "Home improvement",
      status: "funded",
      created_at: now(),
    },
  ],
  offers: [],
  loans: [
    {
      id: "sample-loan",
      customer_id: "customer",
      principal: 10000000,
      total: 10850000,
      outstanding: 8500000,
      status: "active",
      created_at: now(),
    },
  ],
  schedules: [
    {
      id: "schedule-1",
      loan_id: "sample-loan",
      installment: 1,
      due_date: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
      amount: 3600000,
      paid: 2350000,
    },
    {
      id: "schedule-2",
      loan_id: "sample-loan",
      installment: 2,
      due_date: new Date(Date.now() + 37 * 86400000).toISOString().slice(0, 10),
      amount: 3600000,
      paid: 0,
    },
    {
      id: "schedule-3",
      loan_id: "sample-loan",
      installment: 3,
      due_date: new Date(Date.now() + 67 * 86400000).toISOString().slice(0, 10),
      amount: 3650000,
      paid: 0,
    },
  ],
  documents: [],
  kyc_sessions: [],
  bank_accounts: [],
  payments: [
    {
      id: "pay-demo",
      reference: "DEMO-001",
      customer_id: "customer",
      loan_id: "sample-loan",
      amount: 2350000,
      allocated: 2350000,
      status: "successful",
      created_at: now(),
    },
  ],
  facilities: [
    {
      id: "facility",
      name: "Demo funding facility",
      limit_amount: 1000000000,
      used_amount: 10000000,
      active: true,
    },
  ],
  disbursements: [],
  agents: [],
  assignments: [],
  assessments: [],
  collections: [],
  notifications: [
    {
      id: "notice",
      customer_id: "customer",
      message: "Welcome to Paratus Loans.",
      created_at: now(),
    },
  ],
  tickets: [],
  audit_logs: [],
  webhook_events: [],
};
initial.role_permissions = Object.entries(roleDefaults).map(
  ([role, permissions]) => ({ role, permissions }),
);
initial.customer_preferences = [];
initial.profile_change_requests = [];
initial.cash_events = [];
initial.funding_allocations = [];
initial.app_settings = [
  {
    id: "00000000-0000-0000-0000-000000000001",
    support_phone: "",
    support_email: "",
    support_whatsapp: "",
    required_documents: [...defaultRequired],
    verification_checks: ["email", "identity", "phone", "face"],
    guarantor_required: true,
    guarantor_methods: ["in_app", "pdf", "invite"],
    guarantor_fields: [
      "name",
      "email",
      "phone",
      "relationship",
      "address",
      "employment",
      "signature",
    ],
    reports_enabled: true,
    audit_enabled: true,
    revision: 1,
  },
];
initial.compliance_cases = [
  { id: "customer", status: "draft", details: {}, declarations: {} },
];
initial.loan_compliance = [];
initial.virtual_accounts = [];
initial.virtual_receipts = [];
initial.wallet_funding = [];
initial.email_outbox = [];
initial.legal_acceptances = [];
initial.bureau_checks = [];
let memory: Record<string, Row[]> = structuredClone(initial);
if (demo) {
  try {
    const d = localStorage.getItem("paratus-pay-demo-v3");
    if (d) memory = JSON.parse(d);
    for (const [k, v] of Object.entries(initial))
      if (!memory[k]) memory[k] = structuredClone(v);
    memory.app_settings[0] = {
      ...initial.app_settings[0],
      ...memory.app_settings[0],
    };
  } catch {}
}
const persist = () => {
  if (demo) localStorage.setItem("paratus-pay-demo-v3", JSON.stringify(memory));
};
export function resetDemo() {
  memory = structuredClone(initial);
  persist();
}
export const unwrap = (r: any) => {
  if (r.error) throw new Error(r.error.message);
  return r.data;
};
export async function rows(table: string): Promise<Row[]> {
  const prefix: Record<string, string> = {
    customers: "CUS",
    applications: "APP",
    loans: "LON",
    payments: "PAY",
    disbursements: "DIS",
    wallet_funding: "FND",
    virtual_receipts: "REC",
  };
  return demo
    ? structuredClone(
        (memory[table] || []).map((r) =>
          prefix[table] ? { ...r, tracking_id: prefix[table] + "-" + r.id } : r,
        ),
      )
    : unwrap(await supabase!.from(table).select("*")) || [];
}
export async function save(table: string, row: Row) {
  if (!demo) {
    if (table === "assignments")
      return unwrap(await supabase!.from(table).upsert(row).select().single());
    const { id, ...fields } = row;
    return unwrap(
      await (
        id
          ? supabase!.from(table).update(fields).eq("id", id)
          : supabase!.from(table).insert(fields)
      )
        .select()
        .single(),
    );
  }
  let v = { ...row, id: row.id || uid() };
  const a = memory[table];
  const i = a.findIndex((r) => r.id === v.id);
  if (i >= 0) a[i] = { ...a[i], ...v };
  else a.push(v);
  persist();
  return v;
}
export async function rpc(name: string, p: Row = {}) {
  if (!demo) return unwrap(await supabase!.rpc(name, p));
  const who = localStorage.getItem("paratus-demo-user") || "customer";
  const add = (t: string, v: Row) => {
    const r = { id: uid(), created_at: now(), ...v };
    memory[t].push(r);
    return r;
  };
  const get = (t: string, id: string) => {
    const r = memory[t].find((v) => v.id === id);
    if (!r) throw new Error("Missing record");
    return r;
  };
  let value: any;
  const docsOk = (customer: string, approved: boolean) =>
    memory.app_settings[0].required_documents.every((k: string) =>
      memory.documents.some(
        (d) =>
          d.customer_id === customer &&
          d.kind === k &&
          documentQualifies(d, approved),
      ),
    );
  const settings = memory.app_settings[0],
    actor = memory.profiles.find((x) => x.id === who);
  const permissions = () =>
    (actor?.role === "super_admin"
      ? permissionNames
      : memory.role_permissions.find((x) => x.role === actor?.role)
          ?.permissions || []
    ).filter(
      (k: string) =>
        !(k === "reports" && !settings.reports_enabled) &&
        !(k === "audit" && !settings.audit_enabled) &&
        !(k === "guarantors" && !settings.guarantor_required),
    );
  const requirePerm = (key: string) => {
    if (!actor?.active || !permissions().includes(key))
      throw new Error("Permission denied");
  };
  const verified = (c: Row) =>
    settings.verification_checks.every((k: string) =>
      k === "email"
        ? c.email_verified
        : k === "identity"
          ? c.bvn_verified && c.nin_verified
          : k === "phone"
            ? c.phone_verified
            : c.biometric_verified,
    );
  switch (name) {
    case "my_permissions":
      return permissions();
    case "set_role_permissions":
      if (actor?.role !== "super_admin") throw new Error("Forbidden");
      Object.assign(memory.role_permissions.find((x) => x.role === p.p_role)!, {
        permissions: p.p_permissions,
      });
      break;
    case "set_customer_active":
      requirePerm("users.manage");
      get("profiles", p.p_id).active = p.p_active;
      break;
    case "update_operational_settings":
      requirePerm("settings.write");
      if (settings.revision !== p.p_revision)
        throw new Error("Settings changed");
      if (
        (p.p_checks.includes("phone") || p.p_checks.includes("face")) &&
        !p.p_checks.includes("identity")
      )
        throw new Error("Identity required for phone/face");
      if (p.p_guarantor && !p.p_methods.length)
        throw new Error("Select guarantor method");
      Object.assign(settings, {
        verification_checks: p.p_checks,
        guarantor_required: p.p_guarantor,
        guarantor_methods: p.p_methods,
        guarantor_fields: p.p_fields,
        reports_enabled: p.p_reports,
        audit_enabled: p.p_audit,
        revision: settings.revision + 1,
      });
      break;
    case "save_customer_preferences": {
      const r =
        memory.customer_preferences.find((x) => x.customer_id === who) ||
        add("customer_preferences", { customer_id: who });
      Object.assign(r, {
        preferred_name: p.p_name,
        alternate_phone: p.p_phone,
        contact_channel: p.p_channel,
      });
      break;
    }
    case "request_profile_change":
      if (
        memory.profile_change_requests.some(
          (x) => x.customer_id === who && x.status === "pending",
        )
      )
        throw new Error("Request already pending");
      value = add("profile_change_requests", {
        customer_id: who,
        reason: p.p_reason,
        status: "pending",
      }).id;
      break;
    case "review_profile_change": {
      requirePerm("compliance.review");
      const r = get("profile_change_requests", p.p_id);
      r.status = p.p_approve ? "approved" : "rejected";
      r.notes = p.p_notes;
      if (p.p_approve)
        Object.assign(get("compliance_cases", r.customer_id), {
          status: "needs_info",
          bvn_verified: false,
          nin_verified: false,
          phone_verified: false,
          biometric_verified: false,
        });
      break;
    }

    case "update_app_settings": {
      if (
        !memory.profiles.some(
          (x) =>
            x.id === who &&
            x.active &&
            ["admin", "super_admin"].includes(x.role),
        )
      )
        throw new Error("Forbidden");
      const setting = memory.app_settings[0];
      if (setting.revision !== p.p_revision)
        throw new Error("Settings changed; refresh");
      if (
        !Array.isArray(p.p_required_documents) ||
        !p.p_required_documents.every((x: string) =>
          documentOptions.some((d) => d.value === x),
        )
      )
        throw new Error("Invalid document selection");
      if (
        ![p.p_phone, p.p_whatsapp].every(
          (x) => !x || /^\+[1-9][0-9]{6,14}$/.test(x),
        ) ||
        (p.p_email &&
          !/^[A-Za-z0-9.!_+%-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(p.p_email))
      )
        throw new Error("Invalid support contact");
      Object.assign(setting, {
        support_phone: p.p_phone || "",
        support_email: p.p_email || "",
        support_whatsapp: p.p_whatsapp || "",
        required_documents: [...new Set(p.p_required_documents)],
        revision: setting.revision + 1,
        updated_at: now(),
      });
      value = setting.revision;
      break;
    }
    case "customer_contact":
      value = "demo@example.invalid";
      break;
    case "save_compliance":
      Object.assign(get("compliance_cases", who), {
        details: p.p_details,
        declarations: p.p_declarations,
        status: "draft",
      });
      break;
    case "register_evidence":
      for (const d of memory.documents.filter(
        (x) =>
          x.customer_id === who &&
          x.kind === p.p_kind &&
          x.is_current !== false,
      )) {
        d.is_current = false;
        d.replaced_at = now();
      }
      value = add("documents", {
        customer_id: who,
        kind: p.p_kind,
        path: p.p_path,
        is_current: true,
        issued_on: p.p_issued,
        latitude: p.p_lat,
        longitude: p.p_lng,
        status: "pending",
      }).id;
      break;
    case "submit_compliance": {
      const c = get("compliance_cases", who);
      if (!verified(c) || !docsOk(who, false))
        throw new Error("Complete verification and evidence");
      c.status = "pending_review";
      break;
    }
    case "reopen_compliance":
      Object.assign(get("compliance_cases", p.p_id), {
        status: "needs_info",
        comments: p.p_reason,
        bvn_verified: false,
        nin_verified: false,
        phone_verified: false,
        biometric_verified: false,
      });
      break;
    case "review_compliance": {
      const c = get("compliance_cases", p.p_id);
      if (p.p_status === "approved" && !docsOk(p.p_id, true))
        throw new Error("Approve required documents");
      Object.assign(c, {
        status: p.p_status,
        comments: p.p_comments,
        officer: who,
      });
      break;
    }
    case "save_loan_compliance": {
      const v = {
        id: p.p_id,
        customer_id: who,
        consents: p.p_consents,
        guarantor: p.p_guarantor,
        status: "pending_review",
        guarantor_status: "pending",
      };
      const i = memory.loan_compliance.findIndex((x) => x.id === p.p_id);
      if (i < 0) memory.loan_compliance.push(v);
      else memory.loan_compliance[i] = v;
      break;
    }
    case "review_loan_compliance": {
      const c = get("loan_compliance", p.p_id);
      if (
        p.p_status === "approved" &&
        (!p.p_credit ||
          !p.p_screen ||
          !p.p_media ||
          (settings.guarantor_required &&
            (p.p_guarantor_status !== "approved" || !c.guarantor_submission)))
      )
        throw new Error("Complete all checks");
      Object.assign(c, {
        status: p.p_status,
        guarantor_status: p.p_guarantor_status,
        findings: p.p_findings,
        credit_bureau: p.p_credit,
        screening: p.p_screen,
        adverse_media: p.p_media,
      });
      break;
    }
    case "request_wallet_funding":
      value = add("wallet_funding", {
        facility_id: p.p_facility,
        amount: p.p_amount,
        reference: p.p_reference,
        maker: who,
        status: "pending",
      }).id;
      break;
    case "check_wallet_funding": {
      const f = get("wallet_funding", p.p_id);
      if (f.maker === who || f.status !== "pending")
        throw new Error("Independent checker required");
      if (p.p_approve)
        get("facilities", f.facility_id).limit_amount += f.amount;
      f.status = p.p_approve ? "approved" : "rejected";
      f.checker = who;
      if (p.p_approve)
        add("cash_events", {
          event_type: "funding_confirmed",
          source_id: f.id,
          provider_reference: f.reference,
          amount: f.amount,
          direction: "in",
          occurred_at: now(),
        });
      break;
    }

    case "save_customer":
      Object.assign(get("customers", who), {
        phone: p.p_phone,
        address: p.p_address,
        employment: p.p_employment,
        income: p.p_income,
        consent_at: now(),
      });
      break;
    case "register_document":
      value = add("documents", {
        customer_id: who,
        kind: p.p_kind,
        path: p.p_path,
        status: "pending",
      }).id;
      break;
    case "save_bank":
      value = add("bank_accounts", {
        customer_id: who,
        bank_code: p.p_bank,
        account_number: p.p_number,
        account_name: p.p_name,
        verified: false,
      }).id;
      break;
    case "save_application": {
      if (get("compliance_cases", who).status !== "approved")
        throw new Error("KYC approval required");
      const r = {
        customer_id: who,
        product_id: p.p_product,
        amount: p.p_amount,
        months: p.p_months,
        purpose: p.p_purpose,
        status: "draft",
      };
      value = p.p_id
        ? (Object.assign(get("applications", p.p_id), r), p.p_id)
        : add("applications", r).id;
      break;
    }
    case "accept_application_terms":
      add("legal_acceptances", {
        application_id: p.p_id,
        customer_id: who,
        privacy_version: p.p_privacy_version,
        service_version: p.p_service_version,
      });
      break;
    case "submit_guarantor_details": {
      const c = get("loan_compliance", p.p_application);
      if (!p.p_data.consent) throw new Error("Guarantor consent required");
      c.guarantor_submission = {
        ...p.p_data,
        source: "customer_assisted_unverified",
      };
      c.guarantor_status = "submitted";
      break;
    }
    case "audit_bureau_copy":
      if (!get("loan_compliance", p.p_application).consents?.credit)
        throw new Error("Consent required");
      break;
    case "record_bureau_check":
      add("bureau_checks", {
        customer_id: p.p_customer,
        application_id: p.p_application,
        provider: p.p_provider,
        result: p.p_result,
        reference: p.p_reference,
        notes: p.p_notes,
        officer: who,
      });
      break;
    case "submit_application":
      if (!memory.legal_acceptances.some((x) => x.application_id === p.p_id))
        throw new Error("Accept policy and agreement first");
      if (!docsOk(who, true) || !verified(get("compliance_cases", who)))
        throw new Error("Complete demo KYC and documents first");
      get("applications", p.p_id).status = "submitted";
      break;
    case "review_document":
      get("documents", p.p_id).status = p.p_approved ? "approved" : "rejected";
      break;
    case "review_application": {
      const a = get("applications", p.p_id);
      if (!["submitted", "under_review"].includes(a.status))
        throw new Error("Invalid state");
      if (p.p_decision === "offered") {
        if (
          !memory.loan_compliance.some(
            (x) => x.id === a.id && x.status === "approved",
          )
        )
          throw new Error("Loan compliance required");
        if (
          !memory.assessments.some((x) => x.application_id === a.id) ||
          !docsOk(a.customer_id, true)
        )
          throw new Error("Assessment and approved documents required");
        const pr = get("products", a.product_id);
        add("offers", {
          application_id: a.id,
          customer_id: a.customer_id,
          ...quote(a.amount, a.months, pr.rate_bps, 0),
          fee: Math.round(a.amount / 100),
          net_disbursement: a.amount - Math.round(a.amount / 100),
          months: a.months,
          rate_bps: pr.rate_bps,
          expires_at: new Date(Date.now() + 7 * 86400000).toISOString(),
          agreement_text:
            "Demo agreement. Flat monthly interest and fee included.",
        });
      }
      a.status = p.p_decision;
      a.note = p.p_note;
      add("notifications", {
        customer_id: a.customer_id,
        message: "Application: " + a.status,
      });
      break;
    }
    case "accept_offer": {
      const o = get("offers", p.p_id);
      if (o.accepted_at || !p.p_consent) throw new Error("Offer unavailable");
      o.accepted_at = now();
      get("applications", o.application_id).status = "accepted";
      value = add("loans", {
        offer_id: o.id,
        customer_id: o.customer_id,
        principal: o.principal,
        net_disbursement: o.net_disbursement,
        total: o.total,
        outstanding: o.total,
        status: "awaiting_disbursement",
      }).id;
      break;
    }
    case "request_disbursement": {
      const l = get("loans", p.p_loan),
        b = get("bank_accounts", p.p_bank);
      if (
        l.status !== "awaiting_disbursement" ||
        !b.verified ||
        b.customer_id !== l.customer_id
      )
        throw new Error("Loan or verified bank account unavailable");
      if (memory.disbursements.some((d) => d.loan_id === p.p_loan))
        throw new Error("Already requested");
      value = add("disbursements", {
        loan_id: p.p_loan,
        facility_id: p.p_facility,
        bank_account_id: p.p_bank,
        maker: who,
        status: "pending",
        reference: "DEMO-" + uid(),
      }).id;
      break;
    }
    case "check_disbursement": {
      const d = get("disbursements", p.p_id);
      if (d.maker === who || d.status !== "pending")
        throw new Error("Independent checker required");
      if (p.p_approve) {
        const f = get("facilities", d.facility_id),
          l = get("loans", d.loan_id);
        if (!f.active || f.limit_amount - f.used_amount < l.principal)
          throw new Error("Insufficient facility");
        let rem = l.net_disbursement ?? l.principal;
        const plan: Row[] = [];
        for (const fund of memory.wallet_funding.filter(
          (x) => x.status === "approved" && x.facility_id === d.facility_id,
        )) {
          const available =
            fund.amount -
            memory.funding_allocations
              .filter(
                (x) => x.funding_id === fund.id && x.status !== "released",
              )
              .reduce((n, x) => n + x.amount, 0);
          const portion = Math.min(rem, Math.max(available, 0));
          if (portion > 0) {
            plan.push({
              funding_id: fund.id,
              disbursement_id: d.id,
              amount: portion,
              status: "reserved",
            });
            rem -= portion;
          }
        }
        if (rem) throw new Error("Insufficient traceable funding");
        for (const item of plan) add("funding_allocations", item);
        f.used_amount += l.principal;
      }
      d.checker = who;
      d.status = p.p_approve ? "approved" : "rejected";
      break;
    }
    case "create_ticket":
      add("tickets", {
        customer_id: who,
        subject: p.p_subject,
        message: p.p_message,
        status: "open",
      });
      break;
    case "resolve_ticket":
      Object.assign(get("tickets", p.p_id), {
        response: p.p_response,
        status: "resolved",
      });
      break;
    case "mark_read":
      get("notifications", p.p_id).read_at = now();
      break;
    case "set_staff":
      requirePerm("users.manage");
      Object.assign(get("profiles", p.p_id), {
        role: p.p_role,
        active: p.p_active,
      });
      break;
    default:
      throw new Error("Unsupported demo operation " + name);
  }
  add("audit_logs", { actor: who, action: name, entity: p.p_id });
  persist();
  return value;
}
export async function edge(name: string, body: Row) {
  if (!demo) {
    const r = await supabase!.functions.invoke(name, { body });
    if (r.error) {
      try {
        const b = await r.error.context.json();
        throw new Error(b.error || r.error.message);
      } catch (e: any) {
        if (e instanceof Error && e.message !== r.error.message) throw e;
      }
      throw r.error;
    }
    return r.data;
  }
  if (name === "staff-admin") {
    if (body.action === "invite") {
      memory.profiles.push({
        id: uid(),
        full_name: body.name,
        email: body.email,
        role: body.role,
        active: true,
      });
      persist();
      return { ok: true };
    }
    return { ok: true, demo: true };
  }
  if (name === "compliance-provider") {
    const c = memory.compliance_cases[0];
    if (body.action === "verify_otp") {
      if (body.code !== "123456") throw new Error("Demo code: 123456");
      c[body.purpose === "email" ? "email_verified" : "phone_verified"] = true;
    }
    if (body.action === "identity")
      Object.assign(c, {
        identity_linked: true,
        bvn_verified: true,
        nin_verified: true,
        phone_matched: true,
      });
    if (body.action === "biometric_status") {
      c.biometric_verified = true;
      memory.kyc_sessions.push({
        id: uid(),
        customer_id: "customer",
        status: "verified",
        identity_verified: true,
        liveness_verified: true,
      });
    }
    persist();
    return { ok: true, demo: true };
  }
  if (name === "virtual-account") {
    if (!memory.virtual_accounts.length)
      memory.virtual_accounts.push({
        id: "customer",
        status: "active",
        account_number: "0000000000",
        bank_name: "DEMO ONLY",
        account_name: "Ada Demo",
      });
    persist();
    return { status: "active" };
  }
  if (name === "paystack-wallet")
    return { balance: [{ currency: "NGN", balance: 990000000 }], history: [] };
  if (name === "guarantor-portal") {
    if (body.action === "invite") {
      const a = memory.loan_compliance.find(
        (x) => x.id === body.application_id,
      );
      if (a) {
        a.guarantor_submission = {
          name: a.guarantor.name,
          consent: true,
          demo: true,
        };
        a.guarantor_status = "submitted";
      }
      persist();
    }
    return { ok: true, demo: true };
  }
  if (name === "kyc-start") {
    memory.kyc_sessions.push({
      id: uid(),
      customer_id: "customer",
      status: "verified",
      identity_verified: true,
      liveness_verified: true,
      created_at: now(),
    });
    persist();
    return { demo: true };
  }
  if (name === "bank-verify") {
    const b = memory.bank_accounts.find((x) => x.id === body.id);
    if (b) b.verified = true;
    persist();
    return { ok: true };
  }
  if (name === "paystack-initialize") {
    const l = memory.loans.find((x) => x.id === body.loan_id);
    if (
      !l ||
      !["active", "overdue", "defaulted"].includes(l.status) ||
      body.amount <= 0 ||
      body.amount > l.outstanding
    )
      throw new Error("Invalid payment");
    let rem = body.amount;
    for (const s of memory.schedules.filter((x) => x.loan_id === l.id)) {
      const a = Math.min(rem, s.amount - s.paid);
      s.paid += a;
      rem -= a;
    }
    l.outstanding -= body.amount;
    if (!l.outstanding) l.status = "completed";
    memory.payments.push({
      id: uid(),
      reference: "DEMO-" + uid(),
      customer_id: l.customer_id,
      loan_id: l.id,
      amount: body.amount,
      allocated: body.amount,
      status: "successful",
      created_at: now(),
    });
    const pay = memory.payments.at(-1)!;
    memory.cash_events.push({
      id: uid(),
      event_type: "repayment",
      source_id: pay.id,
      customer_id: pay.customer_id,
      loan_id: pay.loan_id,
      provider_reference: pay.reference,
      amount: pay.amount,
      direction: "in",
      occurred_at: now(),
    });
    persist();
    return { demo: true };
  }
  if (name === "disburse") {
    if (body.reconcile) return { ok: true, demo: true };
    const d = memory.disbursements.find((x) => x.id === body.id);
    if (!d || d.status !== "approved") throw new Error("Approval required");
    const l = memory.loans.find((x) => x.id === d.loan_id)!;
    const o = memory.offers.find((x) => x.id === l.offer_id)!;
    d.status = "successful";
    l.status = "active";
    for (const x of memory.funding_allocations.filter(
      (x) => x.disbursement_id === d.id,
    ))
      x.status = "consumed";
    memory.cash_events.push({
      id: uid(),
      event_type: "disbursement",
      source_id: d.id,
      customer_id: l.customer_id,
      loan_id: l.id,
      provider_reference: d.reference,
      amount: l.net_disbursement ?? l.principal,
      direction: "out",
      occurred_at: now(),
    });
    const a = memory.applications.find((x) => x.id === o.application_id);
    if (a) a.status = "funded";
    for (let n = 1; n <= o.months; n++)
      memory.schedules.push({
        id: uid(),
        loan_id: l.id,
        installment: n,
        due_date: new Date(Date.now() + n * 30 * 86400000)
          .toISOString()
          .slice(0, 10),
        amount:
          Math.floor(l.total / o.months) +
          (n === o.months ? l.total % o.months : 0),
        paid: 0,
      });
    persist();
    return { demo: true };
  }
  return { ok: true };
}
export async function upload(kind: string, file: File, userId: string) {
  if (
    !["application/pdf", "image/jpeg", "image/png", "image/webp"].includes(
      file.type,
    ) ||
    file.size > 10485760
  )
    throw new Error("Use PDF or image up to 10 MB");
  const path =
    userId +
    "/" +
    uid() +
    "." +
    (file.type === "application/pdf" ? "pdf" : file.type.split("/")[1]);
  if (!demo)
    unwrap(await supabase!.storage.from("loan-documents").upload(path, file));
  return rpc("register_document", { p_kind: kind, p_path: path });
}
export async function openDocument(path: string) {
  if (demo) throw new Error("Demo files are not retained");
  const d = unwrap(
    await supabase!.storage.from("loan-documents").createSignedUrl(path, 60),
  );
  window.open(d.signedUrl, "_blank", "noopener,noreferrer");
}

export async function uploadEvidence(
  kind: string,
  file: File,
  userId: string,
  issued: string | null,
  gps?: { lat: number; lng: number },
) {
  if (
    !["application/pdf", "image/jpeg", "image/png", "image/webp"].includes(
      file.type,
    ) ||
    file.size > 10485760
  )
    throw new Error("Use PDF or image up to 10 MB");
  const path =
    userId +
    "/" +
    uid() +
    "." +
    (file.type === "application/pdf" ? "pdf" : file.type.split("/")[1]);
  if (!demo)
    unwrap(await supabase!.storage.from("loan-documents").upload(path, file));
  return rpc("register_evidence", {
    p_kind: kind,
    p_path: path,
    p_issued: issued,
    p_lat: gps?.lat ?? null,
    p_lng: gps?.lng ?? null,
  });
}
export async function uploadGuarantorPdf(
  application: string,
  file: File,
  userId: string,
) {
  if (file.type !== "application/pdf" || file.size > 10485760)
    throw new Error("Use a PDF up to 10 MB");
  const path = userId + "/" + uid() + ".pdf";
  if (demo) {
    const a = memory.loan_compliance.find((x) => x.id === application);
    if (!a) throw new Error("Missing loan compliance");
    a.guarantor_submission = { pdf_path: path, source: "demo" };
    a.guarantor_status = "submitted";
    persist();
    return;
  }
  unwrap(await supabase!.storage.from("loan-documents").upload(path, file));
  return rpc("submit_guarantor_pdf", {
    p_application: application,
    p_path: path,
  });
}

export async function downloadDocument(path: string) {
  if (demo) throw new Error("Demo files are not retained");
  const blob = unwrap(
    await supabase!.storage.from("loan-documents").download(path),
  );
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = path.split("/").pop() || "document";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
