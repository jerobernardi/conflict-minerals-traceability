// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Test} from "forge-std/Test.sol";
import {IndustrialTraceability} from "../src/IndustrialTraceability.sol";

/// @notice Drives the contract with random but mostly valid calls and records what happened,
///         so the invariants below can be checked against an independent model.
contract TraceabilityHandler is Test {
    IndustrialTraceability public immutable traceability;
    address public immutable certifier;
    address[] internal _actors;

    uint256 public materialCount;
    uint256 public certificateCount;
    uint256 public transferCount;
    uint256[] public revokedCertificates;
    mapping(uint256 => address) public expectedOwner;

    constructor(IndustrialTraceability _traceability, address[] memory actors, address _certifier) {
        traceability = _traceability;
        _actors = actors;
        certifier = _certifier;
    }

    function revokedCount() external view returns (uint256) {
        return revokedCertificates.length;
    }

    function createMaterial(uint256 actorSeed, uint256 quantity) external {
        address actor = _actors[actorSeed % _actors.length];
        vm.prank(actor);
        uint256 id = traceability.createMaterial("Cobalt", "Mine", bound(quantity, 1, 1e30), "kg");
        materialCount++;
        assertEq(id, materialCount);
        expectedOwner[id] = actor;
    }

    /// @dev Parent IDs range up to one past the last material and may belong to anyone, so this
    ///      also exercises the calls the contract has to refuse.
    function createDerivedMaterial(uint256 actorSeed, uint256 seedA, uint256 seedB, uint256 quantity) external {
        if (materialCount == 0) return;
        uint256[] memory parents = new uint256[](2);
        parents[0] = bound(seedA, 1, materialCount + 1);
        parents[1] = bound(seedB, 1, materialCount + 1);

        // Half of the calls come from the owner of the first parent
        address actor = actorSeed % 2 == 0 && parents[0] <= materialCount
            ? expectedOwner[parents[0]]
            : _actors[actorSeed % _actors.length];
        bool allowed = expectedOwner[parents[0]] == actor && expectedOwner[parents[1]] == actor;

        vm.prank(actor);
        try traceability.createDerivedMaterial("Cobalt", parents, bound(quantity, 1, 1e30), "kg") returns (uint256 id) {
            assertTrue(allowed, "derived from a material the caller does not own");
            materialCount++;
            assertEq(id, materialCount);
            expectedOwner[id] = actor;
        } catch {
            assertFalse(allowed, "rejected a valid derivation");
        }
    }

    function recordProcess(uint256 materialSeed, uint256 input, uint256 output) external {
        if (materialCount == 0) return;
        uint256 id = bound(materialSeed, 1, materialCount);
        input = bound(input, 0, 1e30);
        output = bound(output, 0, 1e30);
        vm.prank(expectedOwner[id]);
        try traceability.recordProcess(id, "Smelting", "Plant", input, output, "{}") {}
        catch {
            assertTrue(input == 0 || output > input, "rejected a valid process");
        }
    }

    function requestTransfer(uint256 materialSeed, uint256 toSeed) external {
        if (materialCount == 0) return;
        uint256 id = bound(materialSeed, 1, materialCount);
        vm.prank(expectedOwner[id]);
        traceability.requestTransfer(id, _actors[toSeed % _actors.length], 1);
        transferCount++;
    }

    function acceptTransfer(uint256 transferSeed) external {
        if (transferCount == 0) return;
        uint256 id = bound(transferSeed, 1, transferCount);
        IndustrialTraceability.Transfer memory t = traceability.getTransfer(id);
        bool allowed =
            t.status == IndustrialTraceability.TransferStatus.Pending && expectedOwner[t.materialId] == t.from;
        vm.prank(t.to);
        try traceability.acceptTransfer(id) {
            assertTrue(allowed, "accepted a stale transfer");
            expectedOwner[t.materialId] = t.to;
        } catch {
            assertFalse(allowed, "rejected a valid transfer");
        }
    }

    function issueCertificate(uint256 materialSeed, uint256 typeSeed, uint256 lifetime) external {
        if (materialCount == 0) return;
        uint256 id = bound(materialSeed, 1, materialCount);
        vm.prank(certifier);
        traceability.issueCertificate(
            id,
            IndustrialTraceability.CertificateType(typeSeed % 8),
            "Example Certifier",
            "hash",
            "ipfs://cid",
            block.timestamp + bound(lifetime, 1, 365 days)
        );
        certificateCount++;
    }

    function revokeCertificate(uint256 certificateSeed) external {
        if (certificateCount == 0) return;
        uint256 id = bound(certificateSeed, 1, certificateCount);
        vm.prank(certifier);
        try traceability.revokeCertificate(id, "reason") {
            revokedCertificates.push(id);
        } catch {
            // Only a certificate that is already revoked may be refused
            (, IndustrialTraceability.CertificateStatus status) = traceability.verifyCertificate(id);
            assertEq(uint256(status), uint256(IndustrialTraceability.CertificateStatus.Revoked));
        }
    }

    function advanceTime(uint256 delta) external {
        vm.warp(block.timestamp + bound(delta, 1, 30 days));
    }
}

