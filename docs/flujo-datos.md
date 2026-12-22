# Data Flow Diagrams — Electronics Supply Chain Traceability Platform

## Diagram 1: Certificate Issuance Flow

```mermaid
sequenceDiagram
    actor Certifier
    participant UI as Next.js Frontend
    participant Upload as /api/upload
    participant Pinata as Pinata IPFS
    participant Contract as IndustrialTraceability.sol
    participant Sync as /api/sync
    participant DB as MongoDB

    Certifier->>UI: Selects PDF certificate file
    UI->>UI: Computes SHA-256 document hash (lib/hash.ts)
    UI->>Upload: POST /api/upload { file }
    Upload->>Pinata: Upload PDF via Pinata HTTP API
    Pinata-->>Upload: ipfsCID
    Upload-->>UI: { ipfsCID }
    UI->>Contract: issueCertificate(materialId, certType, issuer, documentHash, ipfsCID, expiryDate) via ethers.js v6
    Contract->>Contract: Validates caller has Certifier role
    Contract->>Contract: Stores Certificate struct on-chain
    Contract-->>UI: CertificateIssued event emitted
    UI-->>Certifier: Transaction confirmed
    Sync->>Contract: queryFilter(CertificateIssued)
    Contract-->>Sync: Event log with certificate data
    Sync->>DB: Upsert certificate document
    UI->>DB: GET /api/certificates
    DB-->>UI: Certificate list for dashboard
```

---

## Diagram 2: Material Transfer Flow

```mermaid
sequenceDiagram
    actor Sender as Sender (Extractor / Smelter / Manufacturer / OEM)
    actor Recipient
    participant UI as Next.js Frontend
    participant Contract as IndustrialTraceability.sol
    participant Sync as /api/sync
    participant DB as MongoDB

    Sender->>UI: Initiates transfer of mineral batch / refined lot / component
    UI->>Contract: requestTransfer(materialId, recipientAddress) via ethers.js v6
    Contract->>Contract: Validates Sender owns material
    Contract->>Contract: Records pending transfer on-chain
    Contract-->>UI: TransferRequested event emitted
    UI-->>Sender: Transfer request submitted
    Sync->>Contract: queryFilter(TransferRequested)
    Contract-->>Sync: Event log with transfer data
    Sync->>DB: Upsert pending transfer document
    Recipient->>UI: Opens /transfers page
    UI->>DB: GET /api/transfers?recipient=...
    DB-->>UI: Pending transfer list
    UI-->>Recipient: Displays pending transfer
    Recipient->>UI: Accepts transfer
    UI->>Contract: acceptTransfer(transferId) via ethers.js v6
    Contract->>Contract: Validates Recipient is transfer target
    Contract->>Contract: Updates material ownership on-chain
    Contract-->>UI: TransferAccepted event emitted
    UI-->>Recipient: Transfer confirmed
    Sync->>Contract: queryFilter(TransferAccepted)
    Contract-->>Sync: Event log with updated ownership
    Sync->>DB: Update material owner in MongoDB
```

---

## Diagram 3: Actor Registration & Admin Approval Flow

```mermaid
sequenceDiagram
    actor NewActor as New Actor (Extractor / Smelter / Manufacturer / OEM / Distributor / Certifier / Auditor)
    actor Admin
    participant UI as Next.js Frontend
    participant Contract as IndustrialTraceability.sol
    participant Sync as /api/sync
    participant DB as MongoDB

    NewActor->>UI: Fills registration form (name, role, location)
    UI->>Contract: registerActor(name, role, location) via ethers.js v6
    Contract->>Contract: Stores actor with status = Pending
    Contract-->>UI: ActorRegistered event emitted
    UI-->>NewActor: Registration submitted — awaiting approval
    Sync->>Contract: queryFilter(ActorRegistered)
    Contract-->>Sync: Event log with actor data
    Sync->>DB: Upsert actor document with status Pending
    Admin->>UI: Opens /admin/actors page
    UI->>DB: GET /api/actors?status=Pending
    DB-->>UI: List of pending actors
    UI-->>Admin: Displays pending actor registrations
    Admin->>UI: Reviews actor and clicks Approve
    UI->>Contract: approveActor(actorAddress) via ethers.js v6
    Contract->>Contract: Validates caller is Admin
    Contract->>Contract: Updates actor status = Approved
    Contract-->>UI: ActorApproved event emitted
    UI-->>Admin: Actor approved
    Sync->>Contract: queryFilter(ActorApproved)
    Contract-->>Sync: Event log with approved actor
    Sync->>DB: Update actor status to Approved in MongoDB
    NewActor->>UI: Returns to platform
    UI->>Contract: Reads actor role — status Approved
    UI-->>NewActor: Can now create mineral batches and materials
```
