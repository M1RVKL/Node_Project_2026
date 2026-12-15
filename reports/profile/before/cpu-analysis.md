# CPU Profile Analysis

## Profile: `CPU.20261215.174304.7.0.001.cpuprofile`

- **Sampling duration:** 5140.06 ms
- **Total sampled CPU time:** 5139.80 ms (1345 samples)
- **Active (non-idle) CPU time:** 4672.85 ms
- **Breakdown:** application 0.00 ms (0%), dependencies 1198.86 ms (23.33%), Node runtime/native 3147.56 ms (61.24%), GC 326.42 ms (6.35%), idle 466.95 ms (9.09%).
- **Logging cost (`pino` / `sonic-boom` / `shared/logger` stacks only, excluding HTTP sockets):** 0.00 ms (0% of total sampled time, 0% of active CPU time).
- **HTTP socket I/O cost (`node:_http_*` / `node:net` / `Socket._write*`, excluding logging):** 69.82 ms (1.36% of total sampled time, 1.49% of active CPU time).

### Top functions by self time (non-idle)

| Function | Category | Self (ms) | Self (%) | Total (ms) | Total (%) | Location |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| `wrapSafe` | nodeRuntime | 1358.13 | 26.42% | 1361.51 | 26.49% | `node:internal/modules/cjs/loader:1670` |
| `(garbage collector)` | gc | 326.42 | 6.35% | 326.42 | 6.35% | `native:-1` |
| `internalModuleStat` | nodeRuntime | 219.00 | 4.26% | 219.00 | 4.26% | `native:-1` |
| `compileForInternalLoader` | nodeRuntime | 214.44 | 4.17% | 228.01 | 4.44% | `node:internal/bootstrap/realm:384` |
| `readFileUtf8` | nodeRuntime | 213.81 | 4.16% | 213.81 | 4.16% | `native:-1` |
| `(anonymous)` | dependencies | 137.10 | 2.67% | 138.19 | 2.69% | `file:///app/node_modules/prisma/build/index.js:171` |
| `(anonymous)` | dependencies | 132.15 | 2.57% | 439.61 | 8.55% | `file:///app/node_modules/prisma/build/index.js:1` |
| `(anonymous)` | nodeRuntime | 123.36 | 2.40% | 1878.38 | 36.55% | `node:internal/modules/cjs/loader:1518` |
| `spawn` | nodeRuntime | 75.80 | 1.47% | 80.39 | 1.56% | `node:internal/child_process:353` |
| `loadConfig` | dependencies | 61.80 | 1.20% | 122.92 | 2.39% | `file:///app/node_modules/c12/dist/shared/c12.BXpNC6YI.mjs:123` |
| `decodeUTF8` | nodeRuntime | 59.91 | 1.17% | 59.91 | 1.17% | `native:-1` |
| `(program)` | nodeRuntime | 59.69 | 1.16% | 59.69 | 1.16% | `native:-1` |
| `dlopen` | nodeRuntime | 55.69 | 1.08% | 55.69 | 1.08% | `native:-1` |
| `read` | nodeRuntime | 46.53 | 0.91% | 46.53 | 0.91% | `native:-1` |
| `customizedDeepmerge` | dependencies | 46.49 | 0.90% | 46.49 | 0.90% | `file:///app/node_modules/deepmerge-ts/dist/index.mjs:249` |

### Top functions by total (inclusive) time (non-idle)

