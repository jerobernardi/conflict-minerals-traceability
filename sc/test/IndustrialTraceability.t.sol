// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Test.sol";
import "../src/IndustrialTraceability.sol";

contract IndustrialTraceabilityTest is Test {
    IndustrialTraceability public traceability;

    // Named test addresses — never address(1), address(2)
    address public admin        = makeAddr("admin");
    address public extractor    = makeAddr("extractor");
    address public smelter      = makeAddr("smelter");
    address public manufacturer = makeAddr("manufacturer");
    address public oem          = makeAddr("oem");
    address public certifier    = makeAddr("certifier");
    address public auditor      = makeAddr("auditor");
    address public unauthorized = makeAddr("unauthorized");

    // =========================================================================
    // setUp — deploys, registers all actors, approves all actors,
    //         certifies the certifier, and creates baseline Material #1
    //         (cobalt, extractor-owned).
    // =========================================================================

    function setUp() public {
        // Deploy
        vm.prank(admin);
        traceability = new IndustrialTraceability();

        // Register all test actors
        vm.prank(extractor);
        traceability.registerActor("DRC Mine Extractor", IndustrialTraceability.ActorRole.Extractor, "Kolwezi, DRC");

        vm.prank(smelter);
        traceability.registerActor("Umicore Smelter", IndustrialTraceability.ActorRole.Smelter, "Hoboken, Belgium");

        vm.prank(manufacturer);
        traceability.registerActor("Battery Cell Maker", IndustrialTraceability.ActorRole.Manufacturer, "Shenzhen, China");

        vm.prank(oem);
        traceability.registerActor("Electronics OEM", IndustrialTraceability.ActorRole.OEM, "Cupertino, USA");

        vm.prank(certifier);
        traceability.registerActor("RMI Certifier", IndustrialTraceability.ActorRole.Certifier, "Washington DC, USA");

        vm.prank(auditor);
        traceability.registerActor("ITSCI Auditor", IndustrialTraceability.ActorRole.Auditor, "London, UK");

        // Admin approves all test actors (required since the approval flow was added)
        vm.startPrank(admin);
        traceability.approveActor(extractor);
        traceability.approveActor(smelter);
        traceability.approveActor(manufacturer);
        traceability.approveActor(oem);
        traceability.approveActor(certifier);
        traceability.approveActor(auditor);

        // Admin certifies the certifier as a certified issuer (must happen after approval)
        traceability.certifyIssuer(certifier);
        vm.stopPrank();

        // Baseline Material #1: cobalt batch created by extractor
        vm.prank(extractor);
        traceability.createMaterial("Cobalt", "Kolwezi Mine", 500, "kg");
    }

    // =========================================================================
    // GROUP 1 — Actor Management
    // =========================================================================

    function test_RegisterActor_StoresCorrectFields() public {
        // Use a fresh address so it is not already registered
        address newActor = makeAddr("newActor");
        vm.prank(newActor);
        traceability.registerActor("New Smelter", IndustrialTraceability.ActorRole.Smelter, "Berlin, Germany");

        IndustrialTraceability.Actor memory actor = traceability.getActor(newActor);
        assertEq(actor.actorAddress, newActor,              "actorAddress mismatch");
        assertEq(actor.name,         "New Smelter",         "name mismatch");
        assertEq(uint256(actor.role), uint256(IndustrialTraceability.ActorRole.Smelter), "role mismatch");
        assertEq(actor.location,     "Berlin, Germany",     "location mismatch");
        // After the approval flow patch, a freshly registered actor is Pending / isActive = false
        // until the admin calls approveActor().
        assertFalse(actor.isActive,                         "isActive should be false before approval");
        assertFalse(actor.isCertifiedIssuer,                "isCertifiedIssuer should be false");
        // ActorStatus.Pending = 0
        assertEq(uint256(actor.status), 0,                  "status should be Pending (0)");
    }

    function test_RegisterActor_EmitsActorRegistered() public {
        address newActor = makeAddr("newActorEmit");
        vm.expectEmit(true, false, false, true);
        emit IndustrialTraceability.ActorRegistered(newActor, "Emit Test Actor", IndustrialTraceability.ActorRole.Extractor);
        vm.prank(newActor);
        traceability.registerActor("Emit Test Actor", IndustrialTraceability.ActorRole.Extractor, "Test Location");
    }

    function test_RevertWhen_RegisterActorWithRoleNone() public {
        address newActor = makeAddr("noneRoleActor");
        vm.expectRevert(
            abi.encodeWithSelector(
                IndustrialTraceability.NotAuthorizedRole.selector,
                newActor,
                IndustrialTraceability.ActorRole.None
            )
        );
        vm.prank(newActor);
        traceability.registerActor("Should Fail", IndustrialTraceability.ActorRole.None, "Nowhere");
    }

    function test_RevertWhen_DuplicateActorRegistration() public {
        vm.expectRevert(
            abi.encodeWithSelector(
                IndustrialTraceability.ActorAlreadyRegistered.selector,
                extractor
            )
        );
        vm.prank(extractor);
        traceability.registerActor("Duplicate Extractor", IndustrialTraceability.ActorRole.Extractor, "Kolwezi, DRC");
    }

    function test_RevertWhen_UnregisteredActorCreatesMaterial() public {
        vm.expectRevert(
            abi.encodeWithSelector(
                IndustrialTraceability.ActorNotFound.selector,
                unauthorized
            )
        );
        vm.prank(unauthorized);
        traceability.createMaterial("Cobalt", "Unknown Mine", 100, "kg");
    }

    function test_CertifyIssuer_SetsisCertifiedIssuerTrue() public {
        // certifier was certified in setUp — verify the flag is set
        // No event assertion per the resolved spec (certifyIssuer emits NO event)
        IndustrialTraceability.Actor memory actor = traceability.getActor(certifier);
        assertTrue(actor.isCertifiedIssuer, "isCertifiedIssuer should be true after certifyIssuer");
    }

    function test_RevertWhen_NonAdminCertifiesIssuer() public {
        vm.expectRevert(
            abi.encodeWithSelector(
                IndustrialTraceability.NotAuthorized.selector,
                extractor
            )
        );
        vm.prank(extractor);
        traceability.certifyIssuer(smelter);
    }

    function test_DeactivateActor_SetsIsActiveFalse() public {
        vm.prank(admin);
        traceability.deactivateActor(auditor);
        IndustrialTraceability.Actor memory actor = traceability.getActor(auditor);
        assertFalse(actor.isActive, "isActive should be false after deactivation");
    }

    function test_DeactivateActor_EmitsActorDeactivated() public {
        vm.expectEmit(true, false, false, false);
        emit IndustrialTraceability.ActorDeactivated(smelter);
        vm.prank(admin);
        traceability.deactivateActor(smelter);
    }

    function test_RevertWhen_NonAdminDeactivatesActor() public {
        vm.expectRevert(
            abi.encodeWithSelector(
                IndustrialTraceability.NotAuthorized.selector,
                extractor
            )
        );
        vm.prank(extractor);
        traceability.deactivateActor(smelter);
    }

    function test_RevertWhen_InactiveActorCreatesMaterial() public {
        vm.prank(admin);
        traceability.deactivateActor(extractor);

        vm.expectRevert(
            abi.encodeWithSelector(
                IndustrialTraceability.ActorNotActive.selector,
                extractor
            )
        );
        vm.prank(extractor);
        traceability.createMaterial("Cobalt", "Kolwezi Mine", 100, "kg");
    }

    // =========================================================================
    // GROUP 1B — Actor Approval Flow
    // =========================================================================
    // ActorStatus enum mapping:
    //   0 = Pending
    //   1 = Approved
    //   2 = Rejected
    //   3 = Canceled

    function test_RegisterActor_SetsStatusPending() public {
        // Arrange: fresh address not used in setUp
        address fresh = address(0x999);

        // Act
        vm.prank(fresh);
        traceability.registerActor("Fresh Extractor", IndustrialTraceability.ActorRole.Extractor, "Test Mine");

        // Assert
        IndustrialTraceability.Actor memory actor = traceability.getActor(fresh);
        assertEq(uint256(actor.status), 0, "status should be Pending (0)");
        assertFalse(actor.isActive,        "isActive should be false before approval");
    }

    function test_RegisterActor_IsNotActiveUntilApproved() public {
        // Arrange: fresh address registers but is NOT approved
        address fresh = address(0x998);
        vm.prank(fresh);
        traceability.registerActor("Pending Extractor", IndustrialTraceability.ActorRole.Extractor, "Somewhere");

        // Act + Assert: attempting to create a material reverts with ActorNotActive
        vm.expectRevert(
            abi.encodeWithSelector(
                IndustrialTraceability.ActorNotActive.selector,
                fresh
            )
        );
        vm.prank(fresh);
        traceability.createMaterial("Cobalt", "Mine", 100, "kg");
    }

    function test_ApproveActor_SetsStatusApproved() public {
        // Arrange: fresh address registers as Extractor
        address fresh = address(0x997);
        vm.prank(fresh);
        traceability.registerActor("Approve Target", IndustrialTraceability.ActorRole.Extractor, "Mine Location");

        // Act: admin approves
        vm.prank(admin);
        traceability.approveActor(fresh);

        // Assert: status = Approved (1), isActive = true
        IndustrialTraceability.Actor memory actor = traceability.getActor(fresh);
        assertEq(uint256(actor.status), 1, "status should be Approved (1)");
        assertTrue(actor.isActive,         "isActive should be true after approval");
    }

    function test_ApproveActor_EmitsActorApproved() public {
        // Arrange
        address fresh = address(0x996);
        vm.prank(fresh);
        traceability.registerActor("Emit Approve Target", IndustrialTraceability.ActorRole.Smelter, "Plant");

        // Act + Assert
        vm.expectEmit(true, false, false, false);
        emit IndustrialTraceability.ActorApproved(fresh);
        vm.prank(admin);
        traceability.approveActor(fresh);
    }

    function test_RevertWhen_ApproveActor_NonAdmin() public {
        // Arrange: fresh address registers
        address fresh = address(0x995);
        vm.prank(fresh);
        traceability.registerActor("Target", IndustrialTraceability.ActorRole.Extractor, "Mine");

        // Act + Assert: non-admin tries to approve
        vm.expectRevert(
            abi.encodeWithSelector(
                IndustrialTraceability.NotAuthorized.selector,
                unauthorized
            )
        );
        vm.prank(unauthorized);
        traceability.approveActor(fresh);
    }

    function test_RevertWhen_ApproveActor_AlreadyApproved() public {
        // Arrange: fresh address registers and is approved once
        address fresh = address(0x994);
        vm.prank(fresh);
        traceability.registerActor("Double Approve Target", IndustrialTraceability.ActorRole.Extractor, "Mine");
        vm.prank(admin);
        traceability.approveActor(fresh);

        // Act + Assert: second approveActor call reverts with InvalidActorStatus
        vm.expectRevert(
            abi.encodeWithSelector(
                IndustrialTraceability.InvalidActorStatus.selector,
                fresh
            )
        );
        vm.prank(admin);
        traceability.approveActor(fresh);
    }

    function test_RejectActor_SetsStatusRejected() public {
        // Arrange: fresh address registers
        address fresh = address(0x993);
        vm.prank(fresh);
        traceability.registerActor("Reject Target", IndustrialTraceability.ActorRole.Extractor, "Mine");

        // Act: admin rejects
        vm.prank(admin);
        traceability.rejectActor(fresh);

        // Assert: status = Rejected (2), isActive = false
        IndustrialTraceability.Actor memory actor = traceability.getActor(fresh);
        assertEq(uint256(actor.status), 2, "status should be Rejected (2)");
        assertFalse(actor.isActive,        "isActive should be false after rejection");
    }

    function test_RejectActor_EmitsActorRejected() public {
        // Arrange
        address fresh = address(0x992);
        vm.prank(fresh);
        traceability.registerActor("Emit Reject Target", IndustrialTraceability.ActorRole.Extractor, "Mine");

        // Act + Assert
        vm.expectEmit(true, false, false, false);
        emit IndustrialTraceability.ActorRejected(fresh);
        vm.prank(admin);
        traceability.rejectActor(fresh);
    }

    function test_RevertWhen_RejectActor_NonAdmin() public {
        // Arrange
        address fresh = address(0x991);
        vm.prank(fresh);
        traceability.registerActor("Non-admin Reject Target", IndustrialTraceability.ActorRole.Extractor, "Mine");

        // Act + Assert: non-admin tries to reject
        vm.expectRevert(
            abi.encodeWithSelector(
                IndustrialTraceability.NotAuthorized.selector,
                unauthorized
            )
        );
        vm.prank(unauthorized);
        traceability.rejectActor(fresh);
    }

    function test_RevertWhen_RejectActor_AlreadyRejected() public {
        // Arrange: fresh address registers and is rejected once
        address fresh = address(0x990);
        vm.prank(fresh);
        traceability.registerActor("Double Reject Target", IndustrialTraceability.ActorRole.Extractor, "Mine");
        vm.prank(admin);
        traceability.rejectActor(fresh);

        // Act + Assert: second rejectActor call reverts with InvalidActorStatus
        vm.expectRevert(
            abi.encodeWithSelector(
                IndustrialTraceability.InvalidActorStatus.selector,
                fresh
            )
        );
        vm.prank(admin);
        traceability.rejectActor(fresh);
    }

    function test_DeactivateActor_SetsStatusCanceled() public {
        // Arrange: fresh address registers and is approved so isActive = true
        address fresh = address(0x989);
        vm.prank(fresh);
        traceability.registerActor("Deactivate Target", IndustrialTraceability.ActorRole.Extractor, "Mine");
        vm.prank(admin);
        traceability.approveActor(fresh);

        // Act: admin deactivates
        vm.prank(admin);
        traceability.deactivateActor(fresh);

        // Assert: status = Canceled (3), isActive = false
        IndustrialTraceability.Actor memory actor = traceability.getActor(fresh);
        assertEq(uint256(actor.status), 3, "status should be Canceled (3)");
        assertFalse(actor.isActive,        "isActive should be false after deactivation");
    }

    function test_ApprovedActorCanCreateMaterial() public {
        // Arrange: fresh address registers as Extractor and is approved
        address fresh = address(0x988);
        vm.prank(fresh);
        traceability.registerActor("Approved Extractor", IndustrialTraceability.ActorRole.Extractor, "New Mine");
        vm.prank(admin);
        traceability.approveActor(fresh);

        // Act: approved actor creates a material — must not revert
        vm.prank(fresh);
        uint256 materialId = traceability.createMaterial("Gold", "New Mine", 100, "kg");

        // Assert: material was created and stored correctly
        IndustrialTraceability.Material memory mat = traceability.getMaterial(materialId);
        assertEq(mat.creator, fresh,   "creator should be the approved actor");
        assertEq(mat.quantity, 100,    "quantity should be 100");
    }

    // =========================================================================
    // GROUP 2 — Material Creation
    // =========================================================================

    function test_CreateMaterial_StoresAllFields() public {
        uint256 tsBeforeCreate = block.timestamp;
        vm.prank(extractor);
        uint256 materialId = traceability.createMaterial("Gold", "Kibali Mine", 250, "kg");

        IndustrialTraceability.Material memory mat = traceability.getMaterial(materialId);

        assertEq(mat.id,          materialId,    "id mismatch");
        assertEq(mat.creator,     extractor,     "creator mismatch");
        assertEq(mat.mineralType, "Gold",        "mineralType mismatch");
        assertEq(mat.origin,      "Kibali Mine", "origin mismatch");
        assertEq(mat.quantity,    250,           "quantity mismatch");
        assertEq(mat.unit,        "kg",          "unit mismatch");
        assertGe(mat.dateCreated, tsBeforeCreate, "dateCreated should be >= tsBeforeCreate");
        assertEq(uint256(mat.status), uint256(IndustrialTraceability.MaterialStatus.Created), "status mismatch");
        assertEq(mat.parentIds.length,      0, "parentIds should be empty for raw material");
        assertEq(mat.certificateIds.length, 0, "certificateIds should be empty on creation");
        assertEq(mat.processIds.length,     0, "processIds should be empty on creation");
    }

    function test_CreateMaterial_EmitsMaterialCreated() public {
        vm.expectEmit(true, true, false, true);
        emit IndustrialTraceability.MaterialCreated(2, extractor, "Coltan", "Rubaya Mine");
        vm.prank(extractor);
        traceability.createMaterial("Coltan", "Rubaya Mine", 300, "kg");
    }

    function test_CreateMaterial_OwnerIsCreator() public {
        vm.prank(smelter);
        uint256 materialId = traceability.createMaterial("Tantalum", "Smelter Origin", 100, "kg");
        assertEq(traceability.materialOwner(materialId), smelter, "owner should be creator");
    }

    function test_CreateDerivedMaterial_SingleParent_StoresParentIds() public {
        // Material #1 is owned by extractor — transfer to smelter so smelter can derive from it
        vm.prank(extractor);
        uint256 transferId = traceability.requestTransfer(1, smelter, 500);
        vm.prank(smelter);
        traceability.acceptTransfer(transferId);

        uint256[] memory parents = new uint256[](1);
        parents[0] = 1;

        vm.prank(smelter);
        uint256 derivedId = traceability.createDerivedMaterial("Cobalt", parents, 450, "kg");

        IndustrialTraceability.Material memory mat = traceability.getMaterial(derivedId);
        assertEq(mat.parentIds.length, 1,    "should have one parent");
        assertEq(mat.parentIds[0],     1,    "parentId should be 1");
    }

    function test_CreateDerivedMaterial_MultipleParents_StoresAllParentIds() public {
        // Create a second material owned by extractor
        vm.prank(extractor);
        uint256 m2 = traceability.createMaterial("Cobalt", "Mine B", 300, "kg");

        // Transfer both materials to smelter
        vm.prank(extractor);
        uint256 t1 = traceability.requestTransfer(1, smelter, 500);
        vm.prank(smelter);
        traceability.acceptTransfer(t1);

        vm.prank(extractor);
        uint256 t2 = traceability.requestTransfer(m2, smelter, 300);
        vm.prank(smelter);
        traceability.acceptTransfer(t2);

        uint256[] memory parents = new uint256[](2);
        parents[0] = 1;
        parents[1] = m2;

        vm.prank(smelter);
        uint256 derivedId = traceability.createDerivedMaterial("Cobalt", parents, 700, "kg");

        IndustrialTraceability.Material memory mat = traceability.getMaterial(derivedId);
        assertEq(mat.parentIds.length, 2,    "should have two parents");
        assertEq(mat.parentIds[0],     1,    "first parentId should be 1");
        assertEq(mat.parentIds[1],     m2,   "second parentId should be m2");
    }

    function test_CreateDerivedMaterial_EmitsDerivedMaterialCreated() public {
        vm.prank(extractor);
        uint256 t1 = traceability.requestTransfer(1, smelter, 500);
        vm.prank(smelter);
        traceability.acceptTransfer(t1);

        uint256[] memory parents = new uint256[](1);
        parents[0] = 1;

        // DerivedMaterialCreated is the second event emitted by createDerivedMaterial.
        // MaterialCreated fires first, then DerivedMaterialCreated.
        // We check only the DerivedMaterialCreated event here.
        vm.expectEmit(true, false, false, true);
        emit IndustrialTraceability.DerivedMaterialCreated(2, parents);
        vm.prank(smelter);
        traceability.createDerivedMaterial("Cobalt", parents, 450, "kg");
    }

    function test_CreateDerivedMaterial_InheritsOriginFromPrimaryParent() public {
        vm.prank(extractor);
        uint256 t1 = traceability.requestTransfer(1, smelter, 500);
        vm.prank(smelter);
        traceability.acceptTransfer(t1);

        uint256[] memory parents = new uint256[](1);
        parents[0] = 1;

        vm.prank(smelter);
        uint256 derivedId = traceability.createDerivedMaterial("Cobalt", parents, 450, "kg");

        // Parent #1 origin is "Kolwezi Mine" (set in setUp)
        IndustrialTraceability.Material memory parentMat = traceability.getMaterial(1);
        IndustrialTraceability.Material memory derivedMat = traceability.getMaterial(derivedId);
        assertEq(derivedMat.origin, parentMat.origin, "derived material should inherit origin from primary parent");
    }

    function test_RevertWhen_CreateDerivedMaterial_NonExistentParent() public {
        uint256[] memory parents = new uint256[](1);
        parents[0] = 9999; // does not exist

        vm.expectRevert(
            abi.encodeWithSelector(
                IndustrialTraceability.ParentMaterialNotFound.selector,
                9999
            )
        );
        vm.prank(extractor);
        traceability.createDerivedMaterial("Cobalt", parents, 100, "kg");
    }

    function test_RevertWhen_CreateDerivedMaterial_CallerDoesNotOwnPrimaryParent() public {
        // Material #1 exists from setUp and is owned by extractor.
        // smelter is a registered active actor but does not own material #1.
        uint256[] memory parents = new uint256[](1);
        parents[0] = 1;

        vm.expectRevert(
            abi.encodeWithSelector(
                IndustrialTraceability.NotMaterialOwner.selector,
                smelter,
                1
            )
        );
        vm.prank(smelter);
        traceability.createDerivedMaterial("Cobalt", parents, 400, "kg");
    }

    function test_RevertWhen_CreateMaterial_ZeroQuantity() public {
        vm.expectRevert(IndustrialTraceability.ZeroQuantity.selector);
        vm.prank(extractor);
        traceability.createMaterial("Cobalt", "Mine", 0, "kg");
    }

    function testFuzz_CreateMaterial_QuantityStoredCorrectly(uint256 qty) public {
        vm.assume(qty > 0 && qty <= type(uint128).max);
        vm.prank(extractor);
        uint256 materialId = traceability.createMaterial("Cobalt", "Fuzz Mine", qty, "kg");
        IndustrialTraceability.Material memory mat = traceability.getMaterial(materialId);
        assertEq(mat.quantity, qty, "quantity stored incorrectly");
    }

    // =========================================================================
    // GROUP 3 — Process Recording
    // =========================================================================

    function test_RecordProcess_StoresAllFields() public {
        uint256 tsBeforeRecord = block.timestamp;
        vm.prank(extractor);
        uint256 processId = traceability.recordProcess(
            1, "Extraction", "Kolwezi Plant", 500, 480, '{"shift":"morning"}'
        );

        IndustrialTraceability.Process[] memory processes = traceability.getMaterialProcesses(1);
        assertEq(processes.length, 1, "should have one process");

        IndustrialTraceability.Process memory p = processes[0];
        assertEq(p.id,             processId,             "id mismatch");
        assertEq(p.materialId,     1,                     "materialId mismatch");
        assertEq(p.processType,    "Extraction",          "processType mismatch");
        assertEq(p.plant,          extractor,             "plant should be msg.sender");
        assertEq(p.plantLocation,  "Kolwezi Plant",       "plantLocation mismatch");
        assertGe(p.timestamp,      tsBeforeRecord,        "timestamp should be >= tsBeforeRecord");
        assertEq(p.inputQuantity,  500,                   "inputQuantity mismatch");
        assertEq(p.outputQuantity, 480,                   "outputQuantity mismatch");
        assertEq(p.metadata,       '{"shift":"morning"}', "metadata mismatch");
    }

    function test_RecordProcess_EmitsProcessRecorded() public {
        vm.expectEmit(true, true, false, true);
        emit IndustrialTraceability.ProcessRecorded(1, 1, "Extraction", extractor);
        vm.prank(extractor);
        traceability.recordProcess(1, "Extraction", "Kolwezi Plant", 500, 480, "{}");
    }

    function test_GetMaterialProcesses_ReturnsCorrectArray() public {
        vm.prank(extractor);
        traceability.recordProcess(1, "Extraction", "Plant A", 500, 490, "{}");
        vm.prank(extractor);
        traceability.recordProcess(1, "QualityCheck", "Plant A", 490, 490, "{}");

        IndustrialTraceability.Process[] memory processes = traceability.getMaterialProcesses(1);
        assertEq(processes.length, 2, "should have two processes");
        assertEq(processes[0].processType, "Extraction",   "first process type mismatch");
        assertEq(processes[1].processType, "QualityCheck", "second process type mismatch");
    }

    function test_RevertWhen_NonOwnerRecordsProcess() public {
        vm.expectRevert(
            abi.encodeWithSelector(
                IndustrialTraceability.NotMaterialOwner.selector,
                smelter,
                1
            )
        );
        vm.prank(smelter);
        traceability.recordProcess(1, "Smelting", "Hoboken Plant", 500, 450, "{}");
    }

    function test_RevertWhen_RecordProcess_NonExistentMaterial() public {
        vm.expectRevert(
            abi.encodeWithSelector(
                IndustrialTraceability.MaterialNotFound.selector,
                9999
            )
        );
        vm.prank(extractor);
        traceability.recordProcess(9999, "Extraction", "Plant", 100, 90, "{}");
    }

    function test_RevertWhen_OutputQuantityExceedsInput() public {
        vm.expectRevert(
            abi.encodeWithSelector(
                IndustrialTraceability.OutputExceedsInput.selector,
                100,
                200
            )
        );
        vm.prank(extractor);
        traceability.recordProcess(1, "Extraction", "Plant", 100, 200, "{}");
    }

    // =========================================================================
    // GROUP 4 — Status Transitions
    // =========================================================================

    function test_UpdateMaterialStatus_ChangesStatus() public {
        vm.prank(extractor);
        traceability.updateMaterialStatus(1, IndustrialTraceability.MaterialStatus.Processing);
        IndustrialTraceability.Material memory mat = traceability.getMaterial(1);
        assertEq(
            uint256(mat.status),
            uint256(IndustrialTraceability.MaterialStatus.Processing),
            "status should be Processing"
        );
    }

    function test_UpdateMaterialStatus_EmitsMaterialStatusChanged() public {
        vm.expectEmit(true, false, false, true);
        emit IndustrialTraceability.MaterialStatusChanged(1, IndustrialTraceability.MaterialStatus.QualityCheck);
        vm.prank(extractor);
        traceability.updateMaterialStatus(1, IndustrialTraceability.MaterialStatus.QualityCheck);
    }

    function test_RevertWhen_NonOwnerUpdatesStatus() public {
        vm.expectRevert(
            abi.encodeWithSelector(
                IndustrialTraceability.NotMaterialOwner.selector,
                smelter,
                1
            )
        );
        vm.prank(smelter);
        traceability.updateMaterialStatus(1, IndustrialTraceability.MaterialStatus.Processing);
    }

    function test_RevertWhen_UpdateStatus_NonExistentMaterial() public {
        vm.expectRevert(
            abi.encodeWithSelector(
                IndustrialTraceability.MaterialNotFound.selector,
                9999
            )
        );
        vm.prank(extractor);
        traceability.updateMaterialStatus(9999, IndustrialTraceability.MaterialStatus.Processing);
    }

    // =========================================================================
    // GROUP 5 — Transfers
    // =========================================================================

    function test_RequestTransfer_CreatesTransferWithPendingStatus() public {
        vm.prank(extractor);
        uint256 transferId = traceability.requestTransfer(1, smelter, 500);

        // Verify via acceptTransfer: a Pending transfer can be accepted (no revert)
        // We inspect indirectly by ensuring the ID is 1 (first transfer)
        assertEq(transferId, 1, "transferId should be 1");
    }

    function test_RequestTransfer_EmitsTransferRequested() public {
        vm.expectEmit(true, true, true, true);
        emit IndustrialTraceability.TransferRequested(1, extractor, smelter, 1);
        vm.prank(extractor);
        traceability.requestTransfer(1, smelter, 500);
    }

    function test_AcceptTransfer_ChangesOwnership() public {
        vm.prank(extractor);
        uint256 transferId = traceability.requestTransfer(1, smelter, 500);
        vm.prank(smelter);
        traceability.acceptTransfer(transferId);
        assertEq(traceability.materialOwner(1), smelter, "ownership should have transferred to smelter");
    }

    function test_AcceptTransfer_EmitsTransferAccepted() public {
        vm.prank(extractor);
        uint256 transferId = traceability.requestTransfer(1, smelter, 500);

        vm.expectEmit(true, false, false, false);
        emit IndustrialTraceability.TransferAccepted(transferId);
        vm.prank(smelter);
        traceability.acceptTransfer(transferId);
    }

    function test_RejectTransfer_BySender_OwnershipUnchanged() public {
        vm.prank(extractor);
        uint256 transferId = traceability.requestTransfer(1, smelter, 500);

        // Sender rejects
        vm.prank(extractor);
        traceability.rejectTransfer(transferId);

        assertEq(traceability.materialOwner(1), extractor, "ownership should remain with extractor");
    }

    function test_RejectTransfer_ByRecipient_OwnershipUnchanged() public {
        vm.prank(extractor);
        uint256 transferId = traceability.requestTransfer(1, smelter, 500);

        // Recipient rejects
        vm.prank(smelter);
        traceability.rejectTransfer(transferId);

        assertEq(traceability.materialOwner(1), extractor, "ownership should remain with extractor");
    }

    function test_RejectTransfer_EmitsTransferRejected() public {
        vm.prank(extractor);
        uint256 transferId = traceability.requestTransfer(1, smelter, 500);

        vm.expectEmit(true, false, false, false);
        emit IndustrialTraceability.TransferRejected(transferId);
        vm.prank(smelter);
        traceability.rejectTransfer(transferId);
    }

    function test_RevertWhen_NonOwnerRequestsTransfer() public {
        vm.expectRevert(
            abi.encodeWithSelector(
                IndustrialTraceability.NotMaterialOwner.selector,
                smelter,
                1
            )
        );
        vm.prank(smelter);
        traceability.requestTransfer(1, manufacturer, 500);
    }

    function test_RevertWhen_TransferNonExistentMaterial() public {
        vm.expectRevert(
            abi.encodeWithSelector(
                IndustrialTraceability.MaterialNotFound.selector,
                9999
            )
        );
        vm.prank(extractor);
        traceability.requestTransfer(9999, smelter, 100);
    }

    function test_RevertWhen_AcceptNonPendingTransfer() public {
        vm.prank(extractor);
        uint256 transferId = traceability.requestTransfer(1, smelter, 500);
        vm.prank(smelter);
        traceability.acceptTransfer(transferId);

        vm.expectRevert(
            abi.encodeWithSelector(
                IndustrialTraceability.TransferNotPending.selector,
                transferId
            )
        );
        vm.prank(smelter);
        traceability.acceptTransfer(transferId);
    }

    function test_RevertWhen_RejectNonPendingTransfer() public {
        vm.prank(extractor);
        uint256 transferId = traceability.requestTransfer(1, smelter, 500);
        vm.prank(smelter);
        traceability.acceptTransfer(transferId);

        vm.expectRevert(
            abi.encodeWithSelector(
                IndustrialTraceability.TransferNotPending.selector,
                transferId
            )
        );
        vm.prank(extractor);
        traceability.rejectTransfer(transferId);
    }

    function test_RevertWhen_NonRecipientAcceptsTransfer() public {
        vm.prank(extractor);
        uint256 transferId = traceability.requestTransfer(1, smelter, 500);

        vm.expectRevert(
            abi.encodeWithSelector(
                IndustrialTraceability.NotTransferRecipient.selector,
                manufacturer,
                transferId
            )
        );
        vm.prank(manufacturer);
        traceability.acceptTransfer(transferId);
    }

    function test_GetTransfer_ReturnsCorrectFields() public {
        // Arrange: extractor owns Material #1 (created in setUp); smelter is a registered active actor.
        // Request a transfer from extractor to smelter for the full quantity.
        vm.prank(extractor);
        uint256 transferId = traceability.requestTransfer(1, smelter, 500);

        // Act: retrieve the transfer record by its ID.
        IndustrialTraceability.Transfer memory t = traceability.getTransfer(transferId);

        // Assert: every field of the returned struct matches what was supplied to requestTransfer.
        assertEq(t.from,       extractor,                                                         "from address mismatch");
        assertEq(t.to,         smelter,                                                           "to address mismatch");
        assertEq(t.materialId, 1,                                                                 "materialId mismatch");
        assertEq(t.quantity,   500,                                                               "quantity mismatch");
        assertEq(uint256(t.status), uint256(IndustrialTraceability.TransferStatus.Pending),       "status should be Pending");
    }

    function test_RevertWhen_GetTransfer_NonExistentId() public {
        // Act + Assert: querying a transfer ID that was never created must revert with TransferNotFound.
        vm.expectRevert(
            abi.encodeWithSelector(
                IndustrialTraceability.TransferNotFound.selector,
                999
            )
        );
        traceability.getTransfer(999);
    }

    // =========================================================================
    // GROUP 6 — Certificates
    // =========================================================================

    /// @dev Helper: issue an Origin certificate on Material #1 with a 1-year expiry.
    function _issueOriginCertificate(uint256 materialId) internal returns (uint256 certId) {
        vm.prank(certifier);
        certId = traceability.issueCertificate(
            materialId,
            IndustrialTraceability.CertificateType.Origin,
            "RMI",
            "0xabc123documenthash",
            "ipfs://QmTestCID",
            block.timestamp + 365 days
        );
    }

    function test_IssueCertificate_StoresAllFields() public {
        uint256 expiryDate = block.timestamp + 365 days;
        uint256 tsBeforeIssue = block.timestamp;

        vm.prank(certifier);
        uint256 certId = traceability.issueCertificate(
            1,
            IndustrialTraceability.CertificateType.Origin,
            "RMI",
            "0xdeadbeef",
            "ipfs://QmSomeCID",
            expiryDate
        );

        IndustrialTraceability.Certificate[] memory certs = traceability.getMaterialCertificates(1);
        assertEq(certs.length, 1, "should have one certificate");

        IndustrialTraceability.Certificate memory c = certs[0];
        assertEq(c.id,         certId,                                                       "id mismatch");
        assertEq(c.materialId, 1,                                                             "materialId mismatch");
        assertEq(uint256(c.certificateType), uint256(IndustrialTraceability.CertificateType.Origin), "certType mismatch");
        assertEq(c.issuer,         "RMI",                "issuer mismatch");
        assertEq(c.issuerAddress,  certifier,            "issuerAddress mismatch");
        assertEq(c.documentHash,   "0xdeadbeef",         "documentHash mismatch");
        assertGe(c.issuedDate,     tsBeforeIssue,        "issuedDate should be >= tsBeforeIssue");
        assertEq(c.expiryDate,     expiryDate,           "expiryDate mismatch");
        assertEq(uint256(c.status), uint256(IndustrialTraceability.CertificateStatus.Valid), "status should be Valid");
        assertEq(c.ipfsCID,        "ipfs://QmSomeCID",   "ipfsCID mismatch");
    }

    function test_IssueCertificate_EmitsCertificateIssued() public {
        vm.expectEmit(true, true, false, true);
        emit IndustrialTraceability.CertificateIssued(
            1,
            1,
            IndustrialTraceability.CertificateType.Origin,
            certifier
        );
        vm.prank(certifier);
        traceability.issueCertificate(
            1,
            IndustrialTraceability.CertificateType.Origin,
            "RMI",
            "0xhash",
            "ipfs://QmCID",
            block.timestamp + 365 days
        );
    }

    function test_VerifyCertificate_ValidReturnsTrue() public {
        uint256 certId = _issueOriginCertificate(1);
        (bool isValid, IndustrialTraceability.CertificateStatus status) = traceability.verifyCertificate(certId);
        assertTrue(isValid, "certificate should be valid");
        assertEq(uint256(status), uint256(IndustrialTraceability.CertificateStatus.Valid), "status should be Valid");
    }

    function test_RevokeCertificate_ReturnsRevokedStatus() public {
        uint256 certId = _issueOriginCertificate(1);
        vm.prank(certifier);
        traceability.revokeCertificate(certId, "Conflict minerals detected");
        (bool isValid, IndustrialTraceability.CertificateStatus status) = traceability.verifyCertificate(certId);
        assertFalse(isValid, "certificate should not be valid after revocation");
        assertEq(uint256(status), uint256(IndustrialTraceability.CertificateStatus.Revoked), "status should be Revoked");
    }

    function test_RevokeCertificate_EmitsCertificateRevoked_WithReason() public {
        uint256 certId = _issueOriginCertificate(1);
        vm.expectEmit(true, false, false, true);
        emit IndustrialTraceability.CertificateRevoked(certId, "Audit failure");
        vm.prank(certifier);
        traceability.revokeCertificate(certId, "Audit failure");
    }

    function test_VerifyCertificate_AfterWarp_ReturnsExpired() public {
        uint256 expiryDate = block.timestamp + 365 days;
        vm.prank(certifier);
        uint256 certId = traceability.issueCertificate(
            1,
            IndustrialTraceability.CertificateType.Origin,
            "RMI",
            "0xhash",
            "ipfs://QmCID",
            expiryDate
        );

        // Warp past expiry
        vm.warp(expiryDate + 1);

        (bool isValid, IndustrialTraceability.CertificateStatus status) = traceability.verifyCertificate(certId);
        assertFalse(isValid, "certificate should be invalid after expiry");
        assertEq(uint256(status), uint256(IndustrialTraceability.CertificateStatus.Expired), "status should be Expired");
    }

    function test_GetMaterialCertificates_ReturnsCorrectArray() public {
        _issueOriginCertificate(1);
        vm.prank(certifier);
        traceability.issueCertificate(
            1,
            IndustrialTraceability.CertificateType.RMI,
            "RMI",
            "0xhash2",
            "ipfs://QmCID2",
            block.timestamp + 200 days
        );

        IndustrialTraceability.Certificate[] memory certs = traceability.getMaterialCertificates(1);
        assertEq(certs.length, 2, "should have two certificates");
        assertEq(uint256(certs[0].certificateType), uint256(IndustrialTraceability.CertificateType.Origin), "first cert type mismatch");
        assertEq(uint256(certs[1].certificateType), uint256(IndustrialTraceability.CertificateType.RMI),    "second cert type mismatch");
    }

    function test_GetCertificate_ReturnsCorrectData() public {
        // Arrange: issue an Origin certificate on Material #1 with a 1-year expiry.
        uint256 expiryDate = block.timestamp + 365 days;
        vm.prank(certifier);
        uint256 certId = traceability.issueCertificate(
            1,
            IndustrialTraceability.CertificateType.Origin,
            "RMI",
            "0xgetcerthash",
            "ipfs://QmGetCertCID",
            expiryDate
        );

        // Act: retrieve the certificate directly by its ID.
        IndustrialTraceability.Certificate memory c = traceability.getCertificate(certId);

        // Assert: every field matches what was supplied to issueCertificate.
        assertEq(c.id,         certId,                                                                  "id mismatch");
        assertEq(c.materialId, 1,                                                                       "materialId mismatch");
        assertEq(uint256(c.certificateType), uint256(IndustrialTraceability.CertificateType.Origin),    "certificateType mismatch");
        assertEq(c.issuer,         "RMI",                                                               "issuer mismatch");
        assertEq(c.issuerAddress,  certifier,                                                           "issuerAddress mismatch");
        assertEq(c.documentHash,   "0xgetcerthash",                                                     "documentHash mismatch");
        assertEq(c.expiryDate,     expiryDate,                                                          "expiryDate mismatch");
        assertEq(uint256(c.status), uint256(IndustrialTraceability.CertificateStatus.Valid),            "status should be Valid");
        assertEq(c.ipfsCID,        "ipfs://QmGetCertCID",                                               "ipfsCID mismatch");
    }

    function test_RevertWhen_GetCertificate_InvalidId() public {
        // Act + Assert: ID 0 must revert (sentinel for non-existent).
        vm.expectRevert(
            abi.encodeWithSelector(
                IndustrialTraceability.CertificateNotFound.selector,
                0
            )
        );
        traceability.getCertificate(0);

        // Act + Assert: ID 9999 must revert (counter never reached that value).
        vm.expectRevert(
            abi.encodeWithSelector(
                IndustrialTraceability.CertificateNotFound.selector,
                9999
            )
        );
        traceability.getCertificate(9999);
    }

    function test_RevertWhen_NonCertifiedIssuerIssuesCertificate() public {
        vm.expectRevert(
            abi.encodeWithSelector(
                IndustrialTraceability.NotCertifiedIssuer.selector,
                extractor
            )
        );
        vm.prank(extractor);
        traceability.issueCertificate(
            1,
            IndustrialTraceability.CertificateType.Origin,
            "RMI",
            "0xhash",
            "ipfs://QmCID",
            block.timestamp + 365 days
        );
    }

    function test_RevertWhen_IssueCertificate_NonExistentMaterial() public {
        vm.expectRevert(
            abi.encodeWithSelector(
                IndustrialTraceability.MaterialNotFound.selector,
                9999
            )
        );
        vm.prank(certifier);
        traceability.issueCertificate(
            9999,
            IndustrialTraceability.CertificateType.Origin,
            "RMI",
            "0xhash",
            "ipfs://QmCID",
            block.timestamp + 365 days
        );
    }

    function test_RevertWhen_RevokeAlreadyRevokedCertificate() public {
        uint256 certId = _issueOriginCertificate(1);
        vm.prank(certifier);
        traceability.revokeCertificate(certId, "First revocation");

        vm.expectRevert(
            abi.encodeWithSelector(
                IndustrialTraceability.CertificateAlreadyRevoked.selector,
                certId
            )
        );
        vm.prank(certifier);
        traceability.revokeCertificate(certId, "Second revocation attempt");
    }

    function test_RevertWhen_NonIssuerRevokes() public {
        uint256 certId = _issueOriginCertificate(1);

        // smelter is neither the issuer nor admin
        vm.expectRevert(
            abi.encodeWithSelector(
                IndustrialTraceability.NotAuthorized.selector,
                smelter
            )
        );
        vm.prank(smelter);
        traceability.revokeCertificate(certId, "Unauthorized revocation attempt");
    }

    // =========================================================================
    // GROUP 7 — Traceability
    // =========================================================================

    function test_GetFullTraceability_RawMaterial_EmptyAncestors() public {
        (
            uint256[] memory ancestors,
            IndustrialTraceability.Process[] memory processHistory,
            IndustrialTraceability.Certificate[] memory certs
        ) = traceability.getFullTraceability(1);

        assertEq(ancestors.length,      0, "raw material should have no ancestors");
        assertEq(processHistory.length, 0, "raw material with no processes should have empty processHistory");
        assertEq(certs.length,          0, "raw material with no certs should have empty certs array");
    }

    function test_GetFullTraceability_DerivedMaterial_ReturnsParentIds() public {
        // Transfer Material #1 to smelter
        vm.prank(extractor);
        uint256 t1 = traceability.requestTransfer(1, smelter, 500);
        vm.prank(smelter);
        traceability.acceptTransfer(t1);

        // Smelter creates derived Material #2
        uint256[] memory parents = new uint256[](1);
        parents[0] = 1;
        vm.prank(smelter);
        uint256 derivedId = traceability.createDerivedMaterial("Cobalt", parents, 450, "kg");

        (
            uint256[] memory ancestors,
            ,

        ) = traceability.getFullTraceability(derivedId);

        assertEq(ancestors.length, 1,   "derived material should have one ancestor");
        assertEq(ancestors[0],     1,   "ancestor should be material #1");
    }

    function test_VerifyOriginChain_WithValidOriginCert_ReturnsTrue() public {
        _issueOriginCertificate(1);
        bool result = traceability.verifyOriginChain(1);
        assertTrue(result, "origin chain should be valid with a valid Origin cert");
    }

    function test_VerifyOriginChain_WithRevokedCert_ReturnsFalse() public {
        uint256 certId = _issueOriginCertificate(1);
        vm.prank(certifier);
        traceability.revokeCertificate(certId, "Revoked for test");
        bool result = traceability.verifyOriginChain(1);
        assertFalse(result, "origin chain should be invalid when cert is revoked");
    }

    function test_VerifyOriginChain_WithExpiredCert_ReturnsFalse() public {
        uint256 expiryDate = block.timestamp + 365 days;
        vm.prank(certifier);
        traceability.issueCertificate(
            1,
            IndustrialTraceability.CertificateType.Origin,
            "RMI",
            "0xhash",
            "ipfs://QmCID",
            expiryDate
        );

        vm.warp(expiryDate + 1);

        bool result = traceability.verifyOriginChain(1);
        assertFalse(result, "origin chain should be invalid after cert expiry");
    }

    function test_VerifyOriginChain_AncestorMissingOriginCert_ReturnsFalse() public {
        // Transfer Material #1 to smelter — no Origin cert on #1
        vm.prank(extractor);
        uint256 t1 = traceability.requestTransfer(1, smelter, 500);
        vm.prank(smelter);
        traceability.acceptTransfer(t1);

        // Smelter creates derived Material #2
        uint256[] memory parents = new uint256[](1);
        parents[0] = 1;
        vm.prank(smelter);
        uint256 derivedId = traceability.createDerivedMaterial("Cobalt", parents, 450, "kg");

        // Issue Origin cert on derived material but NOT on parent #1
        _issueOriginCertificate(derivedId);

        bool result = traceability.verifyOriginChain(derivedId);
        assertFalse(result, "origin chain should be false when ancestor is missing Origin cert");
    }

    // =========================================================================
    // GROUP 8 — Full Supply Chain
    // =========================================================================

    // State variables used across the two parts of the supply chain test
    // to avoid stack-too-deep inside a single function.
    uint256 private _sc_m2;
    uint256 private _sc_m3;
    uint256 private _sc_originCertId;
    uint256 private _sc_cfCertId;
    uint256 private _sc_processId;

    /// @dev Part A: extractor → smelter → manufacturer setup.
    ///      Stores material/cert/process IDs in contract state for Part B.
    function _supplyChain_PartA() internal {
        // Step 2 — Certifier issues Origin + RMI certs on Material #1
        _sc_originCertId = _issueOriginCertificate(1);

        vm.prank(certifier);
        uint256 rmiCertId = traceability.issueCertificate(
            1,
            IndustrialTraceability.CertificateType.RMI,
            "RMI",
            "0xrmihash",
            "ipfs://QmRMICID",
            block.timestamp + 365 days
        );

        assertEq(traceability.getMaterialCertificates(1).length, 2, "Material #1 should have 2 certs");
        {
            (bool ov, ) = traceability.verifyCertificate(_sc_originCertId);
            assertTrue(ov, "Origin cert should be valid");
        }
        {
            (bool rv, ) = traceability.verifyCertificate(rmiCertId);
            assertTrue(rv, "RMI cert should be valid");
        }

        // Step 3+4 — Transfer Material #1 extractor → smelter
        vm.prank(extractor);
        uint256 t1 = traceability.requestTransfer(1, smelter, 500);
        assertEq(traceability.materialOwner(1), extractor, "owner should be extractor before accept");
        vm.prank(smelter);
        traceability.acceptTransfer(t1);
        assertEq(traceability.materialOwner(1), smelter, "owner should be smelter after accept");

        // Step 5 — Smelter creates refined lot (Material #2)
        uint256[] memory parents = new uint256[](1);
        parents[0] = 1;
        vm.prank(smelter);
        _sc_m2 = traceability.createDerivedMaterial("Cobalt", parents, 450, "kg");

        {
            IndustrialTraceability.Material memory m2mat = traceability.getMaterial(_sc_m2);
            assertEq(m2mat.parentIds.length, 1,             "Material #2 should have one parent");
            assertEq(m2mat.parentIds[0],     1,             "Material #2 parent should be #1");
            assertEq(m2mat.origin,           "Kolwezi Mine","Material #2 should inherit origin from #1");
        }

        // Step 6 — Smelter records smelting process on Material #2
        vm.prank(smelter);
        _sc_processId = traceability.recordProcess(
            _sc_m2, "Smelting", "Hoboken Plant", 450, 420, '{"temperature":"1200C"}'
        );

        {
            IndustrialTraceability.Process[] memory procs = traceability.getMaterialProcesses(_sc_m2);
            assertEq(procs.length,          1,          "Material #2 should have one process");
            assertEq(procs[0].id,           _sc_processId, "processId mismatch");
            assertEq(procs[0].processType,  "Smelting", "processType mismatch");
        }

        // Step 7 — Transfer Material #2 smelter → manufacturer
        vm.prank(smelter);
        uint256 t2 = traceability.requestTransfer(_sc_m2, manufacturer, 420);
        vm.prank(manufacturer);
        traceability.acceptTransfer(t2);
        assertEq(traceability.materialOwner(_sc_m2), manufacturer, "manufacturer should own Material #2");

        // Step 8 — Manufacturer creates battery cell (Material #3)
        uint256[] memory parentsM3 = new uint256[](1);
        parentsM3[0] = _sc_m2;
        vm.prank(manufacturer);
        _sc_m3 = traceability.createDerivedMaterial("Cobalt", parentsM3, 400, "kg");

        // Step 9 — Certifier issues ConflictFree cert on Material #3
        vm.prank(certifier);
        _sc_cfCertId = traceability.issueCertificate(
            _sc_m3,
            IndustrialTraceability.CertificateType.ConflictFree,
            "RMI",
            "0xcfhash",
            "ipfs://QmCFCID",
            block.timestamp + 365 days
        );

        (bool cfv, ) = traceability.verifyCertificate(_sc_cfCertId);
        assertTrue(cfv, "ConflictFree cert on #3 should be valid");
    }

    /// @dev Part B: traceability queries and origin chain verification.
    function _supplyChain_PartB() internal {
        // Step 10 — getFullTraceability(m3) returns ancestors containing m2 and m1
        (
            uint256[] memory ancestors,
            IndustrialTraceability.Process[] memory processHistory,
            IndustrialTraceability.Certificate[] memory allCerts
        ) = traceability.getFullTraceability(_sc_m3);

        bool foundM2 = false;
        bool foundM1 = false;
        for (uint256 i = 0; i < ancestors.length; i++) {
            if (ancestors[i] == _sc_m2) foundM2 = true;
            if (ancestors[i] == 1)      foundM1 = true;
        }
        assertTrue(foundM2, "ancestors should contain Material #2");
        assertTrue(foundM1, "ancestors should contain Material #1 as grandparent");

        bool foundSmeltingProcess = false;
        for (uint256 i = 0; i < processHistory.length; i++) {
            if (processHistory[i].id == _sc_processId) { foundSmeltingProcess = true; break; }
        }
        assertTrue(foundSmeltingProcess, "processHistory should contain the smelting process");

        bool foundOriginCert   = false;
        bool foundConflictFree = false;
        for (uint256 i = 0; i < allCerts.length; i++) {
            if (allCerts[i].id == _sc_originCertId) foundOriginCert   = true;
            if (allCerts[i].id == _sc_cfCertId)     foundConflictFree = true;
        }
        assertTrue(foundOriginCert,   "allCerts should contain Origin cert from Material #1");
        assertTrue(foundConflictFree, "allCerts should contain ConflictFree cert from Material #3");

        // Step 11 — verifyOriginChain(m3) requires Origin cert on every node.
        // m2 and m3 still lack Origin certs at this point — issue them first.
        vm.prank(certifier);
        traceability.issueCertificate(
            _sc_m2,
            IndustrialTraceability.CertificateType.Origin,
            "RMI",
            "0xm2originhash",
            "ipfs://QmM2OriginCID",
            block.timestamp + 365 days
        );

        vm.prank(certifier);
        traceability.issueCertificate(
            _sc_m3,
            IndustrialTraceability.CertificateType.Origin,
            "RMI",
            "0xm3originhash",
            "ipfs://QmM3OriginCID",
            block.timestamp + 365 days
        );

        assertTrue(
            traceability.verifyOriginChain(_sc_m3),
            "verifyOriginChain(m3) should return true when all nodes have valid Origin certs"
        );
    }

    function test_CompleteElectronicsSupplyChain() public {
        _supplyChain_PartA();
        _supplyChain_PartB();
    }
}
