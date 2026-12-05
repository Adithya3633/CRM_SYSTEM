const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "/api").replace(/\/+$/, "");
function getToken() {
  return localStorage.getItem("crm_token");
}
async function request(path, options = {}) {
  const token = getToken();
  const headers = {
    "Content-Type": "application/json",
    ...options.headers
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${API_BASE_URL}${path}`, { ...options, headers });
  if (!res.ok) {
    const errorBody = await res.json().catch(() => null);
    if (errorBody && typeof errorBody === "object") {
      const body = errorBody;
      const message = typeof body.error === "string" ? body.error : typeof body.detail === "string" ? body.detail : Object.entries(body).map(([field, value]) => {
        const details = Array.isArray(value) ? value.join(", ") : value;
        return typeof details === "string" ? `${field}: ${details}` : null;
      }).filter((detail) => detail !== null).join("; ");
      throw new Error(message || `Request failed (${res.status})`);
    }
    throw new Error(`Request failed (${res.status})`);
  }
  return res.json();
}
export const api = {
  register: (data) => request("/auth/register", {
    method: "POST",
    body: JSON.stringify(data)
  }),
  login: (email, password, accountType) => request("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password, account_type: accountType })
  }),
  getMe: () => request("/auth/me"),
  getUsers: () => request("/auth/users"),
  createUser: (data) => request("/auth/users", { method: "POST", body: JSON.stringify(data) }),
  updateUser: (id, data) => request(`/auth/users/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  deleteUser: (id) => request(`/auth/users/${id}`, { method: "DELETE" }),
  getOrganization: () => request("/organization"),
  updateOrganization: (data) => request("/organization", { method: "PUT", body: JSON.stringify(data) }),
  getLeads: (params) => {
    const qs = params ? "?" + new URLSearchParams(params).toString() : "";
    return request(`/leads${qs}`);
  },
  getLead: (id) => request(`/leads/${id}`),
  createLead: (data) => request("/leads", { method: "POST", body: JSON.stringify(data) }),
  updateLead: (id, data) => request(`/leads/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  updateLeadStage: (id, stage) => request(`/leads/${id}/stage`, { method: "PATCH", body: JSON.stringify({ stage }) }),
  addLeadFollowUp: (id, data) => request(`/leads/${id}/activities`, { method: "POST", body: JSON.stringify(data) }),
  deleteLead: (id) => request(`/leads/${id}`, { method: "DELETE" }),
  getCustomers: (params) => {
    const qs = params ? "?" + new URLSearchParams(params).toString() : "";
    return request(`/customers${qs}`);
  },
  getCustomer: (id) => request(`/customers/${id}`),
  createCustomer: (data) => request("/customers", { method: "POST", body: JSON.stringify(data) }),
  updateCustomer: (id, data) => request(`/customers/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  deleteCustomer: (id) => request(`/customers/${id}`, { method: "DELETE" }),
  addContact: (customerId, data) => request(`/customers/${customerId}/contacts`, { method: "POST", body: JSON.stringify(data) }),
  addPurchase: (customerId, data) => request(`/customers/${customerId}/purchases`, { method: "POST", body: JSON.stringify(data) }),
  addNote: (customerId, data) => request(`/customers/${customerId}/notes`, { method: "POST", body: JSON.stringify(data) }),
  getDashboard: () => request("/dashboard")
};