| Function | Category | Total (ms) | Total (%) | Self (ms) | Location |
| --- | --- | ---: | ---: | ---: | --- |
| `wrapModuleLoad` | nodeRuntime | 3562.74 | 69.32% | 21.60 | `node:internal/modules/cjs/loader:236` |
| `(anonymous)` | nodeRuntime | 3560.92 | 69.28% | 13.52 | `node:internal/modules/cjs/loader:1192` |
| `(anonymous)` | nodeRuntime | 3558.75 | 69.24% | 8.59 | `node:internal/modules/cjs/loader:1489` |
| `(anonymous)` | nodeRuntime | 3503.06 | 68.16% | 5.72 | `node:internal/modules/cjs/loader:1877` |
| `(anonymous)` | nodeRuntime | 3455.63 | 67.23% | 6.59 | `node:internal/modules/cjs/loader:1730` |
| `(anonymous)` | nodeRuntime | 3421.50 | 66.57% | 0.00 | `node:internal/main/run_main_module:0` |
| `executeUserEntryPoint` | nodeRuntime | 3376.67 | 65.70% | 0.00 | `node:internal/modules/run_main:156` |
| `(anonymous)` | dependencies | 2451.89 | 47.70% | 42.71 | `file:///app/node_modules/prisma/build/index.js:0` |
| `(anonymous)` | nodeRuntime | 1878.38 | 36.55% | 123.36 | `node:internal/modules/cjs/loader:1518` |
| `require` | nodeRuntime | 1877.73 | 36.53% | 3.77 | `node:internal/modules/helpers:145` |
| `(anonymous)` | dependencies | 1442.91 | 28.07% | 0.00 | `file:///app/node_modules/@prisma/config/dist/index.js:0` |
| `(anonymous)` | dependencies | 1402.97 | 27.30% | 0.24 | `file:///app/node_modules/effect/dist/cjs/index.js:0` |
| `wrapSafe` | nodeRuntime | 1361.51 | 26.49% | 1358.13 | `node:internal/modules/cjs/loader:1670` |
| `(anonymous)` | dependencies | 439.61 | 8.55% | 132.15 | `file:///app/node_modules/prisma/build/index.js:1` |
| `resolveForCJSWithHooks` | nodeRuntime | 398.26 | 7.75% | 6.45 | `node:internal/modules/cjs/loader:1020` |

### Top non-idle call stacks

- **869.27 ms (16.91%):** `(anonymous) (node:internal/modules/cjs/loader:1192) -> (anonymous) (node:internal/modules/cjs/loader:1489) -> (anonymous) (node:internal/modules/cjs/loader:1877) -> (anonymous) (node:internal/modules/cjs/loader:1730) -> wrapSafe (node:internal/modules/cjs/loader:1670)`
- **326.42 ms (6.35%):** `(garbage collector) (native:-1)`
- **134.88 ms (2.62%):** `(anonymous) (file:///app/node_modules/prisma/build/index.js:175) -> (anonymous) (file:///app/node_modules/prisma/build/index.js:1) -> (anonymous) (file:///app/node_modules/prisma/build/index.js:175) -> (anonymous) (file:///app/node_modules/prisma/build/index.js:1) -> (anonymous) (file:///app/node_modules/prisma/build/index.js:171)`
- **88.52 ms (1.72%):** `(anonymous) (node:internal/modules/cjs/loader:1192) -> (anonymous) (node:internal/modules/cjs/loader:1489) -> (anonymous) (node:internal/modules/cjs/loader:1877) -> (anonymous) (node:internal/modules/cjs/loader:1730) -> wrapSafe (node:internal/modules/cjs/loader:1670)`
- **86.38 ms (1.68%):** `(anonymous) (node:internal/modules/cjs/loader:1877) -> (anonymous) (node:internal/modules/cjs/loader:1730) -> (anonymous) (file:///app/node_modules/effect/dist/cjs/index.js:0) -> require (node:internal/modules/helpers:145) -> (anonymous) (node:internal/modules/cjs/loader:1518)`
- **77.20 ms (1.50%):** `(anonymous) (node:internal/modules/cjs/loader:1192) -> loadBuiltinWithHooks (node:internal/modules/cjs/loader:1158) -> loadBuiltinModule (node:internal/modules/helpers:112) -> compileForPublicLoader (node:internal/bootstrap/realm:331) -> compileForInternalLoader (node:internal/bootstrap/realm:384)`
- **61.80 ms (1.20%):** `loadConfigTsOrJs (file:///app/node_modules/@prisma/config/dist/index.js:891) -> loadConfig (file:///app/node_modules/c12/dist/shared/c12.BXpNC6YI.mjs:123)`
- **59.91 ms (1.17%):** `(anonymous) (file:///app/node_modules/prisma/build/index.js:0) -> (anonymous) (file:///app/node_modules/prisma/build/index.js:1) -> (anonymous) (file:///app/node_modules/prisma/build/index.js:48) -> decode (node:internal/encoding:441) -> decodeUTF8 (native:-1)`

