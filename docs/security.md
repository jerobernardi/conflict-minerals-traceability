# Security Notes

Scope: `sc/src/IndustrialTraceability.sol` and the API routes in `web/src/app/api`.
This is a self-review of a thesis project, not a third-party audit.

## Contract design

- The contract holds no funds and makes no external calls, so there is no
  reentrancy or payment surface.
- Access control is custom (no OpenZeppelin): `onlyAdmin`, `onlyActiveActor` and
  `onlyCertifiedIssuer`. The admin is the deployer and is immutable.
- State-changing functions emit events, with one exception listed below.

## Issues found in review and fixed

These fixes do not change the ABI. **The Sepolia deployment predates them and
still has the original behaviour.**

| Issue | Fix |
|---|---|
| `createDerivedMaterial` checked ownership of the first parent only, so an actor could claim someone else's material as an input | Every parent is checked |
| `acceptTransfer` honoured an outdated request: with two pending transfers for one material, the second recipient could take it from its new owner | The sender must still own the material |
| `getFullTraceability` and `verifyOriginChain` reverted (panic `0x32`) when an ancestor was reachable by several paths | Ancestors are deduplicated when queued |

Regression tests: `sc/test/IndustrialTraceability.regression.t.sol`. They and the
invariant tests fail against the original contract.

## Known limitations

- `certifyIssuer` emits no event, so the off-chain index cannot follow changes to
  `isCertifiedIssuer`. It also does not require the Certifier role.
- The `quantity` of a transfer is informative: the whole material always moves.
- There is no mass balance. Parents are not consumed, and a derived material's
  quantity is not checked against its parents or processes.
- Roles are not enforced for creating materials or recording processes: any
  approved actor can do it.
- `updateMaterialStatus` accepts any status transition.
- Deactivation is final. The actor's materials cannot be moved, but a deactivated
  certifier can still revoke its own certificates.
- A pending request from A to B becomes valid again if A gives the material away
  and later gets it back. Reject unwanted requests.
- The admin is a single key that cannot be rotated.
- Lineage queries walk an unbounded graph. They are views meant for off-chain
  `eth_call`; a very large graph can exceed a node's limits.

## Slither

Slither 0.11.4, excluding libraries, tests and scripts: 65 results, none of them
a real issue.

| Detector | Severity | Count | Assessment |
|---|---|---|---|
| `incorrect-equality` | Medium | 8 | False positive. `id == 0` checks for records that do not exist and ID comparisons in the deduplication; no balances are involved |
| `timestamp` | Low | 11 | Accepted. Certificate expiry needs `block.timestamp` and works on a scale of days; the others compare stored values that carry a timestamp |
| `naming-convention` | Informational | 45 | Accepted. `_param` style |
| `solc-version` | Informational | 1 | Accepted. The pragma is `^0.8.20`, builds are pinned to 0.8.30 |

```bash
cd sc && slither . --filter-paths "lib|test|script"
```

## Web application

The API has **no authentication**. This is acceptable for a local demo, where
the chain is the source of truth, but not for a public deployment:

- `/api/upload` accepts any PDF without a size limit and spends the Pinata quota
  of the server's account.
- `/api/certificate-requests` trusts the address in the request body, so requests
  and reviews can be impersonated. They exist only off-chain: issuing the
  certificate itself still needs a certifier's signature.
- `/api/sync` can be triggered by anyone, and event scanning is not rate limited.

Fixed in review: addresses from query parameters are escaped before being used in
a regular expression, certificate request bodies are validated, and an unused
`POST /api/certificates` that could overwrite indexed certificates was removed.

`npm audit --omit=dev` reports known vulnerabilities in the locked dependencies,
including Next.js 16.1.7. Update them before exposing the app to a network.
