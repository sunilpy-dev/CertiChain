const { ethers } = require('ethers');
const path = require('path');
const config = require('../config/env');

// Clean standard ABI for CertiChain
const CERTICHAIN_ABI = [
  'function getCertificate(string calldata certificateId) external view returns (string memory id, bytes32 hash, address issuer, uint256 issuedAt, uint256 revokedAt, uint8 status)',
  'function isCertificateValid(string calldata certificateId, bytes32 expectedHash) external view returns (bool exists, bool intact, bool isIssued)',
  'function authorizedIssuers(address issuer) external view returns (bool)',
  'function owner() external view returns (address)',
  'event CertificateIssued(string certificateId, bytes32 indexed certificateHash, address indexed issuerWallet, uint256 issuedAt)',
  'event CertificateRevoked(string certificateId, address indexed revokerWallet, uint256 revokedAt)',
  'event IssuerAuthorized(address indexed issuer)',
  'event IssuerRevoked(address indexed issuer)'
];

const STATUS_MAP = {
  0: 'NOT_FOUND',
  1: 'ISSUED',
  2: 'REVOKED',
};

class BlockchainService {
  constructor() {
    this.provider = null;
    this.contract = null;
  }

  getProvider() {
    if (!this.provider) {
      this.provider = new ethers.JsonRpcProvider(config.blockchain.rpcUrl, {
        name: 'hardhat',
        chainId: config.blockchain.chainId,
      });
    }
    return this.provider;
  }

  getContract() {
    if (!this.contract) {
      if (!config.blockchain.contractAddress) {
        throw new Error('CertiChain contract address is not configured.');
      }
      const provider = this.getProvider();
      this.contract = new ethers.Contract(
        config.blockchain.contractAddress,
        CERTICHAIN_ABI,
        provider
      );
    }
    return this.contract;
  }

  /**
   * Check if RPC connection and contract bytecode are available
   */
  async isContractAvailable() {
    try {
      const provider = this.getProvider();
      const code = await provider.getCode(config.blockchain.contractAddress);
      return Boolean(code && code !== '0x');
    } catch {
      return false;
    }
  }

  /**
   * Read on-chain certificate record by certificate ID
   * @param {string} certificateId (e.g. CERT-2026-000001)
   */
  async getOnChainCertificate(certificateId) {
    if (!certificateId || typeof certificateId !== 'string') {
      throw new Error('Valid certificateId string is required.');
    }

    const contract = this.getContract();
    const result = await contract.getCertificate(certificateId);

    const [id, hash, issuer, issuedAt, revokedAt, statusNum] = result;
    const statusCode = Number(statusNum);

    return {
      certificateId: id,
      certificateHash: hash,
      issuerWallet: issuer,
      issuedAt: Number(issuedAt),
      revokedAt: Number(revokedAt),
      statusCode,
      status: STATUS_MAP[statusCode] || 'UNKNOWN',
    };
  }

  /**
   * Verify on-chain registration and cryptographic integrity against expected SHA-256 hash
   * @param {string} certificateId
   * @param {string} expectedSha256Hash 64-char hex string
   */
  async verifyOnChainCertificate(certificateId, expectedSha256Hash) {
    if (!expectedSha256Hash || typeof expectedSha256Hash !== 'string') {
      const error = new Error('Expected certificate SHA-256 hash is required.');
      error.status = 400;
      error.code = 'INVALID_HASH';
      throw error;
    }

    // Normalize hash format to lowercase 64-char hex
    const cleanHash = expectedSha256Hash.replace(/^0x/i, '').toLowerCase().trim();
    if (!/^[0-9a-f]{64}$/.test(cleanHash)) {
      const error = new Error('Invalid SHA-256 hash format. Must be 64 hexadecimal characters.');
      error.status = 400;
      error.code = 'MALFORMED_HASH';
      throw error;
    }

    const formattedBytes32 = `0x${cleanHash}`;
    const onChainRecord = await this.getOnChainCertificate(certificateId);

    if (onChainRecord.statusCode === 0 || onChainRecord.status === 'NOT_FOUND') {
      const error = new Error(`Certificate '${certificateId}' was not found on the blockchain.`);
      error.status = 404;
      error.code = 'ON_CHAIN_NOT_FOUND';
      throw error;
    }

    if (onChainRecord.statusCode !== 1 || onChainRecord.status !== 'ISSUED') {
      const error = new Error(
        `Certificate '${certificateId}' on-chain status is '${onChainRecord.status}'. Expected 'ISSUED'.`
      );
      error.status = 400;
      error.code = 'ON_CHAIN_STATUS_INVALID';
      throw error;
    }

    const onChainHashClean = onChainRecord.certificateHash.toLowerCase();
    if (onChainHashClean !== formattedBytes32) {
      const error = new Error(
        `On-chain certificate hash mismatch. On-chain: ${onChainHashClean}, Expected: ${formattedBytes32}`
      );
      error.status = 400;
      error.code = 'ON_CHAIN_HASH_MISMATCH';
      throw error;
    }

    return {
      isValid: true,
      onChainRecord,
      formattedBytes32,
    };
  }
}

module.exports = new BlockchainService();