## Profile: `CPU.20261215.174309.1.0.001.cpuprofile`

- **Sampling duration:** 130943.96 ms
- **Total sampled CPU time:** 130943.49 ms (55024 samples)
- **Active (non-idle) CPU time:** 53135.64 ms
- **Breakdown:** application 869.33 ms (0.66%), dependencies 18472.38 ms (14.11%), Node runtime/native 20752.75 ms (15.85%), GC 13041.17 ms (9.96%), idle 77807.85 ms (59.42%).
- **Logging cost (`pino` / `sonic-boom` / `shared/logger` stacks only, excluding HTTP sockets):** 7154.55 ms (5.46% of total sampled time, 13.46% of active CPU time).
- **HTTP socket I/O cost (`node:_http_*` / `node:net` / `Socket._write*`, excluding logging):** 10870.98 ms (8.3% of total sampled time, 20.46% of active CPU time).

### Top functions by self time (non-idle)

| Function | Category | Self (ms) | Self (%) | Total (ms) | Total (%) | Location |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| `(garbage collector)` | gc | 13041.17 | 9.96% | 13041.17 | 9.96% | `native:-1` |
| `writev` | nodeRuntime | 5623.08 | 4.29% | 5623.08 | 4.29% | `native:-1` |
| `serialize` | dependencies | 5484.90 | 4.19% | 5484.90 | 4.19% | `file:///app/node_modules/fastify/lib/reply.js:1085` |
| `writeString` | nodeRuntime | 5150.08 | 3.93% | 5150.08 | 3.93% | `native:-1` |
| `parseEngineResponse` | dependencies | 2432.88 | 1.86% | 2432.88 | 1.86% | `file:///app/node_modules/@prisma/client/runtime/library.js:111` |
| `(program)` | nodeRuntime | 1547.66 | 1.18% | 1547.66 | 1.18% | `native:-1` |
| `Te` | dependencies | 1429.96 | 1.09% | 1510.44 | 1.15% | `file:///app/node_modules/@prisma/client/runtime/library.js:28` |
| `(anonymous)` | dependencies | 1383.23 | 1.06% | 1474.25 | 1.13% | `file:///app/node_modules/@prisma/client/runtime/library.js:110` |
| `Ka` | dependencies | 1061.74 | 0.81% | 2073.74 | 1.58% | `file:///app/node_modules/@prisma/client/runtime/library.js:30` |
| `Vr` | dependencies | 571.09 | 0.44% | 1405.09 | 1.07% | `file:///app/node_modules/@prisma/client/runtime/library.js:109` |
| `Gn` | dependencies | 569.30 | 0.43% | 3400.96 | 2.60% | `file:///app/node_modules/@prisma/client/runtime/library.js:30` |
| `writevGeneric` | nodeRuntime | 528.30 | 0.40% | 6367.16 | 4.86% | `node:internal/stream_base_commons:120` |
| `wrapSafe` | nodeRuntime | 476.58 | 0.36% | 479.80 | 0.37% | `node:internal/modules/cjs/loader:1670` |
| `processTimers` | nodeRuntime | 470.96 | 0.36% | 512.25 | 0.39% | `node:internal/timers:505` |
| `Hm` | dependencies | 442.31 | 0.34% | 442.31 | 0.34% | `file:///app/node_modules/@prisma/client/runtime/library.js:109` |

### Top functions by total (inclusive) time (non-idle)

