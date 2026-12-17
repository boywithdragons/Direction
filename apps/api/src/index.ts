export type HealthResponse = {
  ok: boolean;
  service: 'direction-api';
  mode: 'local' | 'hosted' | 'hybrid';
  timestamp: string;
  message: string;
};

// Phase 1 scaffold only. No secrets, no auth, no external integrations.
export function health(): HealthResponse {
  return {
    ok: true,
    service: 'direction-api',
    mode: 'local',
    timestamp: new Date().toISOString(),
    message: 'API scaffold placeholder. Authenticated private endpoints are planned in Phase 2+.'
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  console.log(JSON.stringify(health(), null, 2));
}
