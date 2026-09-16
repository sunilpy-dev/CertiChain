// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title CertiChain
 * @dev Smart contract for academic certificate authenticity, SHA-256 fingerprint registration, and revocation.
 */
contract CertiChain is Ownable {
    enum CertificateStatus {
        NOT_FOUND,
        ISSUED,
        REVOKED
    }

    struct CertificateRecord {
        string certificateId;
        bytes32 certificateHash;
        address issuerWallet;
        uint256 issuedAt;
        uint256 revokedAt;
        CertificateStatus status;
    }

    // Mapping from certificateId to CertificateRecord
    mapping(string => CertificateRecord) private certificates;

    // Authorized issuers mapping
    mapping(address => bool) public authorizedIssuers;

    // Events
    event IssuerAuthorized(address indexed issuer);
    event IssuerRevoked(address indexed issuer);
    event CertificateIssued(
        string certificateId,
        bytes32 indexed certificateHash,
        address indexed issuerWallet,
        uint256 issuedAt
    );
    event CertificateRevoked(
        string certificateId,
        address indexed revokerWallet,
        uint256 revokedAt
    );

    // Modifiers
    modifier onlyAuthorizedIssuer() {
        require(
            msg.sender == owner() || authorizedIssuers[msg.sender],
            "CertiChain: Caller is not an authorized issuer"
        );
        _;
    }

    constructor(address initialOwner) Ownable(initialOwner) {
        authorizedIssuers[initialOwner] = true;
        emit IssuerAuthorized(initialOwner);
    }

    /**
     * @notice Authorize an institution wallet to issue certificates
     */
    function authorizeIssuer(address issuer) external onlyOwner {
        require(issuer != address(0), "CertiChain: Invalid address");
        require(!authorizedIssuers[issuer], "CertiChain: Already authorized");
        authorizedIssuers[issuer] = true;
        emit IssuerAuthorized(issuer);
    }

    /**
     * @notice Revoke an institution wallet's issuance authority
     */
    function deauthorizeIssuer(address issuer) external onlyOwner {
        require(authorizedIssuers[issuer], "CertiChain: Not authorized");
        authorizedIssuers[issuer] = false;
        emit IssuerRevoked(issuer);
    }

    /**
     * @notice Issue and register cryptographic proof of a finalized certificate
     * @param certificateId Unique human-readable identifier (e.g., CERT-2026-000001)
     * @param certificateHash SHA-256 hash of finalized PDF bytes
     */
    function issueCertificate(
        string calldata certificateId,
        bytes32 certificateHash
    ) external onlyAuthorizedIssuer {
        bytes memory idBytes = bytes(certificateId);
        require(idBytes.length > 0, "CertiChain: Certificate ID cannot be empty");
        require(certificateHash != bytes32(0), "CertiChain: Certificate hash cannot be empty");
        require(
            certificates[certificateId].status == CertificateStatus.NOT_FOUND,
            "CertiChain: Certificate already exists"
        );

        certificates[certificateId] = CertificateRecord({
            certificateId: certificateId,
            certificateHash: certificateHash,
            issuerWallet: msg.sender,
            issuedAt: block.timestamp,
            revokedAt: 0,
            status: CertificateStatus.ISSUED
        });

        emit CertificateIssued(
            certificateId,
            certificateHash,
            msg.sender,
            block.timestamp
        );
    }

    /**
     * @notice Revoke an issued certificate
     * @param certificateId Unique certificate identifier
     */
    function revokeCertificate(
        string calldata certificateId
    ) external onlyAuthorizedIssuer {
        CertificateRecord storage record = certificates[certificateId];
        require(
            record.status == CertificateStatus.ISSUED,
            "CertiChain: Certificate is not active/issued"
        );

        record.status = CertificateStatus.REVOKED;
        record.revokedAt = block.timestamp;

        emit CertificateRevoked(certificateId, msg.sender, block.timestamp);
    }

    /**
     * @notice Retrieve certificate verification record
     */
    function getCertificate(
        string calldata certificateId
    ) external view returns (
        string memory id,
        bytes32 hash,
        address issuer,
        uint256 issuedAt,
        uint256 revokedAt,
        CertificateStatus status
    ) {
        CertificateRecord memory record = certificates[certificateId];
        return (
            record.certificateId,
            record.certificateHash,
            record.issuerWallet,
            record.issuedAt,
            record.revokedAt,
            record.status
        );
    }

    /**
     * @notice Check if a certificate is valid and intact
     */
    function isCertificateValid(
        string calldata certificateId,
        bytes32 expectedHash
    ) external view returns (bool exists, bool intact, bool isIssued) {
        CertificateRecord memory record = certificates[certificateId];
        if (record.status == CertificateStatus.NOT_FOUND) {
            return (false, false, false);
        }
        bool hashMatches = (record.certificateHash == expectedHash);
        bool currentlyIssued = (record.status == CertificateStatus.ISSUED);
        return (true, hashMatches, currentlyIssued);
    }
}