| Function | Category | Total (ms) | Total (%) | Self (ms) | Location |
| --- | --- | ---: | ---: | ---: | --- |
| `Reply.send` | dependencies | 13647.04 | 10.42% | 80.94 | `file:///app/node_modules/fastify/lib/reply.js:155` |
| `preSerializationHook` | dependencies | 13481.90 | 10.30% | 20.18 | `file:///app/node_modules/fastify/lib/reply.js:523` |
| `preSerializationHookEnd` | dependencies | 13458.83 | 10.28% | 39.62 | `file:///app/node_modules/fastify/lib/reply.js:537` |
| `(garbage collector)` | gc | 13041.17 | 9.96% | 13041.17 | `native:-1` |
| `(anonymous)` | dependencies | 8596.89 | 6.57% | 19.97 | `file:///app/node_modules/fastify/lib/wrap-thenable.js:13` |
| `onSendHook` | dependencies | 7923.90 | 6.05% | 10.62 | `file:///app/node_modules/fastify/lib/reply.js:564` |
| `onSendEnd` | dependencies | 7923.68 | 6.05% | 121.17 | `file:///app/node_modules/fastify/lib/reply.js:598` |
| `writePayload` | dependencies | 7461.80 | 5.70% | 94.93 | `file:///app/node_modules/fastify/lib/reply.js:717` |
| `end` | nodeRuntime | 7365.31 | 5.62% | 141.54 | `node:_http_outgoing:1086` |
| `Writable.uncork` | nodeRuntime | 6798.73 | 5.19% | 38.40 | `node:internal/streams/writable:519` |
| `clearBuffer` | nodeRuntime | 6753.39 | 5.16% | 61.47 | `node:internal/streams/writable:743` |
| `doWrite` | nodeRuntime | 6691.55 | 5.11% | 3.97 | `node:internal/streams/writable:586` |
| `Socket._writev` | nodeRuntime | 6675.81 | 5.10% | 111.07 | `node:net:972` |
| `Socket._writeGeneric` | nodeRuntime | 6562.93 | 5.01% | 152.32 | `node:net:935` |
| `writevGeneric` | nodeRuntime | 6367.16 | 4.86% | 528.30 | `node:internal/stream_base_commons:120` |

### Top non-idle call stacks

- **13041.17 ms (9.96%):** `(garbage collector) (native:-1)`
- **4801.31 ms (3.67%):** `(anonymous) (file:///app/node_modules/fastify/lib/wrap-thenable.js:13) -> Reply.send (file:///app/node_modules/fastify/lib/reply.js:155) -> preSerializationHook (file:///app/node_modules/fastify/lib/reply.js:523) -> preSerializationHookEnd (file:///app/node_modules/fastify/lib/reply.js:537) -> serialize (file:///app/node_modules/fastify/lib/reply.js:1085)`
- **2703.19 ms (2.06%):** `wrapper (node:fs:806) -> SonicBoom.release (file:///app/node_modules/sonic-boom/index.js:174) -> actualWrite (file:///app/node_modules/sonic-boom/index.js:635) -> write (node:fs:805) -> writeString (native:-1)`
- **2465.84 ms (1.88%):** `doWrite (node:internal/streams/writable:586) -> Socket._writev (node:net:972) -> Socket._writeGeneric (node:net:935) -> writevGeneric (node:internal/stream_base_commons:120) -> writev (native:-1)`
- **2432.18 ms (1.86%):** `request (file:///app/node_modules/@prisma/client/runtime/library.js:111) -> parseEngineResponse (file:///app/node_modules/@prisma/client/runtime/library.js:111)`
- **2378.42 ms (1.82%):** `doWrite (node:internal/streams/writable:586) -> Socket._writev (node:net:972) -> Socket._writeGeneric (node:net:935) -> writevGeneric (node:internal/stream_base_commons:120) -> writev (native:-1)`
- **1547.66 ms (1.18%):** `(program) (native:-1)`
- **1311.96 ms (1.00%):** `processTicksAndRejections (node:internal/process/task_queues:70) -> runMicrotasks (native:-1) -> request (file:///app/node_modules/@prisma/client/runtime/library.js:111) -> (anonymous) (file:///app/node_modules/@prisma/client/runtime/library.js:110)`

