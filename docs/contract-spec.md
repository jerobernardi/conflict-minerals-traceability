# Smart Contract Specification

**File:** `sc/src/IndustrialTraceability.sol`

## Enums

```solidity
enum MaterialStatus { Created, InTransit, Processing, QualityCheck, Finished, Delivered }
enum ActorRole { None, Extractor, Smelter, Manufacturer, OEM, Distributor, Certifier, Auditor }
enum CertificateType { Origin, Quality, Sustainability, ISO9001, ISO14001, RMI, ITSCI, ConflictFree }
enum CertificateStatus { Valid, Expired, Revoked }
enum TransferStatus { Pending, Accepted, Rejected }
```

## Core Structs

```solidity
struct Material {
    uint256 id;
    address creator;
    string mineralType;        // "Cobalt", "Coltan", "Tantalum", "Gold"
    string origin;             // Mine location / facility name
    uint256 quantity;
    string unit;               // "kg", "tons", "g"
    uint256 dateCreated;
    MaterialStatus status;
    uint256[] parentIds;       // Source materials (empty for raw extraction)
    uint256[] certificateIds;
    uint256[] processIds;
}

struct Process {
    uint256 id;
    uint256 materialId;
    string processType;        // "Extraction", "Smelting", "Refining", etc.
    address plant;
    string plantLocation;
    uint256 timestamp;
    uint256 inputQuantity;
    uint256 outputQuantity;    // <= inputQuantity (waste is the difference)
    string metadata;           // JSON string for additional process details
}

struct Certificate {
    uint256 id;
    uint256 materialId;
    CertificateType certificateType;
    string issuer;             // "RMI", "ITSCI", issuing organization name
    address issuerAddress;
    string documentHash;       // SHA-256 of the PDF
    uint256 issuedDate;
    uint256 expiryDate;
    CertificateStatus status;
    string ipfsCID;            // Pinata CID — format: "ipfs://Qm..."
}

struct Actor {
    address actorAddress;
    string name;
    ActorRole role;
    string location;
    bool isActive;
    bool isCertifiedIssuer;    // Can issue certificates on-chain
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

## Required Events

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

## Required Functions

```solidity
// Actor management
function registerActor(string memory _name, ActorRole _role, string memory _location) external;
function certifyIssuer(address _issuerAddress) external;   // onlyAdmin
function deactivateActor(address _actorAddress) external;  // onlyAdmin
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

// Certificates
function issueCertificate(uint256 _materialId, CertificateType _certType, string memory _issuer, string memory _docHash, string memory _ipfsCID, uint256 _expiryDate) external returns (uint256);
function revokeCertificate(uint256 _certificateId, string memory _reason) external;
function verifyCertificate(uint256 _certificateId) external view returns (bool isValid, CertificateStatus status);
function getMaterialCertificates(uint256 _materialId) external view returns (Certificate[] memory);

// Traceability
function getFullTraceability(uint256 _materialId) external view returns (uint256[] memory ancestors, Process[] memory processHistory, Certificate[] memory certs);
function verifyOriginChain(uint256 _materialId) external view returns (bool);
```
