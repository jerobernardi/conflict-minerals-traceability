// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Test} from "forge-std/Test.sol";
import {IndustrialTraceability} from "../src/IndustrialTraceability.sol";

/// @notice Regression tests for issues found while preparing the repository for publication,
///         plus fuzz tests for process quantities.
contract IndustrialTraceabilityRegressionTest is Test {
    IndustrialTraceability internal traceability;

    address internal extractor = makeAddr("extractor");
    address internal smelter = makeAddr("smelter");
    address internal manufacturer = makeAddr("manufacturer");

    function setUp() public {
        traceability = new IndustrialTraceability();
        _register(extractor, IndustrialTraceability.ActorRole.Extractor);
        _register(smelter, IndustrialTraceability.ActorRole.Smelter);
        _register(manufacturer, IndustrialTraceability.ActorRole.Manufacturer);
        vm.prank(extractor);
        traceability.createMaterial("Cobalt", "Kolwezi Mine", 500, "kg");
    }

    function _register(address actor, IndustrialTraceability.ActorRole role) internal {
        vm.prank(actor);
        traceability.registerActor("Actor", role, "Location");
        traceability.approveActor(actor);
    }

    // =========================================================================
    // Parent ownership
    // =========================================================================

    function test_RevertWhen_CreateDerivedMaterial_CallerDoesNotOwnSecondaryParent() public {
        // Arrange — the smelter owns material 2 but not material 1
        vm.startPrank(smelter);
        uint256 own = traceability.createMaterial("Cobalt", "Smelter Yard", 10, "kg");
        uint256[] memory parents = new uint256[](2);
        parents[0] = own;
        parents[1] = 1;

        // Act + Assert
        vm.expectRevert(abi.encodeWithSelector(IndustrialTraceability.NotMaterialOwner.selector, smelter, 1));
        traceability.createDerivedMaterial("Cobalt", parents, 400, "kg");
        vm.stopPrank();
    }

    // =========================================================================
    // Stale transfers
    // =========================================================================

    function test_RevertWhen_AcceptTransfer_SenderNoLongerOwnsMaterial() public {
        // Arrange — two pending requests for the same material; the first is accepted
        vm.startPrank(extractor);
        uint256 first = traceability.requestTransfer(1, smelter, 500);
        uint256 second = traceability.requestTransfer(1, manufacturer, 500);
        vm.stopPrank();
        vm.prank(smelter);
        traceability.acceptTransfer(first);

        // Act + Assert — the stale request must not take the material from the smelter
        vm.expectRevert(abi.encodeWithSelector(IndustrialTraceability.NotMaterialOwner.selector, extractor, 1));
        vm.prank(manufacturer);
        traceability.acceptTransfer(second);
        assertEq(traceability.materialOwner(1), smelter);
    }

    // =========================================================================
    // Ancestor traversal
    // =========================================================================

    function test_Traceability_DuplicateParentIds_DoesNotRevert() public {
        // Arrange — more parent entries than materials exist
        uint256[] memory parents = new uint256[](5);
        for (uint256 i = 0; i < parents.length; i++) {
            parents[i] = 1;
        }
        vm.prank(extractor);
        uint256 derived = traceability.createDerivedMaterial("Cobalt", parents, 400, "kg");

        // Act
        (uint256[] memory ancestors,,) = traceability.getFullTraceability(derived);

        // Assert
        assertEq(ancestors.length, 1);
        assertEq(ancestors[0], 1);
        assertFalse(traceability.verifyOriginChain(derived));
    }

    function test_Traceability_DiamondGraph_ReturnsEachAncestorOnce() public {
        // Arrange — every layer derives from all the materials of the previous one
        uint256[] memory layer = new uint256[](1);
        layer[0] = 1;
        vm.startPrank(extractor);
        for (uint256 depth = 0; depth < 4; depth++) {
            uint256[] memory next = new uint256[](3);
            for (uint256 i = 0; i < 3; i++) {
                next[i] = traceability.createDerivedMaterial("Cobalt", layer, 100, "kg");
            }
            layer = next;
        }
        uint256 last = traceability.createDerivedMaterial("Cobalt", layer, 100, "kg");
        vm.stopPrank();

        // Act
        (uint256[] memory ancestors,,) = traceability.getFullTraceability(last);

        // Assert — all 13 earlier materials, none repeated
        assertEq(ancestors.length, last - 1);
        bool[] memory seen = new bool[](last);
        for (uint256 i = 0; i < ancestors.length; i++) {
            assertFalse(seen[ancestors[i]], "duplicated ancestor");
            seen[ancestors[i]] = true;
        }
    }

    // =========================================================================
    // Process quantities
    // =========================================================================

    function testFuzz_RecordProcess_StoresQuantitiesAndWaste(uint256 input, uint256 output) public {
        input = bound(input, 1, type(uint256).max);
        output = bound(output, 0, input);

        vm.prank(extractor);
        uint256 id = traceability.recordProcess(1, "Smelting", "Plant", input, output, "{}");

        IndustrialTraceability.Process[] memory processes = traceability.getMaterialProcesses(1);
        assertEq(processes.length, 1);
        assertEq(processes[0].id, id);
        assertEq(processes[0].inputQuantity, input);
        assertEq(processes[0].outputQuantity, output);
        uint256 waste = processes[0].inputQuantity - processes[0].outputQuantity;
        assertEq(waste + output, input);
    }

    function testFuzz_RevertWhen_RecordProcess_OutputExceedsInput(uint256 input, uint256 output) public {
        input = bound(input, 1, type(uint256).max - 1);
        output = bound(output, input + 1, type(uint256).max);

        vm.expectRevert(abi.encodeWithSelector(IndustrialTraceability.OutputExceedsInput.selector, input, output));
        vm.prank(extractor);
        traceability.recordProcess(1, "Smelting", "Plant", input, output, "{}");
    }

    function testFuzz_RevertWhen_RecordProcess_ZeroInput(uint256 output) public {
        vm.expectRevert(IndustrialTraceability.ZeroQuantity.selector);
        vm.prank(extractor);
        traceability.recordProcess(1, "Smelting", "Plant", 0, output, "{}");
    }
}
