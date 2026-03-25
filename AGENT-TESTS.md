# AGENT-TESTS — Stable Context (extracted from CLAUDE.md)
# Load this file instead of re-reading the full CLAUDE.md each session.

---

## Domain Vocabulary (§2)

### Actor Roles → `ActorRole` enum
| Value | Name | Real-world |
|---|---|---|
| 0 | None | — |
| 1 | Extractor | Artisanal cobalt mine, DRC |
| 2 | Smelter | Umicore, Freeport Cobalt |
| 3 | Manufacturer | Battery cell maker, chip fab |
| 4 | OEM | Apple, Samsung, Dell |
| 5 | Distributor | Arrow Electronics, Ingram Micro |
| 6 | Certifier | RMI |
| 7 | Auditor | ITSCI auditor |

### Enums (all five)
```
MaterialStatus:   Created=0 InTransit=1 Processing=2 QualityCheck=3 Finished=4 Delivered=5
ActorRole:        None=0 Extractor=1 Smelter=2 Manufacturer=3 OEM=4 Distributor=5 Certifier=6 Auditor=7
CertificateType:  Origin=0 Quality=1 Sustainability=2 ISO9001=3 ISO14001=4 RMI=5 ITSCI=6 ConflictFree=7
CertificateStatus: Valid=0 Expired=1 Revoked=2
TransferStatus:   Pending=0 Accepted=1 Rejected=2
```

### Domain Terms
- **Mineral batch** — raw ore; **Refined lot** — smelter output; **Component** — manufactured part
- **Document hash** — SHA-256 PDF; **IPFS CID** — `ipfs://Qm...`
- **Waste/Merma** — inputQty − outputQty; output must always be ≤ input

---

## Full Contract Function List (§5)

### Signatures + access
```solidity
// Actor
registerActor(string _name, ActorRole _role, string _location)          // any EOA
certifyIssuer(address _issuerAddress)                                    // onlyAdmin
deactivateActor(address _actorAddress)                                   // onlyAdmin
approveActor(address _actorAddress)                                      // onlyAdmin
rejectActor(address _actorAddress)                                       // onlyAdmin
getActor(address _actorAddress) view → Actor

// Material
createMaterial(string _mineralType, string _origin, uint256 _quantity, string _unit) → uint256   // onlyActiveActor
createDerivedMaterial(string _mineralType, uint256[] _parentIds, uint256 _quantity, string _unit) → uint256
updateMaterialStatus(uint256 _materialId, MaterialStatus _newStatus)     // creator
getMaterial(uint256 _materialId) view → Material

// Process
recordProcess(uint256 _materialId, string _processType, string _plantLocation, uint256 _inputQty, uint256 _outputQty, string _metadata) → uint256
getMaterialProcesses(uint256 _materialId) view → Process[]

// Transfers
requestTransfer(uint256 _materialId, address _to, uint256 _quantity) → uint256
acceptTransfer(uint256 _transferId)    // recipient only
rejectTransfer(uint256 _transferId)    // recipient only
getTransfer(uint256 _transferId) view → Transfer

// Certificates
issueCertificate(uint256 _materialId, CertificateType _certType, string _issuer, string _docHash, string _ipfsCID, uint256 _expiryDate) → uint256  // isCertifiedIssuer
revokeCertificate(uint256 _certificateId, string _reason)               // issuer or admin
verifyCertificate(uint256 _certificateId) view → (bool isValid, CertificateStatus status)
getMaterialCertificates(uint256 _materialId) view → Certificate[]
getCertificate(uint256 _certificateId) view → Certificate

// Traceability
getFullTraceability(uint256 _materialId) view → (uint256[] ancestors, Process[] processHistory, Certificate[] certs)
verifyOriginChain(uint256 _materialId) view → bool
```

### Revert conditions to test
| Function | Revert condition |
|---|---|
| `registerActor` | Role = None; already registered |
| `certifyIssuer` | caller ≠ admin; actor not registered |
| `deactivateActor` | caller ≠ admin; actor not registered |
| `approveActor` | caller ≠ admin; actor not pending |
| `rejectActor` | caller ≠ admin; actor not pending |
| `createMaterial` | actor not active; qty = 0 |
| `createDerivedMaterial` | parent IDs empty; parent not found; actor not active |
| `updateMaterialStatus` | caller ≠ creator; material not found |
| `recordProcess` | outputQty > inputQty; actor not active |
| `requestTransfer` | caller ≠ material owner; qty > owned qty |
| `acceptTransfer` | caller ≠ recipient; transfer not Pending |
| `rejectTransfer` | caller ≠ recipient; transfer not Pending |
| `issueCertificate` | caller not certified issuer; material not found; expiry in past |
| `revokeCertificate` | caller ≠ issuer AND ≠ admin; already revoked |
| `verifyCertificate` | cert not found |

---

## Agent-Tests Rules (§6)

### Forge / Solidity tests (`sc/test/`)

