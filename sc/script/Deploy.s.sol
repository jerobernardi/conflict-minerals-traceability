// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Script, console} from "forge-std/Script.sol";
import {IndustrialTraceability} from "../src/IndustrialTraceability.sol";

/// @title Deploy
/// @notice Foundry deployment script for IndustrialTraceability.
///         Broadcasts to the RPC specified by --rpc-url (defaults to Anvil localhost).
///         The deployer address becomes the immutable admin of the contract.
contract Deploy is Script {
    /// @notice Entry point called by `forge script`.
    ///         Reads PRIVATE_KEY from the environment (set via --private-key flag or
    ///         the PRIVATE_KEY env variable). Logs the deployed contract address.
    function run() external {
        uint256 deployerKey = vm.envUint("PRIVATE_KEY");
        vm.startBroadcast(deployerKey);

        IndustrialTraceability traceability = new IndustrialTraceability();

        vm.stopBroadcast();

        console.log("IndustrialTraceability deployed at:", address(traceability));
        console.log("Admin (deployer):", traceability.admin());
    }
}
