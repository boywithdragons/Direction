# Plugin Runtime Foundation

`@direction/plugin-runtime` is the first shared extension point for job-source, AI-provider, notification, integration, and analytics modules. It is a host library only: this phase ships no functional provider plugins and does not load third-party plugin code dynamically.

## Contract

Each plugin declares a validated manifest with a unique ID, semantic version, plugin kind, host API version, description, and requested permissions. Registration also validates plugin-specific configuration using Zod. Each execution validates input and output against the plugin's schemas.

The host requires an explicit grant for every requested permission, rejects duplicate IDs and unsupported API versions, and gives each invocation an `AbortSignal`. Execution timeouts are bounded to 30 seconds; a timed-out plugin is disabled and its health record captures a non-sensitive failure category and timestamp. One plugin's exception does not prevent other registered plugins from running.

The host exposes `register`, `run`, `enable`, `disable`, and a sanitized `list` health snapshot. Configuration values, input payloads, and raw plugin exception messages are not copied into health records or host-generated error messages.

## Security boundary and limitations

This is **not a security sandbox**. Plugins execute in-process and can access the JavaScript runtime's capabilities. Permission declarations are validated host policy metadata; they do not prevent plugin code from bypassing the host and accessing globals. The abort signal is cooperative, so a plugin that ignores it may continue running after timeout. Timed-out plugins are disabled to prevent subsequent host invocations.

Only trusted, statically integrated plugin implementations should be registered. Do not load arbitrary downloaded packages or treat this foundation as protection against malicious plugin code. Process or worker isolation, capability-scoped I/O, persistent plugin configuration, UI management, and real job/AI/integration adapters remain future work.

## Validation

The package has focused Vitest coverage for configuration and payload validation, permission grants, API compatibility, disabled plugins, timeout behavior, sanitized failures, and continued execution of an unrelated plugin. Run it with:

```bash
pnpm --filter @direction/plugin-runtime test
```