- **Pattern:** Arrange → Act → Assert (every test)
- **Naming:** `test_RevertWhen_UnregisteredActorCreatesMaterial()` — descriptive, domain-specific
- **Cheatcodes:** `vm.prank()`, `vm.expectRevert()`, `vm.warp()`, `vm.deal()`
- Test **every** revert path from the table above — not just happy paths
- Fuzz quantity functions: `function testFuzz_RecordProcess(uint256 inputQty) public`
- Never import ethers.js or frontend code
- Coverage target: all public/external functions + all revert conditions
- Run `forge test` before marking work done

### Frontend unit tests (`web/src/`)

- **Framework:** Vitest + React Testing Library (never Jest unless already in package.json)
- **Mocking:** mock at module boundary — never hit real node or real MongoDB
  - `window.ethereum` → mock in test setup
  - ethers.js contract calls → vi.mock('ethers')
  - `fetch` / API routes → vi.fn() or msw
- **What to test:**
  - Hooks: `renderHook()` with mocked provider responses
  - Lib utils: pure unit tests, no DOM
  - API route handlers: mock Mongoose models, test req/res shapes
  - Key UI flows: assert on user-visible state changes
- **What NOT to test:** Shadcn primitives, Next.js internals, Tailwind classes
- TypeScript strict — no `any`, no `@ts-ignore` in tests
- Co-locate: `hooks/useWallet.test.ts` next to `hooks/useWallet.ts`
- Run `npm run test` (or `npx vitest run`) from `web/` before marking work done

---

## Anvil Test Accounts (§14)

| Role | Address | Private Key |
|---|---|---|
| Admin | `0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266` | `0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80` |
| Extractor | `0x70997970C51812dc3A010C7d01b50e0d17dc79C8` | `0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d` |
| Smelter | `0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC` | `0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a` |
| Manufacturer | `0x90F79bf6EB2c4f870365E785982E1f101E93b906` | `0x7c852118294e51e653712a81e05800f419141751be58f605c371e15141b007a6` |
| OEM | `0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65` | `0x47e179ec197488593b187f80a00eb0da91f1b9d0b13f8733639f19c30a34926a` |
| Certifier | `0x9965507D1a55bcC2695C58ba16FB37d819B0A4dc` | `0x8b3a350cf5c34c9194ca85829a2df0ec3153be0318b5e2d3348e872092edffba` |

> Test keys only — never use on mainnet.

---

## Forge Test Boilerplate

```solidity
// sc/test/IndustrialTraceability.t.sol
pragma solidity ^0.8.20;

import "forge-std/Test.sol";
import "../src/IndustrialTraceability.sol";

contract IndustrialTraceabilityTest is Test {
    IndustrialTraceability public traceability;

    address admin       = 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266;
    address extractor   = 0x70997970C51812dc3A010C7d01b50e0d17dc79C8;
    address smelter     = 0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC;
    address certifier   = 0x9965507D1a55bcC2695C58ba16FB37d819B0A4dc;

    function setUp() public {
        vm.prank(admin);
        traceability = new IndustrialTraceability();
    }

    // Happy path
    function test_RegisterActor_ExtractorRole() public {
        vm.prank(extractor);
        traceability.registerActor("Mine Alpha", ActorRole.Extractor, "Kolwezi, DRC");
        Actor memory a = traceability.getActor(extractor);
        assertEq(a.name, "Mine Alpha");
        assertEq(uint(a.role), uint(ActorRole.Extractor));
    }

    // Revert path
    function test_RevertWhen_UnregisteredActorCreatesMaterial() public {
        vm.prank(extractor);
        vm.expectRevert();
        traceability.createMaterial("Cobalt", "Kolwezi", 500, "kg");
    }

    // Fuzz
    function testFuzz_RecordProcess_OutputNeverExceedsInput(uint256 inputQty) public {
        vm.assume(inputQty > 0 && inputQty < type(uint128).max);
        // ... setup + assert outputQty <= inputQty
    }
}
```

---

## Vitest Boilerplate

```typescript
// web/src/hooks/useWallet.test.ts
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useWallet } from './useWallet';

vi.mock('ethers', () => ({
  BrowserProvider: vi.fn().mockImplementation(() => ({
    getSigner: vi.fn().mockResolvedValue({ getAddress: vi.fn().mockResolvedValue('0xabc') }),
  })),
}));

describe('useWallet', () => {
  beforeEach(() => {
    Object.defineProperty(window, 'ethereum', {
      value: { request: vi.fn().mockResolvedValue(['0xabc']) },
      writable: true,
    });
  });

  it('connects wallet and returns address', async () => {
    const { result } = renderHook(() => useWallet());
    await act(() => result.current.connect());
    expect(result.current.address).toBe('0xabc');
  });
});
```

---

## Out of Scope (§12)

- E2E tests (Playwright / Cypress)
- Jest (use Vitest)
- Hardhat
- Mocking that hits real Anvil / real MongoDB
