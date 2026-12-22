// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Test} from "forge-std/Test.sol";
import {IndustrialTraceability} from "../src/IndustrialTraceability.sol";

/// @notice Covers the input validation and access control reverts not exercised elsewhere.
contract IndustrialTraceabilityRevertsTest is Test {
    IndustrialTraceability internal traceability;

    address internal extractor = makeAddr("extractor");
    address internal certifier = makeAddr("certifier");
    address internal pending = makeAddr("pending");
    address internal stranger = makeAddr("stranger");

    function setUp() public {
        traceability = new IndustrialTraceability();
        _register(extractor, IndustrialTraceability.ActorRole.Extractor);
        _register(certifier, IndustrialTraceability.ActorRole.Certifier);
        _register(pending, IndustrialTraceability.ActorRole.Smelter);
        traceability.approveActor(extractor);
        traceability.approveActor(certifier);
        traceability.certifyIssuer(certifier);
        vm.prank(extractor);
        traceability.createMaterial("Cobalt", "Demo Mine A", 500, "kg");
    }

    function _register(address actor, IndustrialTraceability.ActorRole role) internal {
        vm.prank(actor);
        traceability.registerActor("Actor", role, "Location");
    }

    function _expect(bytes4 selector, uint256 arg) internal {
        vm.expectRevert(abi.encodeWithSelector(selector, arg));
    }

    function _expect(bytes4 selector, address arg) internal {
        vm.expectRevert(abi.encodeWithSelector(selector, arg));
    }

    function _expectEmpty(string memory field) internal {
        vm.expectRevert(abi.encodeWithSelector(IndustrialTraceability.EmptyString.selector, field));
    }

    function test_RevertWhen_ActorManagementInputIsInvalid() public {
        _expectEmpty("name");
        vm.prank(stranger);
        traceability.registerActor("", IndustrialTraceability.ActorRole.Smelter, "Location");

        vm.expectRevert(IndustrialTraceability.ZeroAddress.selector);
        traceability.certifyIssuer(address(0));
        _expect(IndustrialTraceability.ActorNotFound.selector, stranger);
        traceability.certifyIssuer(stranger);
        _expect(IndustrialTraceability.ActorNotActive.selector, pending);
        traceability.certifyIssuer(pending);

        _expect(IndustrialTraceability.ActorNotFound.selector, stranger);
        traceability.approveActor(stranger);
        _expect(IndustrialTraceability.ActorNotFound.selector, stranger);
        traceability.rejectActor(stranger);

        vm.expectRevert(IndustrialTraceability.ZeroAddress.selector);
        traceability.deactivateActor(address(0));
        _expect(IndustrialTraceability.ActorNotFound.selector, stranger);
        traceability.deactivateActor(stranger);
        _expect(IndustrialTraceability.ActorNotFound.selector, stranger);
        traceability.getActor(stranger);
    }

    function test_RevertWhen_CreateMaterial_InputIsInvalid() public {
        vm.startPrank(extractor);
        _expectEmpty("mineralType");
        traceability.createMaterial("", "Mine", 1, "kg");
        _expectEmpty("origin");
        traceability.createMaterial("Cobalt", "", 1, "kg");
        _expectEmpty("unit");
        traceability.createMaterial("Cobalt", "Mine", 1, "");
        vm.stopPrank();
    }

    function test_RevertWhen_CreateDerivedMaterial_InputIsInvalid() public {
        uint256[] memory parents = new uint256[](1);
        parents[0] = 1;
        vm.startPrank(extractor);
        _expectEmpty("mineralType");
        traceability.createDerivedMaterial("", parents, 1, "kg");
        vm.expectRevert(IndustrialTraceability.NoParentMaterialsProvided.selector);
        traceability.createDerivedMaterial("Cobalt", new uint256[](0), 1, "kg");
        vm.expectRevert(IndustrialTraceability.ZeroQuantity.selector);
        traceability.createDerivedMaterial("Cobalt", parents, 0, "kg");
        _expectEmpty("unit");
        traceability.createDerivedMaterial("Cobalt", parents, 1, "");
        vm.stopPrank();
    }

    function test_RevertWhen_RecordProcess_TypeIsEmpty() public {
        _expectEmpty("processType");
        vm.prank(extractor);
        traceability.recordProcess(1, "", "Plant", 1, 1, "{}");
    }

    function test_RevertWhen_RequestTransfer_InputIsInvalid() public {
        vm.startPrank(extractor);
        vm.expectRevert(IndustrialTraceability.ZeroAddress.selector);
        traceability.requestTransfer(1, address(0), 1);
        vm.expectRevert(IndustrialTraceability.ZeroQuantity.selector);
        traceability.requestTransfer(1, certifier, 0);
        _expect(IndustrialTraceability.ActorNotFound.selector, stranger);
        traceability.requestTransfer(1, stranger, 1);
        _expect(IndustrialTraceability.ActorNotActive.selector, pending);
        traceability.requestTransfer(1, pending, 1);
        vm.stopPrank();
    }

    function test_RevertWhen_TransferIsUnknownOrCallerIsUnrelated() public {
        vm.prank(extractor);
        uint256 id = traceability.requestTransfer(1, certifier, 1);

        vm.startPrank(certifier);
        _expect(IndustrialTraceability.TransferNotFound.selector, 99);
        traceability.acceptTransfer(99);
        _expect(IndustrialTraceability.TransferNotFound.selector, 99);
        traceability.rejectTransfer(99);
        vm.stopPrank();

        traceability.approveActor(pending);
        _expect(IndustrialTraceability.NotAuthorized.selector, pending);
        vm.prank(pending);
        traceability.rejectTransfer(id);
    }

    function test_RevertWhen_IssueCertificate_CallerIsNotAnActiveActor() public {
        _expect(IndustrialTraceability.ActorNotFound.selector, stranger);
        vm.prank(stranger);
        _issue("Example Certifier", "hash", "ipfs://cid", block.timestamp + 1);

        traceability.deactivateActor(certifier);
        _expect(IndustrialTraceability.ActorNotActive.selector, certifier);
        vm.prank(certifier);
        _issue("Example Certifier", "hash", "ipfs://cid", block.timestamp + 1);
    }

    function test_RevertWhen_CertificateInputIsInvalid() public {
        vm.startPrank(certifier);
        _expectEmpty("issuer");
        _issue("", "hash", "ipfs://cid", block.timestamp + 1);
        _expectEmpty("documentHash");
        _issue("Example Certifier", "", "ipfs://cid", block.timestamp + 1);
        _expectEmpty("ipfsCID");
        _issue("Example Certifier", "hash", "", block.timestamp + 1);
        vm.expectRevert(
            abi.encodeWithSelector(IndustrialTraceability.ExpiryNotInFuture.selector, block.timestamp, block.timestamp)
        );
        _issue("Example Certifier", "hash", "ipfs://cid", block.timestamp);

        _expect(IndustrialTraceability.CertificateNotFound.selector, 1);
        traceability.revokeCertificate(1, "reason");
        _issue("Example Certifier", "hash", "ipfs://cid", block.timestamp + 1);
        _expectEmpty("reason");
        traceability.revokeCertificate(1, "");
        vm.stopPrank();
    }

    function test_RevertWhen_QueriedRecordDoesNotExist() public {
        _expect(IndustrialTraceability.MaterialNotFound.selector, 99);
        traceability.getMaterial(99);
        _expect(IndustrialTraceability.MaterialNotFound.selector, 99);
        traceability.getMaterialProcesses(99);
        _expect(IndustrialTraceability.MaterialNotFound.selector, 99);
        traceability.getMaterialCertificates(99);
        _expect(IndustrialTraceability.MaterialNotFound.selector, 99);
        traceability.getFullTraceability(99);
        _expect(IndustrialTraceability.MaterialNotFound.selector, 99);
        traceability.verifyOriginChain(99);
        _expect(IndustrialTraceability.CertificateNotFound.selector, 99);
        traceability.verifyCertificate(99);
    }

    function _issue(string memory issuer, string memory hash, string memory cid, uint256 expiry) internal {
        traceability.issueCertificate(1, IndustrialTraceability.CertificateType.Origin, issuer, hash, cid, expiry);
    }
}
