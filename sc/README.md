# Smart contract

`IndustrialTraceability.sol` stores actors, materials, processes, transfers and
certificates, and answers lineage queries. It has no external dependencies;
`forge-std` is used only by the tests and the deploy script.

```bash
forge install foundry-rs/forge-std@v1.15.0 --no-git   # first time only
forge build
forge test
forge coverage --no-match-coverage 'script|test'
```

| Path | Content |
|---|---|
| `src/IndustrialTraceability.sol` | The contract |
| `script/Deploy.s.sol` | Deployment. Reads `PRIVATE_KEY` from the environment; the deployer becomes the admin |
| `test/IndustrialTraceability.t.sol` | Unit tests |
| `test/IndustrialTraceability.reverts.t.sol` | Revert paths |
| `test/IndustrialTraceability.regression.t.sol` | Tests for bugs found in review |
| `test/IndustrialTraceability.invariant.t.sol` | Stateful invariants |

See the [contract specification](../docs/contract-spec.md), the
[security notes](../docs/security.md) and the [main README](../README.md) for
deployment.
