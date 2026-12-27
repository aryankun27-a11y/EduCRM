export class PerimeterBlockedError extends Error {
  constructor(payload) {
    super(payload.message || 'Access blocked by Zero-Trust perimeter');
    this.name = 'PerimeterBlockedError';
    this.status = 403;
    this.payload = payload;
  }
}

export class UnauthorizedError extends Error {
  constructor(payload) {
    super(payload?.message || 'Session expired. Please sign in again.');
    this.name = 'UnauthorizedError';
    this.status = 401;
    this.payload = payload;
  }
}

export class ApiError extends Error {
  constructor(status, payload) {
    super(payload?.message || `Request failed with status ${status}`);
    this.name = 'ApiError';
    this.status = status;
    this.payload = payload;
  }
}

export function createApiClient(getSessionHeaders, onUnauthorized) {
  async function request(path, options = {}) {
    const sessionHeaders = getSessionHeaders();
    const headers = {
      'Content-Type': 'application/json',
      ...sessionHeaders,
      ...(options.headers || {}),
    };

    const res = await fetch(path, {
      ...options,
      headers,
    });

    const data = await res.json().catch(() => ({}));

    if (res.status === 403 && data?.blocked && data?.code !== 'EXPORT_BLOCKED_ANTI_EXFILTRATION') {
      throw new PerimeterBlockedError(data);
    }

    if (res.status === 401 && !options.skipAuthRedirect) {
      onUnauthorized?.(data);
      throw new UnauthorizedError(data);
    }

    if (!res.ok) {
      throw new ApiError(res.status, data);
    }

    return data;
  }

  return {
    getDemoContext: () => fetch('/api/demo/context').then((r) => r.json()),
    getDeviceStatus: (overrideHeaders = {}) =>
      request('/api/devices/status', {
        headers: overrideHeaders,
        skipAuthRedirect: true,
      }),
    enrollDevice: (payload, overrideHeaders = {}) =>
      request('/api/devices/enroll', {
        method: 'POST',
        body: JSON.stringify(payload),
        headers: overrideHeaders,
        skipAuthRedirect: true,
      }),
    getDevices: () => request('/api/devices'),
    updateDeviceStatus: (deviceToken, status) =>
      request(`/api/devices/${encodeURIComponent(deviceToken)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    revokeSession: (sessionId) =>
      request('/api/devices/sessions/revoke', {
        method: 'POST',
        body: JSON.stringify({ sessionId }),
      }),
    login: (payload, overrideHeaders = {}) =>
      request('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify(payload),
        headers: overrideHeaders,
        skipAuthRedirect: true,
      }),
    getMe: () => request('/api/auth/me'),
    logout: () =>
      request('/api/auth/logout', {
        method: 'POST',
        skipAuthRedirect: true,
      }).catch(() => ({ loggedOut: true })),
    getLeads: (params = {}) => {
      const qs = new URLSearchParams();
      for (const [k, v] of Object.entries(params)) {
        if (v !== undefined && v !== null && v !== '' && v !== false) {
          qs.set(k, String(v));
        }
      }
      const queryStr = qs.toString();
      return request(`/api/leads${queryStr ? `?${queryStr}` : ''}`);
    },
    getLeadDetail: (id) => request(`/api/leads/${encodeURIComponent(id)}`),
    updateLeadStage: (id, stage) =>
      request(`/api/leads/${encodeURIComponent(id)}/stage`, {
        method: 'PATCH',
        body: JSON.stringify({ stage }),
      }),
    captureLead: (payload) =>
      request('/api/leads', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    getUpcomingReminders: (includeCompleted = false) =>
      request(`/api/notes/upcoming${includeCompleted ? '?includeCompleted=true' : ''}`),
    getLeadNotes: (leadId) => request(`/api/notes/lead/${encodeURIComponent(leadId)}`),
    createNote: (payload) =>
      request('/api/notes', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    toggleNoteComplete: (noteId, completed) =>
      request(`/api/notes/${encodeURIComponent(noteId)}`, {
        method: 'PATCH',
        body: JSON.stringify({ completed }),
      }),
    getProxyTemplates: () => request('/api/actions/templates'),
    dispatchProxyAction: (payload) =>
      request('/api/actions/dispatch', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    getGatewayLeadsIndex: () => request('/api/gateway/leads-index'),
    ingestGatewayEvent: (payload) =>
      request('/api/gateway/ingest', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    getTeamOverview: () => request('/api/team/overview'),
    runRoundRobin: (leadIds) =>
      request('/api/team/round-robin', {
        method: 'POST',
        body: JSON.stringify(leadIds ? { leadIds } : {}),
      }),
    reassignLead: (leadId, toCounsellorId, reason) =>
      request('/api/team/reassign', {
        method: 'POST',
        body: JSON.stringify({ leadId, toCounsellorId, reason }),
      }),
    getAnalytics: () => request('/api/analytics'),
    getAuditLogs: (params = {}) => {
      const qs = new URLSearchParams();
      for (const [k, v] of Object.entries(params)) {
        if (v !== undefined && v !== null && v !== '' && v !== false) {
          qs.set(k, String(v));
        }
      }
      const queryStr = qs.toString();
      return request(`/api/audit${queryStr ? `?${queryStr}` : ''}`);
    },
    verifyAuditChain: () => request('/api/audit/verify'),
    logClientEvent: (payload) =>
      request('/api/audit/client-event', {
        method: 'POST',
        body: JSON.stringify(payload),
      }).catch(() => null),
    attemptBlockedExport: async (format = 'csv') => {
      const sessionHeaders = getSessionHeaders();
      const res = await fetch(`/api/export/${format}`, {
        method: 'GET',
        headers: sessionHeaders,
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 403 && data?.blocked && data?.code !== 'EXPORT_BLOCKED_ANTI_EXFILTRATION') {
        throw new PerimeterBlockedError(data);
      }
      return { status: res.status, data };
    },
  };
}
