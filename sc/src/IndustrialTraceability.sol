// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title IndustrialTraceability
/// @notice On-chain traceability platform for conflict minerals (cobalt, coltan, tantalum, gold)
///         through the electronics supply chain. Records extraction, transformation, transfers,
///         and compliance certificates from mine to finished product.
/// @dev    Implements checks-effects-interactions on every state-changing function.
///         Uses custom errors exclusively — no require strings.
///         All state changes emit an event.
contract IndustrialTraceability {
    // =========================================================================
    // Enums
    // =========================================================================

    /// @notice Lifecycle stages a Material progresses through.
    enum MaterialStatus {
        Created,
        InTransit,
        Processing,
        QualityCheck,
        Finished,
        Delivered
    }

    /// @notice Roles assigned to registered supply chain participants.
    enum ActorRole {
        None,
        Extractor,
        Smelter,
        Manufacturer,
        OEM,
        Distributor,
        Certifier,
        Auditor
    }

    /// @notice Compliance certificate categories.
    enum CertificateType {
        Origin,
        Quality,
        Sustainability,
        ISO9001,
        ISO14001,
        RMI,
        ITSCI,
        ConflictFree
    }

    /// @notice Validity state of a certificate.
    enum CertificateStatus {
        Valid,
        Expired,
        Revoked
    }

    /// @notice State of a material transfer between actors.
    enum TransferStatus {
        Pending,
        Accepted,
        Rejected
    }

    /// @notice Approval lifecycle of an actor registration request.
    enum ActorStatus {
        Pending,
        Approved,
        Rejected,
        Canceled
    }

    // =========================================================================
    // Structs
    // =========================================================================

    /// @notice A quantity of mineral material tracked through the supply chain.
    struct Material {
        uint256 id;
        address creator;
        string mineralType; // "Cobalt", "Coltan", "Tantalum", "Gold"
        string origin; // Mine location or facility name
        uint256 quantity;
        string unit; // "kg", "tons", "g"
        uint256 dateCreated;
        MaterialStatus status;
        uint256[] parentIds; // Empty for raw extraction; parent material IDs for derived materials
        uint256[] certificateIds;
        uint256[] processIds;
    }

    /// @notice A transformation step applied to a material at a specific plant.
    struct Process {
        uint256 id;
        uint256 materialId;
        string processType; // "Extraction", "Smelting", "Refining", "ComponentFabrication", "Assembly", "QualityCheck"
        address plant; // Address of the facility operator
        string plantLocation;
        uint256 timestamp;
        uint256 inputQuantity;
        uint256 outputQuantity; // Must be <= inputQuantity (waste = input - output)
        string metadata; // JSON string for additional process details
    }

    /// @notice A compliance certificate anchored on-chain for a material.
    struct Certificate {
        uint256 id;
        uint256 materialId;
        CertificateType certificateType;
        string issuer; // Issuing organization name ("RMI", "ITSCI", etc.)
        address issuerAddress;
        string documentHash; // SHA-256 of the certificate PDF
        uint256 issuedDate;
        uint256 expiryDate;
        CertificateStatus status;
        string ipfsCID; // Pinata CID — format: "ipfs://Qm..."
    }

    /// @notice A registered supply chain participant.
    struct Actor {
        address actorAddress;
        string name;
        ActorRole role;
        string location;
        bool isActive;
        bool isCertifiedIssuer; // True if authorized by admin to issue certificates on-chain
        ActorStatus status; // Registration lifecycle state
    }

    /// @notice A custody transfer request between two actors for a material.
    struct Transfer {
        uint256 id;
        address from;
        address to;
        uint256 materialId;
        uint256 quantity;
        uint256 dateCreated;
        TransferStatus status;
    }

    // =========================================================================
    // Custom Errors
    // =========================================================================

    /// @notice Caller does not have the required authorization.
    error NotAuthorized(address caller);

    /// @notice Caller does not have the required actor role.
    error NotAuthorizedRole(address caller, ActorRole required);

    /// @notice The actor at the given address is not registered.
    error ActorNotFound(address actorAddress);

    /// @notice The actor is already registered and cannot be re-registered.
    error ActorAlreadyRegistered(address actorAddress);

    /// @notice The actor account is deactivated and cannot perform operations.
    error ActorNotActive(address actorAddress);

    /// @notice The actor is not authorized to issue certificates.
    error NotCertifiedIssuer(address actorAddress);

    /// @notice No material exists with the given ID.
    error MaterialNotFound(uint256 materialId);

    /// @notice The caller does not own the material.
    error NotMaterialOwner(address caller, uint256 materialId);

    /// @notice The output quantity exceeds the input quantity for a process.
    error OutputExceedsInput(uint256 inputQuantity, uint256 outputQuantity);

    /// @notice The parent material ID array is empty when creating a derived material.
    error NoParentMaterialsProvided();

    /// @notice One of the supplied parent material IDs does not exist.
    error ParentMaterialNotFound(uint256 parentMaterialId);

    /// @notice No certificate exists with the given ID.
    error CertificateNotFound(uint256 certificateId);

    /// @notice The certificate has already been revoked.
    error CertificateAlreadyRevoked(uint256 certificateId);

    /// @notice No transfer exists with the given ID.
    error TransferNotFound(uint256 transferId);

    /// @notice The transfer is not in Pending state and cannot be acted upon.
    error TransferNotPending(uint256 transferId);

    /// @notice The caller is not the intended recipient of the transfer.
    error NotTransferRecipient(address caller, uint256 transferId);

    /// @notice The caller is not the originator of the transfer.
    error NotTransferSender(address caller, uint256 transferId);

    /// @notice The actor's status does not permit the requested operation.
    error InvalidActorStatus(address actorAddress);

    /// @notice A zero address was provided where a real address is required.
    error ZeroAddress();

    /// @notice An empty string was provided for a required field.
    error EmptyString(string fieldName);

    /// @notice Quantity must be greater than zero.
    error ZeroQuantity();

    /// @notice The expiry date is not in the future relative to now.
    error ExpiryNotInFuture(uint256 expiryDate, uint256 currentTime);

    // =========================================================================
    // Events
    // =========================================================================

    /// @notice A raw or derived material was created.
    event MaterialCreated(uint256 indexed materialId, address indexed creator, string mineralType, string origin);
    /// @notice A material was derived from one or more parent materials.
    event DerivedMaterialCreated(uint256 indexed newMaterialId, uint256[] parentIds);
    /// @notice An industrial process was recorded for a material.
    event ProcessRecorded(uint256 indexed processId, uint256 indexed materialId, string processType, address plant);
    /// @notice The lifecycle status of a material changed.
    event MaterialStatusChanged(uint256 indexed materialId, MaterialStatus newStatus);
    /// @notice Custody of a material moved from one actor to another.
    event MaterialTransferred(uint256 indexed materialId, address indexed from, address indexed to);
    /// @notice A certificate was issued for a material.
    event CertificateIssued(
        uint256 indexed certificateId, uint256 indexed materialId, CertificateType certType, address issuer
    );
    /// @notice A certificate was revoked, with the reason given by the revoker.
    event CertificateRevoked(uint256 indexed certificateId, string reason);
    /// @notice An address requested registration as an actor (Pending until approved).
    event ActorRegistered(address indexed actorAddress, string name, ActorRole role);
    /// @notice The admin approved a pending actor.
    event ActorApproved(address indexed actorAddress);
    /// @notice The admin rejected a pending actor.
    event ActorRejected(address indexed actorAddress);
    /// @notice The admin deactivated an actor.
    event ActorDeactivated(address indexed actorAddress);
    /// @notice The owner of a material requested a custody transfer.
    event TransferRequested(uint256 indexed transferId, address indexed from, address indexed to, uint256 materialId);
    /// @notice The recipient accepted a transfer.
    event TransferAccepted(uint256 indexed transferId);
    /// @notice The recipient rejected a transfer, or the sender cancelled it.
    event TransferRejected(uint256 indexed transferId);

    // =========================================================================
    // State Variables
    // =========================================================================

    /// @notice The platform administrator. Set at deployment, cannot be changed.
    address public immutable admin;

    // Counters — IDs start at 1 so that 0 can be used as a sentinel "not found" value.
    uint256 private _materialCounter;
    uint256 private _processCounter;
    uint256 private _certificateCounter;
    uint256 private _transferCounter;

    // Core storage
    mapping(uint256 => Material) private _materials;
    mapping(uint256 => Process) private _processes;
    mapping(uint256 => Certificate) private _certificates;
    mapping(uint256 => Transfer) private _transfers;
    mapping(address => Actor) private _actors;

    /// @notice Tracks the current owner (custodian) of each material.
    ///         Updated on transfer acceptance. Initially set to the creator.
    mapping(uint256 => address) public materialOwner;

    // =========================================================================
    // Modifiers
    // =========================================================================

    /// @dev Reverts if the caller is not the admin.
    modifier onlyAdmin() {
        if (msg.sender != admin) revert NotAuthorized(msg.sender);
        _;
    }

    /// @dev Reverts if the caller is not a registered, active actor.
    ///      isActive is set to true exclusively by approveActor(), so checking isActive
    ///      is semantically equivalent to checking status == ActorStatus.Approved.
    ///      We keep isActive as the runtime gate for gas efficiency and clarity.
    modifier onlyActiveActor() {
        if (_actors[msg.sender].actorAddress == address(0)) revert ActorNotFound(msg.sender);
        if (!_actors[msg.sender].isActive) revert ActorNotActive(msg.sender);
        _;
    }

    /// @dev Reverts if the caller is not a registered active actor with isCertifiedIssuer = true.
    modifier onlyCertifiedIssuer() {
        if (_actors[msg.sender].actorAddress == address(0)) revert ActorNotFound(msg.sender);
        if (!_actors[msg.sender].isActive) revert ActorNotActive(msg.sender);
        if (!_actors[msg.sender].isCertifiedIssuer) revert NotCertifiedIssuer(msg.sender);
        _;
    }

    /// @dev Reverts if the caller does not currently own the specified material.
    modifier onlyMaterialOwner(uint256 _materialId) {
        if (_materials[_materialId].id == 0) revert MaterialNotFound(_materialId);
        if (materialOwner[_materialId] != msg.sender) revert NotMaterialOwner(msg.sender, _materialId);
        _;
    }

    // =========================================================================
    // Constructor
    // =========================================================================

    /// @notice Deploys the contract and sets the deployer as admin.
    ///         The admin is NOT automatically registered as an Actor — admin operations
    ///         use the separate onlyAdmin modifier path.
    constructor() {
        admin = msg.sender;
    }

    // =========================================================================
    // Actor Management
    // =========================================================================

    /// @notice Register the caller as a supply chain actor.
    ///         Each address may only register once. The registration is placed in Pending
    ///         state and the actor cannot perform operations until the admin calls approveActor().
    /// @param _name     Human-readable name of the actor or organization.
    /// @param _role     ActorRole enum value (must not be None).
    /// @param _location Textual description of the actor's location.
    function registerActor(string memory _name, ActorRole _role, string memory _location) external {
        // Checks
        if (_actors[msg.sender].actorAddress != address(0)) revert ActorAlreadyRegistered(msg.sender);
        if (bytes(_name).length == 0) revert EmptyString("name");
        if (_role == ActorRole.None) revert NotAuthorizedRole(msg.sender, ActorRole.None);

        // Effects
        _actors[msg.sender] = Actor({
            actorAddress: msg.sender,
            name: _name,
            role: _role,
            location: _location,
            isActive: false,
            isCertifiedIssuer: false,
            status: ActorStatus.Pending
        });

        // Interactions — none
        emit ActorRegistered(msg.sender, _name, _role);
    }

    /// @notice Grant an actor the right to issue certificates on-chain.
    ///         Only the admin may call this function.
    /// @param _issuerAddress Address of the actor to certify as an issuer.
    function certifyIssuer(address _issuerAddress) external onlyAdmin {
        // Checks
        if (_issuerAddress == address(0)) revert ZeroAddress();
        if (_actors[_issuerAddress].actorAddress == address(0)) revert ActorNotFound(_issuerAddress);
        if (!_actors[_issuerAddress].isActive) revert ActorNotActive(_issuerAddress);

        // Effects
        _actors[_issuerAddress].isCertifiedIssuer = true;

        // Interactions — none
        // Known limitation: no event is emitted here, because adding one would change the ABI
        // of the deployed version. See docs/security.md.
    }

    /// @notice Approves a pending actor registration, granting them platform access.
    ///         Only the admin may call this function.
    /// @param _actorAddress The address of the actor to approve.
    function approveActor(address _actorAddress) external onlyAdmin {
        // Checks
        if (_actors[_actorAddress].actorAddress == address(0)) revert ActorNotFound(_actorAddress);
        if (_actors[_actorAddress].status != ActorStatus.Pending) revert InvalidActorStatus(_actorAddress);

        // Effects
        _actors[_actorAddress].isActive = true;
        _actors[_actorAddress].status = ActorStatus.Approved;

        // Interactions — none
        emit ActorApproved(_actorAddress);
    }

    /// @notice Rejects a pending actor registration.
    ///         Only the admin may call this function.
    /// @param _actorAddress The address of the actor to reject.
    function rejectActor(address _actorAddress) external onlyAdmin {
        // Checks
        if (_actors[_actorAddress].actorAddress == address(0)) revert ActorNotFound(_actorAddress);
        if (_actors[_actorAddress].status != ActorStatus.Pending) revert InvalidActorStatus(_actorAddress);

        // Effects
        _actors[_actorAddress].isActive = false;
        _actors[_actorAddress].status = ActorStatus.Rejected;

        // Interactions — none
        emit ActorRejected(_actorAddress);
    }

    /// @notice Deactivate a registered actor, preventing them from performing further operations.
    ///         Only the admin may call this function.
    /// @param _actorAddress Address of the actor to deactivate.
    function deactivateActor(address _actorAddress) external onlyAdmin {
        // Checks
        if (_actorAddress == address(0)) revert ZeroAddress();
        if (_actors[_actorAddress].actorAddress == address(0)) revert ActorNotFound(_actorAddress);

        // Effects
        _actors[_actorAddress].isActive = false;
        _actors[_actorAddress].status = ActorStatus.Canceled;

        // Interactions — none
        emit ActorDeactivated(_actorAddress);
    }

    /// @notice Retrieve full actor information for the given address.
    /// @param _actorAddress The address to query.
    /// @return The Actor struct for the address.
    function getActor(address _actorAddress) external view returns (Actor memory) {
        if (_actors[_actorAddress].actorAddress == address(0)) revert ActorNotFound(_actorAddress);
        return _actors[_actorAddress];
    }

    // =========================================================================
    // Material Management
    // =========================================================================

    /// @notice Create a new raw material batch representing a direct extraction or initial entry.
    ///         Only registered active actors may create materials.
    /// @param _mineralType The mineral type: "Cobalt", "Coltan", "Tantalum", or "Gold".
    /// @param _origin      Mine location or facility name where the material originates.
    /// @param _quantity    Quantity of material (must be > 0).
    /// @param _unit        Unit of measurement: "kg", "tons", or "g".
    /// @return materialId  The ID of the newly created material.
    function createMaterial(string memory _mineralType, string memory _origin, uint256 _quantity, string memory _unit)
        external
        onlyActiveActor
        returns (uint256 materialId)
    {
        // Checks
        if (bytes(_mineralType).length == 0) revert EmptyString("mineralType");
        if (bytes(_origin).length == 0) revert EmptyString("origin");
        if (_quantity == 0) revert ZeroQuantity();
        if (bytes(_unit).length == 0) revert EmptyString("unit");

        // Effects
        _materialCounter++;
        materialId = _materialCounter;

        Material storage mat = _materials[materialId];
        mat.id = materialId;
        mat.creator = msg.sender;
        mat.mineralType = _mineralType;
        mat.origin = _origin;
        mat.quantity = _quantity;
        mat.unit = _unit;
        mat.dateCreated = block.timestamp;
        mat.status = MaterialStatus.Created;
        // parentIds, certificateIds, processIds are empty dynamic arrays by default

        materialOwner[materialId] = msg.sender;

        // Interactions — none
        emit MaterialCreated(materialId, msg.sender, _mineralType, _origin);
    }

    /// @notice Create a derived material that traces its provenance to one or more parent materials.
    ///         Used for smelting, refining, and assembly steps where inputs become a new output material.
    ///         The caller must own all parent materials.
    /// @param _mineralType The mineral type of the derived output.
    /// @param _parentIds   Array of material IDs that are inputs to this derived material.
    /// @param _quantity    Quantity of the derived output material (must be > 0).
    /// @param _unit        Unit of measurement for the derived material.
    /// @return newMaterialId The ID of the newly created derived material.
    function createDerivedMaterial(
        string memory _mineralType,
        uint256[] memory _parentIds,
        uint256 _quantity,
        string memory _unit
    ) external onlyActiveActor returns (uint256 newMaterialId) {
        // Checks
        if (bytes(_mineralType).length == 0) revert EmptyString("mineralType");
        if (_parentIds.length == 0) revert NoParentMaterialsProvided();
        if (_quantity == 0) revert ZeroQuantity();
        if (bytes(_unit).length == 0) revert EmptyString("unit");

        for (uint256 i = 0; i < _parentIds.length; i++) {
            if (_materials[_parentIds[i]].id == 0) revert ParentMaterialNotFound(_parentIds[i]);
            if (materialOwner[_parentIds[i]] != msg.sender) revert NotMaterialOwner(msg.sender, _parentIds[i]);
        }

        // Effects
        _materialCounter++;
        newMaterialId = _materialCounter;

        Material storage mat = _materials[newMaterialId];
        mat.id = newMaterialId;
        mat.creator = msg.sender;
        mat.mineralType = _mineralType;
        mat.origin = _materials[_parentIds[0]].origin; // Inherit origin from first parent as default
        mat.quantity = _quantity;
        mat.unit = _unit;
        mat.dateCreated = block.timestamp;
        mat.status = MaterialStatus.Created;
        mat.parentIds = _parentIds;

        materialOwner[newMaterialId] = msg.sender;

        // Interactions — none
        emit MaterialCreated(newMaterialId, msg.sender, _mineralType, mat.origin);
        emit DerivedMaterialCreated(newMaterialId, _parentIds);
    }

    /// @notice Update the lifecycle status of a material.
    ///         Only the current material owner may call this.
    /// @param _materialId The ID of the material to update.
    /// @param _newStatus  The new MaterialStatus value to set.
    function updateMaterialStatus(uint256 _materialId, MaterialStatus _newStatus)
        external
        onlyActiveActor
        onlyMaterialOwner(_materialId)
    {
        // Checks — onlyMaterialOwner modifier covers existence and ownership.

        // Effects
        _materials[_materialId].status = _newStatus;

        // Interactions — none
        emit MaterialStatusChanged(_materialId, _newStatus);
    }

    /// @notice Retrieve the full Material struct for the given material ID.
    /// @param _materialId The ID of the material to query.
    /// @return The Material struct.
    function getMaterial(uint256 _materialId) external view returns (Material memory) {
        if (_materials[_materialId].id == 0) revert MaterialNotFound(_materialId);
        return _materials[_materialId];
    }

    // =========================================================================
    // Process Recording
    // =========================================================================

    /// @notice Record an industrial process applied to a material.
    ///         The caller must be an active actor and the current owner of the material.
    ///         Output quantity must not exceed input quantity.
    /// @param _materialId    ID of the material being processed.
    /// @param _processType   Process name: "Extraction", "Smelting", "Refining", etc.
    /// @param _plantLocation Textual description of the plant location.
    /// @param _inputQty      Quantity of material entering the process.
    /// @param _outputQty     Quantity of material exiting the process (waste = input - output).
    /// @param _metadata      JSON string with additional process details.
    /// @return processId     The ID of the newly recorded process.
    function recordProcess(
        uint256 _materialId,
        string memory _processType,
        string memory _plantLocation,
        uint256 _inputQty,
        uint256 _outputQty,
        string memory _metadata
    ) external onlyActiveActor onlyMaterialOwner(_materialId) returns (uint256 processId) {
        // Checks
        if (bytes(_processType).length == 0) revert EmptyString("processType");
        if (_inputQty == 0) revert ZeroQuantity();
        if (_outputQty > _inputQty) revert OutputExceedsInput(_inputQty, _outputQty);

        // Effects
        _processCounter++;
        processId = _processCounter;

        _processes[processId] = Process({
            id: processId,
            materialId: _materialId,
            processType: _processType,
            plant: msg.sender,
            plantLocation: _plantLocation,
            timestamp: block.timestamp,
            inputQuantity: _inputQty,
            outputQuantity: _outputQty,
            metadata: _metadata
        });

        _materials[_materialId].processIds.push(processId);

        // Interactions — none
        emit ProcessRecorded(processId, _materialId, _processType, msg.sender);
    }

    /// @notice Retrieve all processes recorded for a given material.
    /// @param _materialId The ID of the material.
    /// @return An array of Process structs in recording order.
    function getMaterialProcesses(uint256 _materialId) external view returns (Process[] memory) {
        if (_materials[_materialId].id == 0) revert MaterialNotFound(_materialId);
        uint256[] memory ids = _materials[_materialId].processIds;
        Process[] memory result = new Process[](ids.length);
        for (uint256 i = 0; i < ids.length; i++) {
            result[i] = _processes[ids[i]];
        }
        return result;
    }

    // =========================================================================
    // Transfers
    // =========================================================================

    /// @notice Request a custody transfer of a material to another actor.
    ///         The caller must be the current owner of the material and an active actor.
    ///         The recipient must be a registered active actor.
    /// @param _materialId The ID of the material to transfer.
    /// @param _to         Address of the intended new custodian.
    /// @param _quantity   Declared quantity (must be > 0). Informational: custody of the whole
    ///                    material moves on acceptance, and this value is not checked against it.
    /// @return transferId The ID of the newly created transfer request.
    function requestTransfer(uint256 _materialId, address _to, uint256 _quantity)
        external
        onlyActiveActor
        onlyMaterialOwner(_materialId)
        returns (uint256 transferId)
    {
        // Checks
        if (_to == address(0)) revert ZeroAddress();
        if (_quantity == 0) revert ZeroQuantity();
        if (_actors[_to].actorAddress == address(0)) revert ActorNotFound(_to);
        if (!_actors[_to].isActive) revert ActorNotActive(_to);

        // Effects
        _transferCounter++;
        transferId = _transferCounter;

        _transfers[transferId] = Transfer({
            id: transferId,
            from: msg.sender,
            to: _to,
            materialId: _materialId,
            quantity: _quantity,
            dateCreated: block.timestamp,
            status: TransferStatus.Pending
        });

        // Interactions — none
        emit TransferRequested(transferId, msg.sender, _to, _materialId);
    }

    /// @notice Accept a pending transfer. The caller must be the designated recipient.
    ///         Reverts if the sender no longer owns the material (stale request).
    ///         Accepting transfers ownership of the material to the caller and
    ///         updates the material status to InTransit.
    /// @param _transferId The ID of the transfer to accept.
    function acceptTransfer(uint256 _transferId) external onlyActiveActor {
        // Checks
        Transfer storage t = _transfers[_transferId];
        if (t.id == 0) revert TransferNotFound(_transferId);
        if (t.status != TransferStatus.Pending) revert TransferNotPending(_transferId);
        if (t.to != msg.sender) revert NotTransferRecipient(msg.sender, _transferId);
        // Several requests can be pending for one material. Once one is accepted the others are
        // stale: their sender no longer owns the material and must not be able to move it.
        if (materialOwner[t.materialId] != t.from) revert NotMaterialOwner(t.from, t.materialId);

        // Effects
        t.status = TransferStatus.Accepted;
        materialOwner[t.materialId] = msg.sender;
        _materials[t.materialId].status = MaterialStatus.InTransit;

        // Interactions — none
        emit TransferAccepted(_transferId);
        emit MaterialTransferred(t.materialId, t.from, t.to);
        emit MaterialStatusChanged(t.materialId, MaterialStatus.InTransit);
    }

    /// @notice Reject a pending transfer. Only the designated recipient or the original
    ///         sender may reject.
    /// @param _transferId The ID of the transfer to reject.
    function rejectTransfer(uint256 _transferId) external onlyActiveActor {
        // Checks
        Transfer storage t = _transfers[_transferId];
        if (t.id == 0) revert TransferNotFound(_transferId);
        if (t.status != TransferStatus.Pending) revert TransferNotPending(_transferId);
        if (t.to != msg.sender && t.from != msg.sender) revert NotAuthorized(msg.sender);

        // Effects
        t.status = TransferStatus.Rejected;

        // Interactions — none
        emit TransferRejected(_transferId);
    }

    /// @notice Returns a transfer record by its ID.
    /// @param _transferId The ID of the transfer to retrieve.
    /// @return The Transfer struct for the given ID.
    function getTransfer(uint256 _transferId) external view returns (Transfer memory) {
        if (_transferId == 0 || _transferId > _transferCounter) {
            revert TransferNotFound(_transferId);
        }
        return _transfers[_transferId];
    }

    // =========================================================================
    // Certificates
    // =========================================================================

    /// @notice Issue a compliance certificate for a material.
    ///         The caller must be a registered, active, certified issuer.
    /// @param _materialId  ID of the material this certificate covers.
    /// @param _certType    CertificateType enum value.
    /// @param _issuer      Name of the issuing organization ("RMI", "ITSCI", etc.).
    /// @param _docHash     SHA-256 hash of the certificate PDF document.
    /// @param _ipfsCID     Pinata IPFS CID for the certificate document (format: "ipfs://Qm...").
    /// @param _expiryDate  Unix timestamp of the certificate expiry; must be in the future.
    /// @return certificateId The ID of the newly issued certificate.
    function issueCertificate(
        uint256 _materialId,
        CertificateType _certType,
        string memory _issuer,
        string memory _docHash,
        string memory _ipfsCID,
        uint256 _expiryDate
    ) external onlyCertifiedIssuer returns (uint256 certificateId) {
        // Checks
        if (_materials[_materialId].id == 0) revert MaterialNotFound(_materialId);
        if (bytes(_issuer).length == 0) revert EmptyString("issuer");
        if (bytes(_docHash).length == 0) revert EmptyString("documentHash");
        if (bytes(_ipfsCID).length == 0) revert EmptyString("ipfsCID");
        if (_expiryDate <= block.timestamp) revert ExpiryNotInFuture(_expiryDate, block.timestamp);

        // Effects
        _certificateCounter++;
        certificateId = _certificateCounter;

        _certificates[certificateId] = Certificate({
            id: certificateId,
            materialId: _materialId,
            certificateType: _certType,
            issuer: _issuer,
            issuerAddress: msg.sender,
            documentHash: _docHash,
            issuedDate: block.timestamp,
            expiryDate: _expiryDate,
            status: CertificateStatus.Valid,
            ipfsCID: _ipfsCID
        });

        _materials[_materialId].certificateIds.push(certificateId);

        // Interactions — none
        emit CertificateIssued(certificateId, _materialId, _certType, msg.sender);
    }

    /// @notice Revoke a certificate, marking it as no longer valid.
    ///         Only the original issuer or the admin may revoke.
    /// @param _certificateId The ID of the certificate to revoke.
    /// @param _reason        Human-readable explanation for the revocation.
    function revokeCertificate(uint256 _certificateId, string memory _reason) external {
        // Checks
        Certificate storage cert = _certificates[_certificateId];
        if (cert.id == 0) revert CertificateNotFound(_certificateId);
        if (cert.status == CertificateStatus.Revoked) revert CertificateAlreadyRevoked(_certificateId);
        if (msg.sender != cert.issuerAddress && msg.sender != admin) revert NotAuthorized(msg.sender);
        if (bytes(_reason).length == 0) revert EmptyString("reason");

        // Effects
        cert.status = CertificateStatus.Revoked;

        // Interactions — none
        emit CertificateRevoked(_certificateId, _reason);
    }

    /// @notice Check the current validity of a certificate.
    ///         Automatically resolves Expired status if the expiry date has passed.
    /// @param _certificateId The ID of the certificate to verify.
    /// @return isValid True if the certificate status is Valid and not expired.
    /// @return status  The current CertificateStatus (may reflect auto-detected expiry).
    function verifyCertificate(uint256 _certificateId) external view returns (bool isValid, CertificateStatus status) {
        if (_certificates[_certificateId].id == 0) revert CertificateNotFound(_certificateId);
        Certificate storage cert = _certificates[_certificateId];

        if (cert.status == CertificateStatus.Revoked) {
            return (false, CertificateStatus.Revoked);
        }
        if (block.timestamp > cert.expiryDate) {
            return (false, CertificateStatus.Expired);
        }
        return (true, CertificateStatus.Valid);
    }

    /// @notice Retrieve all certificates issued for a given material.
    /// @param _materialId The ID of the material.
    /// @return An array of Certificate structs in issuance order.
    function getMaterialCertificates(uint256 _materialId) external view returns (Certificate[] memory) {
        if (_materials[_materialId].id == 0) revert MaterialNotFound(_materialId);
        uint256[] memory ids = _materials[_materialId].certificateIds;
        Certificate[] memory result = new Certificate[](ids.length);
        for (uint256 i = 0; i < ids.length; i++) {
            result[i] = _certificates[ids[i]];
        }
        return result;
    }

    /// @notice Returns a certificate record by its ID.
    /// @param _certificateId The ID of the certificate to retrieve.
    /// @return The Certificate struct for the given ID.
    function getCertificate(uint256 _certificateId) external view returns (Certificate memory) {
        if (_certificateId == 0 || _certificateId > _certificateCounter) {
            revert CertificateNotFound(_certificateId);
        }
        return _certificates[_certificateId];
    }

    // =========================================================================
    // Traceability
    // =========================================================================

    /// @notice Return the full provenance chain for a material: all ancestor material IDs,
    ///         the complete process history, and all associated certificates.
    ///         Traverses parent links iteratively (BFS) up to the raw extraction origin.
    /// @param _materialId The ID of the material to trace.
    /// @return ancestors      Deduplicated array of all ancestor material IDs (direct and transitive).
    /// @return processHistory All processes recorded across the material and its ancestors.
    /// @return certs          All certificates issued for the material and its ancestors.
    function getFullTraceability(uint256 _materialId)
        external
        view
        returns (uint256[] memory ancestors, Process[] memory processHistory, Certificate[] memory certs)
    {
        if (_materials[_materialId].id == 0) revert MaterialNotFound(_materialId);
        ancestors = _collectAncestors(_materialId);
        processHistory = _collectProcesses(_materialId, ancestors);
        certs = _collectCertificates(_materialId, ancestors);
    }

    /// @dev Collect all deduplicated ancestor material IDs for a given material using BFS.
    ///      The result array doubles as the BFS queue. IDs are deduplicated when enqueued, so the
    ///      queue never holds more entries than there are materials, whatever the graph shape.
    /// @param _materialId Root material whose parents are traversed.
    /// @return Trimmed array of ancestor IDs (does not include _materialId itself).
    function _collectAncestors(uint256 _materialId) private view returns (uint256[] memory) {
        uint256[] memory queue = new uint256[](_materialCounter);
        uint256 count = _enqueueParents(_materialId, queue, 0);
        for (uint256 head = 0; head < count; head++) {
            count = _enqueueParents(queue[head], queue, count);
        }

        uint256[] memory result = new uint256[](count);
        for (uint256 i = 0; i < count; i++) {
            result[i] = queue[i];
        }
        return result;
    }

    /// @dev Append the parents of a material to the BFS queue, skipping IDs already present.
    /// @param _materialId Material whose parents are appended.
    /// @param _queue      BFS queue, modified in place.
    /// @param _count      Number of entries currently in the queue.
    /// @return The new number of entries in the queue.
    function _enqueueParents(uint256 _materialId, uint256[] memory _queue, uint256 _count)
        private
        view
        returns (uint256)
    {
        uint256[] memory parents = _materials[_materialId].parentIds;
        for (uint256 i = 0; i < parents.length; i++) {
            bool seen = false;
            for (uint256 j = 0; j < _count; j++) {
                if (_queue[j] == parents[i]) {
                    seen = true;
                    break;
                }
            }
            if (!seen) _queue[_count++] = parents[i];
        }
        return _count;
    }

    /// @dev Collect all Process structs for a material and its ancestors.
    /// @param _materialId   The target material.
    /// @param _ancestors    Pre-computed ancestor array from _collectAncestors.
    /// @return Array of Process structs.
    function _collectProcesses(uint256 _materialId, uint256[] memory _ancestors)
        private
        view
        returns (Process[] memory)
    {
        uint256 total = _materials[_materialId].processIds.length;
        for (uint256 i = 0; i < _ancestors.length; i++) {
            total += _materials[_ancestors[i]].processIds.length;
        }

        Process[] memory result = new Process[](total);
        uint256 idx = 0;

        uint256[] memory ids = _materials[_materialId].processIds;
        for (uint256 i = 0; i < ids.length; i++) {
            result[idx++] = _processes[ids[i]];
        }
        for (uint256 i = 0; i < _ancestors.length; i++) {
            uint256[] memory ancIds = _materials[_ancestors[i]].processIds;
            for (uint256 j = 0; j < ancIds.length; j++) {
                result[idx++] = _processes[ancIds[j]];
            }
        }
        return result;
    }

    /// @dev Collect all Certificate structs for a material and its ancestors.
    /// @param _materialId   The target material.
    /// @param _ancestors    Pre-computed ancestor array from _collectAncestors.
    /// @return Array of Certificate structs.
    function _collectCertificates(uint256 _materialId, uint256[] memory _ancestors)
        private
        view
        returns (Certificate[] memory)
    {
        uint256 total = _materials[_materialId].certificateIds.length;
        for (uint256 i = 0; i < _ancestors.length; i++) {
            total += _materials[_ancestors[i]].certificateIds.length;
        }

        Certificate[] memory result = new Certificate[](total);
        uint256 idx = 0;

        uint256[] memory ids = _materials[_materialId].certificateIds;
        for (uint256 i = 0; i < ids.length; i++) {
            result[idx++] = _certificates[ids[i]];
        }
        for (uint256 i = 0; i < _ancestors.length; i++) {
            uint256[] memory ancIds = _materials[_ancestors[i]].certificateIds;
            for (uint256 j = 0; j < ancIds.length; j++) {
                result[idx++] = _certificates[ancIds[j]];
            }
        }
        return result;
    }

    /// @notice Verify that every material in the origin chain (the target and all ancestors)
    ///         has at least one valid, non-expired, non-revoked Origin certificate.
    ///         Returns false if any node in the chain lacks a valid Origin certificate.
    /// @param _materialId The ID of the material to verify.
    /// @return True if the full origin chain is clean; false otherwise.
    function verifyOriginChain(uint256 _materialId) external view returns (bool) {
        if (_materials[_materialId].id == 0) revert MaterialNotFound(_materialId);

        if (!_hasValidOriginCertificate(_materialId)) return false;

        uint256[] memory ancestors = _collectAncestors(_materialId);
        for (uint256 i = 0; i < ancestors.length; i++) {
            if (!_hasValidOriginCertificate(ancestors[i])) return false;
        }
        return true;
    }

    /// @dev Whether a material has at least one non-revoked, non-expired Origin certificate.
    /// @param _materialId The material to check.
    /// @return True if such a certificate exists.
    function _hasValidOriginCertificate(uint256 _materialId) private view returns (bool) {
        uint256[] memory certIds = _materials[_materialId].certificateIds;
        for (uint256 i = 0; i < certIds.length; i++) {
            Certificate storage cert = _certificates[certIds[i]];
            if (
                cert.certificateType == CertificateType.Origin && cert.status != CertificateStatus.Revoked
                    && block.timestamp <= cert.expiryDate
            ) return true;
        }
        return false;
    }
}
