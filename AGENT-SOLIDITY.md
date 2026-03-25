# AGENT-SOLIDITY — Stable Context (extracted from CLAUDE.md)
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

### Material Terms
- **Mineral batch** — raw ore; **Refined lot** — smelter output
- **Component** — manufactured part; **Assembly** — final product
- **Derived material** — created from parent materials; **Parent IDs** — source material IDs
- **Waste/Merma** — inputQty − outputQty (output ≤ input always)

### Certificate Terms
- **Document hash** — SHA-256 of PDF; **IPFS CID** — `ipfs://Qm...`
- **Types:** Origin / Quality / Sustainability / ISO9001 / ISO14001 / RMI / ITSCI / ConflictFree

---

## Smart Contract Stack (§4)

| Item | Value |
|---|---|
| Language | Solidity `^0.8.20` (no floating pragma) |
| Framework | Foundry (forge + cast + anvil) — no Hardhat |
| Local node | Anvil `http://localhost:8545` Chain ID `31337` |
| Standards | OpenZeppelin (AccessControl, Ownable) |
| Style | NatSpec on **every** public/external function |

**File:** `sc/src/IndustrialTraceability.sol`
**Deploy script:** `sc/script/Deploy.s.sol`

---

## Contract Specification (§5 + docs/contract-spec.md)

### Enums

```solidity
enum MaterialStatus  { Created, InTransit, Processing, QualityCheck, Finished, Delivered }
enum ActorRole       { None, Extractor, Smelter, Manufacturer, OEM, Distributor, Certifier, Auditor }
enum CertificateType { Origin, Quality, Sustainability, ISO9001, ISO14001, RMI, ITSCI, ConflictFree }
enum CertificateStatus { Valid, Expired, Revoked }
enum TransferStatus  { Pending, Accepted, Rejected }
```

### Structs

```solidity
struct Material {
    uint256 id;
    address creator;
    string mineralType;        // "Cobalt"|"Coltan"|"Tantalum"|"Gold"
    string origin;             // mine location / facility name
    uint256 quantity;
    string unit;               // "kg"|"tons"|"g"
    uint256 dateCreated;
    MaterialStatus status;
    uint256[] parentIds;       // empty for raw extraction
    uint256[] certificateIds;
    uint256[] processIds;
}

struct Process {
    uint256 id;
    uint256 materialId;
    string processType;        // "Extraction"|"Smelting"|"Refining"|etc.
    address plant;
    string plantLocation;
    uint256 timestamp;
    uint256 inputQuantity;
    uint256 outputQuantity;    // <= inputQuantity
    string metadata;           // JSON string
}

struct Certificate {
    uint256 id;
    uint256 materialId;
    CertificateType certificateType;
    string issuer;             // org name
    address issuerAddress;
    string documentHash;       // SHA-256 of PDF
    uint256 issuedDate;
    uint256 expiryDate;
    CertificateStatus status;
    string ipfsCID;            // "ipfs://Qm..."
}

struct Actor {
    address actorAddress;
    string name;
    ActorRole role;
    string location;
    bool isActive;
    bool isCertifiedIssuer;
}

struct Transfer {
    uint256 id;
    address from;
    address to;
    uint256 materialId;
    uint256 quantity;
    uint256 dateCreated;
    TransferStatus status;
}
```

### Events

```solidity
event MaterialCreated(uint256 indexed materialId, address indexed creator, string mineralType, string origin);
event DerivedMaterialCreated(uint256 indexed newMaterialId, uint256[] parentIds);
event ProcessRecorded(uint256 indexed processId, uint256 indexed materialId, string processType, address plant);
event MaterialStatusChanged(uint256 indexed materialId, MaterialStatus newStatus);
event MaterialTransferred(uint256 indexed materialId, address indexed from, address indexed to);
event CertificateIssued(uint256 indexed certificateId, uint256 indexed materialId, CertificateType certType, address issuer);
event CertificateRevoked(uint256 indexed certificateId, string reason);
event ActorRegistered(address indexed actorAddress, string name, ActorRole role);
event ActorDeactivated(address indexed actorAddress);
event TransferRequested(uint256 indexed transferId, address indexed from, address indexed to, uint256 materialId);
event TransferAccepted(uint256 indexed transferId);
event TransferRejected(uint256 indexed transferId);
```