## Profile: `CPU.20261215.174309.28.0.001.cpuprofile`

- **Sampling duration:** 1332.87 ms
- **Total sampled CPU time:** 1331.98 ms (406 samples)
- **Active (non-idle) CPU time:** 645.63 ms
- **Breakdown:** application 0.00 ms (0%), dependencies 69.12 ms (5.19%), Node runtime/native 544.24 ms (40.86%), GC 32.27 ms (2.42%), idle 686.35 ms (51.53%).
- **Logging cost (`pino` / `sonic-boom` / `shared/logger` stacks only, excluding HTTP sockets):** 0.00 ms (0% of total sampled time, 0% of active CPU time).
- **HTTP socket I/O cost (`node:_http_*` / `node:net` / `Socket._write*`, excluding logging):** 179.42 ms (13.47% of total sampled time, 27.79% of active CPU time).

### Top functions by self time (non-idle)

| Function | Category | Self (ms) | Self (%) | Total (ms) | Total (%) | Location |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| `wrapSafe` | nodeRuntime | 74.09 | 5.56% | 74.09 | 5.56% | `node:internal/modules/cjs/loader:1670` |
| `compileForInternalLoader` | nodeRuntime | 50.73 | 3.81% | 123.50 | 9.27% | `node:internal/bootstrap/realm:384` |
| `TLSSocket.getPeerCertificate` | nodeRuntime | 44.48 | 3.34% | 44.48 | 3.34% | `node:internal/tls/wrap:1314` |
| `(program)` | nodeRuntime | 42.55 | 3.19% | 42.55 | 3.19% | `native:-1` |
| `(anonymous)` | nodeRuntime | 37.66 | 2.83% | 37.66 | 2.83% | `node:zlib:0` |
| `getNodeRequestOptions` | dependencies | 34.19 | 2.57% | 34.19 | 2.57% | `file:///app/node_modules/prisma/build/child.js:82181` |
| `(garbage collector)` | gc | 32.27 | 2.42% | 32.27 | 2.42% | `native:-1` |
| `lookup` | nodeRuntime | 26.62 | 2.00% | 26.62 | 2.00% | `node:dns:142` |
| `processTicksAndRejections` | nodeRuntime | 22.87 | 1.72% | 39.76 | 2.98% | `node:internal/process/task_queues:70` |
| `isIPv6` | nodeRuntime | 20.60 | 1.55% | 20.60 | 1.55% | `node:internal/net:39` |
| `defineReplaceableLazyAttribute` | nodeRuntime | 20.36 | 1.53% | 20.36 | 1.53% | `node:internal/util:639` |
| `methodProxy` | nodeRuntime | 18.52 | 1.39% | 18.52 | 1.39% | `node:internal/tls/wrap:807` |
| `autoEscapeStr` | nodeRuntime | 17.14 | 1.29% | 17.14 | 1.29% | `node:url:553` |
| `makeSafeRegex` | dependencies | 16.05 | 1.20% | 16.05 | 1.20% | `file:///app/node_modules/prisma/build/child.js:106` |
| `TLSSocket._start` | nodeRuntime | 14.67 | 1.10% | 14.67 | 1.10% | `node:internal/tls/wrap:1266` |

### Top functions by total (inclusive) time (non-idle)

