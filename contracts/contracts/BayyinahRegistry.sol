// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";
import {MerkleProof} from "@openzeppelin/contracts/utils/cryptography/MerkleProof.sol";

/// @title Bayyinah Registry
/// @notice Catatan publik yang tidak bisa diubah untuk bukti pemesanan umrah.
///         Kontrak ini hanya menyimpan Merkle root dari hash catatan (bukti diunggah,
///         diverifikasi, ditolak, terlambat) dan perubahan status lencana PPIU.
///         Data pribadi jamaah tidak pernah ditulis ke sini.
contract BayyinahRegistry is AccessControl {
    /// @notice Peran backend yang boleh menulis batch catatan
    bytes32 public constant ANCHOR_ROLE = keccak256("ANCHOR_ROLE");
    /// @notice Peran yang boleh mengubah status lencana PPIU
    bytes32 public constant BADGE_ROLE = keccak256("BADGE_ROLE");

    enum BadgeStatus {
        None,
        NoHistory,
        Verified,
        Attention,
        Revoked
    }

    struct Batch {
        bytes32 root;
        uint64 anchoredAt;
        uint32 recordCount;
    }

    /// @dev batchId dimulai dari 1; 0 berarti "tidak ada"
    mapping(uint256 => Batch) private _batches;
    mapping(bytes32 => uint256) public batchIdByRoot;
    uint256 public batchCount;

    /// @dev ppiuId = keccak256(nomor izin PPIU), informasi yang memang publik
    mapping(bytes32 => BadgeStatus) public badgeOf;

    event BatchAnchored(uint256 indexed batchId, bytes32 indexed root, uint32 recordCount, uint64 anchoredAt);
    event BadgeChanged(
        bytes32 indexed ppiuId,
        BadgeStatus previousStatus,
        BadgeStatus newStatus,
        bytes32 reasonHash,
        uint64 changedAt
    );

    error EmptyRoot();
    error EmptyBatch();
    error RootAlreadyAnchored(uint256 batchId);
    error UnknownBatch(uint256 batchId);
    error InvalidBadge();

    constructor(address admin, address anchorer) {
        _grantRole(DEFAULT_ADMIN_ROLE, admin);
        _grantRole(ANCHOR_ROLE, anchorer);
        _grantRole(BADGE_ROLE, anchorer);
    }

    /// @notice Menulis satu batch catatan (biasanya per jam) sebagai Merkle root.
    function anchorBatch(bytes32 root, uint32 recordCount) external onlyRole(ANCHOR_ROLE) returns (uint256 batchId) {
        if (root == bytes32(0)) revert EmptyRoot();
        if (recordCount == 0) revert EmptyBatch();
        uint256 existing = batchIdByRoot[root];
        if (existing != 0) revert RootAlreadyAnchored(existing);

        batchId = ++batchCount;
        uint64 nowTs = uint64(block.timestamp);
        _batches[batchId] = Batch({root: root, anchoredAt: nowTs, recordCount: recordCount});
        batchIdByRoot[root] = batchId;
        emit BatchAnchored(batchId, root, recordCount, nowTs);
    }

    function getBatch(uint256 batchId) external view returns (Batch memory) {
        Batch memory b = _batches[batchId];
        if (b.root == bytes32(0)) revert UnknownBatch(batchId);
        return b;
    }

    /// @notice Daun pohon Merkle untuk satu hash catatan (hash ganda, gaya OpenZeppelin).
    function leafOf(bytes32 recordHash) public pure returns (bytes32) {
        return keccak256(bytes.concat(keccak256(abi.encode(recordHash))));
    }

    /// @notice Siapa pun bisa mengecek bahwa sebuah catatan ada di batch tertentu.
    function verifyRecord(uint256 batchId, bytes32 recordHash, bytes32[] calldata proof) external view returns (bool) {
        Batch memory b = _batches[batchId];
        if (b.root == bytes32(0)) revert UnknownBatch(batchId);
        return MerkleProof.verifyCalldata(proof, b.root, leafOf(recordHash));
    }

    /// @notice Mengubah status lencana PPIU. Riwayatnya tetap ada di event, termasuk pencabutan.
    function setBadge(bytes32 ppiuId, BadgeStatus newStatus, bytes32 reasonHash) external onlyRole(BADGE_ROLE) {
        if (newStatus == BadgeStatus.None) revert InvalidBadge();
        BadgeStatus previous = badgeOf[ppiuId];
        badgeOf[ppiuId] = newStatus;
        emit BadgeChanged(ppiuId, previous, newStatus, reasonHash, uint64(block.timestamp));
    }
}
