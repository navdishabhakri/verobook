// src/utils/api.js
// Centralised API client. All server communication goes through here.
// This makes it trivial to swap base URLs, add auth headers, or mock in tests.

const BASE = "/api";

async function request(path, options = {}) {
  const response = await fetch(`${BASE}${path}`, {
    headers: { "Content-Type": "application/json", ...options.headers },
    ...options,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  const data = await response.json();

  if (!response.ok) {
    const message = data.error || data.errors?.[0]?.msg || "Request failed";
    throw new Error(message);
  }

  return data;
}

export const api = {
  // Physicians
  getPhysicians:     ()         => request("/physicians"),
  getSlots:          (id, date) => request(`/physicians/${id}/slots?date=${date}`),

  // Bookings
  getBookings:       (params)   => request(`/bookings?${new URLSearchParams(params)}`),
  getBooking:        (id)       => request(`/bookings/${id}`),
  createBooking:     (body)     => request("/bookings", { method: "POST", body }),
  updateStatus:      (id, status) => request(`/bookings/${id}/status`, { method: "PATCH", body: { status } }),
  deleteBooking:     (id)       => request(`/bookings/${id}`, { method: "DELETE" }),
};