contract IndustrialTraceabilityInvariantTest is Test {
    IndustrialTraceability internal traceability;
    TraceabilityHandler internal handler;

    function setUp() public {
        traceability = new IndustrialTraceability();

        address[] memory actors = new address[](3);
        actors[0] = makeAddr("extractor");
        actors[1] = makeAddr("smelter");
        actors[2] = makeAddr("manufacturer");
        for (uint256 i = 0; i < actors.length; i++) {
            _register(actors[i], IndustrialTraceability.ActorRole(i + 1));
        }
        address certifier = makeAddr("certifier");
        _register(certifier, IndustrialTraceability.ActorRole.Certifier);
        traceability.certifyIssuer(certifier);

        handler = new TraceabilityHandler(traceability, actors, certifier);
        targetContract(address(handler));
    }

    function _register(address actor, IndustrialTraceability.ActorRole role) internal {
        vm.prank(actor);
        traceability.registerActor("Actor", role, "Location");
        traceability.approveActor(actor);
    }

    /// @notice A revoked certificate never becomes valid again.
    function invariant_RevokedCertificateIsNeverValid() public view {
        for (uint256 i = 0; i < handler.revokedCount(); i++) {
            (bool isValid, IndustrialTraceability.CertificateStatus status) =
                traceability.verifyCertificate(handler.revokedCertificates(i));
            assertFalse(isValid);
            assertEq(uint256(status), uint256(IndustrialTraceability.CertificateStatus.Revoked));
        }
    }

    /// @notice Every parent of a material exists and was created before it, so the graph is acyclic.
    function invariant_ParentsExistAndPrecedeChild() public view {
        for (uint256 id = 1; id <= handler.materialCount(); id++) {
            uint256[] memory parents = traceability.getMaterial(id).parentIds;
            for (uint256 i = 0; i < parents.length; i++) {
                assertGt(parents[i], 0);
                assertLt(parents[i], id);
                assertEq(traceability.getMaterial(parents[i]).id, parents[i]);
            }
        }
    }

    /// @notice The output of a recorded process never exceeds its input.
    function invariant_ProcessOutputNeverExceedsInput() public view {
        for (uint256 id = 1; id <= handler.materialCount(); id++) {
            IndustrialTraceability.Process[] memory processes = traceability.getMaterialProcesses(id);
            for (uint256 i = 0; i < processes.length; i++) {
                assertLe(processes[i].outputQuantity, processes[i].inputQuantity);
            }
        }
    }

    /// @notice Custody only changes when a current owner's transfer is accepted.
    function invariant_OwnershipMatchesModel() public view {
        for (uint256 id = 1; id <= handler.materialCount(); id++) {
            assertEq(traceability.materialOwner(id), handler.expectedOwner(id));
        }
    }

    /// @notice Lineage queries work for every reachable graph.
    function invariant_TraceabilityNeverReverts() public view {
        uint256 last = handler.materialCount();
        if (last == 0) return;
        (uint256[] memory ancestors,,) = traceability.getFullTraceability(last);
        assertLt(ancestors.length, last);
        traceability.verifyOriginChain(last);
    }
}