| Function | Category | Total (ms) | Total (%) | Self (ms) | Location |
| --- | --- | ---: | ---: | ---: | --- |
| `(anonymous)` | nodeRuntime | 258.21 | 19.39% | 0.00 | `node:internal/main/run_main_module:0` |
| `wrapModuleLoad` | nodeRuntime | 190.28 | 14.29% | 0.00 | `node:internal/modules/cjs/loader:236` |
| `(anonymous)` | nodeRuntime | 181.68 | 13.64% | 0.00 | `node:internal/modules/cjs/loader:1192` |
| `(anonymous)` | nodeRuntime | 174.35 | 13.09% | 0.00 | `node:internal/modules/cjs/loader:1489` |
| `executeUserEntryPoint` | nodeRuntime | 170.15 | 12.77% | 0.00 | `node:internal/modules/run_main:156` |
| `(anonymous)` | nodeRuntime | 166.17 | 12.48% | 0.00 | `node:internal/modules/cjs/loader:1877` |
| `(anonymous)` | nodeRuntime | 162.99 | 12.24% | 0.00 | `node:internal/modules/cjs/loader:1730` |
| `check` | dependencies | 161.46 | 12.12% | 0.00 | `file:///app/node_modules/prisma/build/child.js:82826` |
| `(anonymous)` | dependencies | 156.13 | 11.72% | 7.85 | `file:///app/node_modules/prisma/build/child.js:82312` |
| `fetch` | dependencies | 156.13 | 11.72% | 0.00 | `file:///app/node_modules/prisma/build/child.js:82302` |
| `compileForInternalLoader` | nodeRuntime | 123.50 | 9.27% | 50.73 | `node:internal/bootstrap/realm:384` |
| `ClientRequest` | nodeRuntime | 96.96 | 7.28% | 4.38 | `node:_http_client:190` |
| `request` | nodeRuntime | 96.96 | 7.28% | 0.00 | `node:https:765` |
| `addRequest` | nodeRuntime | 90.42 | 6.79% | 0.00 | `node:_http_agent:372` |
| `addRequest` | nodeRuntime | 90.42 | 6.79% | 0.00 | `node:https:485` |

### Top non-idle call stacks

- **70.99 ms (5.33%):** `(anonymous) (node:internal/modules/cjs/loader:1192) -> (anonymous) (node:internal/modules/cjs/loader:1489) -> (anonymous) (node:internal/modules/cjs/loader:1877) -> (anonymous) (node:internal/modules/cjs/loader:1730) -> wrapSafe (node:internal/modules/cjs/loader:1670)`
- **44.48 ms (3.34%):** `ssl.onhandshakedone (node:internal/tls/wrap:1047) -> TLSSocket._finishInit (node:internal/tls/wrap:1237) -> emit (node:events:465) -> onConnectSecure (node:internal/tls/wrap:1864) -> TLSSocket.getPeerCertificate (node:internal/tls/wrap:1314)`
- **42.55 ms (3.19%):** `(program) (native:-1)`
- **37.66 ms (2.83%):** `loadBuiltinWithHooks (node:internal/modules/cjs/loader:1158) -> loadBuiltinModule (node:internal/modules/helpers:112) -> compileForPublicLoader (node:internal/bootstrap/realm:331) -> compileForInternalLoader (node:internal/bootstrap/realm:384) -> (anonymous) (node:zlib:0)`
- **34.19 ms (2.57%):** `check (file:///app/node_modules/prisma/build/child.js:82826) -> fetch (file:///app/node_modules/prisma/build/child.js:82302) -> (anonymous) (file:///app/node_modules/prisma/build/child.js:82312) -> getNodeRequestOptions (file:///app/node_modules/prisma/build/child.js:82181)`
- **32.27 ms (2.42%):** `(garbage collector) (native:-1)`
- **31.55 ms (2.37%):** `requireBuiltin (node:internal/bootstrap/realm:421) -> compileForInternalLoader (node:internal/bootstrap/realm:384) -> (anonymous) (node:internal/child_process:0) -> requireBuiltin (node:internal/bootstrap/realm:421) -> compileForInternalLoader (node:internal/bootstrap/realm:384)`
- **26.62 ms (2.00%):** `(anonymous) (node:net:1390) -> lookupAndConnectMultiple (node:net:1442) -> defaultTriggerAsyncIdScope (node:internal/async_hooks:462) -> emitLookup (node:net:1445) -> lookup (node:dns:142)`