### Function Signatures

```solidity
// Actor management
function registerActor(string memory _name, ActorRole _role, string memory _location) external;
function certifyIssuer(address _issuerAddress) external;         // onlyAdmin
function deactivateActor(address _actorAddress) external;        // onlyAdmin
function approveActor(address _actorAddress) external;           // onlyAdmin
function rejectActor(address _actorAddress) external;            // onlyAdmin
function getActor(address _actorAddress) external view returns (Actor memory);

// Material management
function createMaterial(string memory _mineralType, string memory _origin, uint256 _quantity, string memory _unit) external returns (uint256);
function createDerivedMaterial(string memory _mineralType, uint256[] memory _parentIds, uint256 _quantity, string memory _unit) external returns (uint256);
function updateMaterialStatus(uint256 _materialId, MaterialStatus _newStatus) external;
function getMaterial(uint256 _materialId) external view returns (Material memory);

// Process recording
function recordProcess(uint256 _materialId, string memory _processType, string memory _plantLocation, uint256 _inputQty, uint256 _outputQty, string memory _metadata) external returns (uint256);
function getMaterialProcesses(uint256 _materialId) external view returns (Process[] memory);

// Transfers
function requestTransfer(uint256 _materialId, address _to, uint256 _quantity) external returns (uint256);
function acceptTransfer(uint256 _transferId) external;
function rejectTransfer(uint256 _transferId) external;
function getTransfer(uint256 _transferId) external view returns (Transfer memory);

// Certificates
function issueCertificate(uint256 _materialId, CertificateType _certType, string memory _issuer, string memory _docHash, string memory _ipfsCID, uint256 _expiryDate) external returns (uint256);
function revokeCertificate(uint256 _certificateId, string memory _reason) external;
function verifyCertificate(uint256 _certificateId) external view returns (bool isValid, CertificateStatus status);
function getMaterialCertificates(uint256 _materialId) external view returns (Certificate[] memory);
function getCertificate(uint256 _certificateId) external view returns (Certificate memory);

// Traceability
function getFullTraceability(uint256 _materialId) external view returns (uint256[] memory ancestors, Process[] memory processHistory, Certificate[] memory certs);
function verifyOriginChain(uint256 _materialId) external view returns (bool);
```

---

## Agent-Solidity Rules (§6)

- NatSpec on every public/external function: `@notice`, `@param`, `@return`
- Custom errors over `require` strings (gas efficiency)
- `external` over `public` for functions not called internally
- `pragma solidity ^0.8.20;` — no floating pragma
- Checks-effects-interactions on every state-changing function
- No dependencies outside §4 stack
- Run `forge build` before considering any change done

---

## Solidity Conventions (§8)

```solidity
// Custom errors pattern
error NotAuthorized(address caller, ActorRole required);
error MaterialNotFound(uint256 materialId);
error CertificateExpired(uint256 certificateId, uint256 expiryDate);

// Modifier pattern
modifier onlyAdmin() {
    if (msg.sender != admin) revert NotAuthorized(msg.sender, ActorRole.None);
    _;
}
modifier onlyActiveActor() { ... }
modifier onlyCertifiedIssuer() { ... }
```

---

## MCP Workflow (§10)

After every code change:
1. `forge_build` — must pass before anything else
2. `forge_test` / `forge_test_match` — all tests must pass
3. Fix failures → back to step 1
4. `forge_deploy` (when stable) → capture address
5. Update `web/src/contracts/config.ts` with new address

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

## Out of Scope (§12)

- Hardhat — Foundry only
- Proxies / upgradeability
- ERC-20, ERC-721 — custom structs only
- Mainnet deployment (Anvil locally; Sepolia for final submission)
