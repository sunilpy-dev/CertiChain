const { ethers } = require('ethers');
const path = require('path');
const fs = require('fs');
const config = require('../config/env');

const HARDHAT_CHAIN_ID = 31337;

// Canonical ABI fallback
const FALLBACK_ABI = [
  'constructor(address initialOwner)',
  'event CertificateIssued(string certificateId, bytes32 indexed certificateHash, address indexed issuerWallet, uint256 issuedAt)',
  'event CertificateRevoked(string certificateId, address indexed revokerWallet, uint256 revokedAt)',
  'event IssuerAuthorized(address indexed issuer)',
  'event IssuerRevoked(address indexed issuer)',
  'event OwnershipTransferred(address indexed previousOwner, address indexed newOwner)',
  'function authorizeIssuer(address issuer) external',
  'function authorizedIssuers(address) external view returns (bool)',
  'function deauthorizeIssuer(address issuer) external',
  'function getCertificate(string calldata certificateId) external view returns (string memory id, bytes32 hash, address issuer, uint256 issuedAt, uint256 revokedAt, uint8 status)',
  'function isCertificateValid(string calldata certificateId, bytes32 expectedHash) external view returns (bool exists, bool intact, bool isIssued)',
  'function issueCertificate(string calldata certificateId, bytes32 certificateHash) external',
  'function owner() external view returns (address)',
  'function renounceOwnership() external',
  'function revokeCertificate(string calldata certificateId) external',
  'function transferOwnership(address newOwner) external',
];

/**
 * Load canonical ABI from Hardhat artifact with fallback
 */
function loadContractAbi() {
  try {
    const artifactPath = path.resolve(
      __dirname,
      '../../../Blockchain/artifacts/contracts/CertiChain.sol/CertiChain.json'
    );
    if (fs.existsSync(artifactPath)) {
      const artifact = JSON.parse(fs.readFileSync(artifactPath, 'utf8'));
      if (Array.isArray(artifact.abi)) {
        return artifact.abi;
      }
    }
  } catch {
    // Artifact loading failed, use fallback
  }
  return FALLBACK_ABI;
}

const CERTICHAIN_ABI = loadContractAbi();

class BlockchainService {
  constructor(customConfig = {}) {
    this.rpcUrl = customConfig.rpcUrl || config.blockchain.rpcUrl || 'http://127.0.0.1:8545';
    this.contractAddress = customConfig.contractAddress || config.blockchain.contractAddress || '0x5FbDB2315678afecb367f032d93F642f64180aa3';
    this.expectedChainId = customConfig.expectedChainId || HARDHAT_CHAIN_ID;
    this.abi = customConfig.abi || CERTICHAIN_ABI;
    this.provider = null;
  }

  /**
   * Get or initialize reusable JsonRpcProvider
   * @returns {ethers.JsonRpcProvider}
   */
  getProvider() {
    if (!this.provider) {
      this.provider = new ethers.JsonRpcProvider(
        this.rpcUrl,
        { chainId: this.expectedChainId, name: 'hardhat' },
        { staticNetwork: true }
      );
    }
    return this.provider;
  }

  /**
   * Create read-only ethers Contract instance
   * @param {ethers.Provider} [customProvider]
   * @returns {ethers.Contract}
   */
  getContract(customProvider = null) {
    const provider = customProvider || this.getProvider();
    if (!this.contractAddress) {
      const error = new Error('CertiChain contract address is not configured on the server.');
      error.status = 500;
      error.code = 'CONTRACT_ADDRESS_UNCONFIGURED';
      throw error;
    }
    return new ethers.Contract(this.contractAddress, this.abi, provider);
  }

  /**
   * Verify connected network matches expected chain ID (31337)
   * @param {ethers.Provider} [customProvider]
   * @returns {Promise<{ chainId: number, name: string }>}
   */
  async verifyNetwork(customProvider = null) {
    const provider = customProvider || this.getProvider();
    try {
      const network = await provider.getNetwork();
      const chainId = Number(network.chainId);

      if (chainId !== this.expectedChainId) {
        const error = new Error(
          `Connected blockchain network mismatch. Expected Chain ID ${this.expectedChainId} (Hardhat Local Node), but connected to Chain ID ${chainId}.`
        );
        error.status = 502;
        error.code = 'BLOCKCHAIN_NETWORK_MISMATCH';
        error.details = { expectedChainId: this.expectedChainId, actualChainId: chainId };
        throw error;
      }

      return { chainId, name: network.name };
    } catch (err) {
      if (err.code === 'BLOCKCHAIN_NETWORK_MISMATCH') {
        throw err;
      }
      const error = new Error(
        `Unable to connect to blockchain RPC node at ${this.rpcUrl}. Ensure the local Hardhat node is running.`
      );
      error.status = 503;
      error.code = 'BLOCKCHAIN_RPC_UNAVAILABLE';
      error.details = { rpcUrl: this.rpcUrl, originalError: err.message };
      throw error;
    }
  }

  /**
   * Fetch and verify transaction receipt status on-chain
   * @param {string} transactionHash
   * @param {ethers.Provider} [customProvider]
   * @returns {Promise<{ transactionHash: string, blockNumber: number, blockHash: string, from: string, to: string, status: string, confirmations: number }>}
   */
  async verifyTransactionReceipt(transactionHash, customProvider = null) {
    if (!transactionHash || typeof transactionHash !== 'string') {
      const error = new Error('A valid transaction hash is required for verification.');
      error.status = 400;
      error.code = 'INVALID_TRANSACTION_HASH';
      throw error;
    }

    const trimmedHash = transactionHash.trim();
    if (!/^0x[0-9a-fA-F]{64}$/.test(trimmedHash)) {
      const error = new Error(
        `Invalid transaction hash format '${trimmedHash}'. Expected 66-character hex string starting with 0x.`
      );
      error.status = 400;
      error.code = 'INVALID_TRANSACTION_HASH';
      throw error;
    }

    const provider = customProvider || this.getProvider();

    let receipt;
    try {
      receipt = await provider.getTransactionReceipt(trimmedHash);
    } catch (err) {
      const error = new Error(`Failed to query transaction receipt: ${err.message}`);
      error.status = 502;
      error.code = 'TRANSACTION_QUERY_FAILED';
      throw error;
    }

    if (!receipt) {
      const error = new Error(
        `Transaction receipt not found on blockchain for hash ${trimmedHash}. The transaction may still be pending or was never broadcast.`
      );
      error.status = 404;
      error.code = 'TRANSACTION_NOT_FOUND';
      throw error;
    }

    if (receipt.status !== 1) {
      const error = new Error(
        `Blockchain transaction ${trimmedHash} failed (reverted on-chain with status 0).`
      );
      error.status = 400;
      error.code = 'TRANSACTION_REVERTED';
      error.details = {
        transactionHash: receipt.hash,
        blockNumber: Number(receipt.blockNumber),
        status: receipt.status,
      };
      throw error;
    }

    let confirmations = 1;
    if (typeof receipt.confirmations === 'function') {
      try {
        confirmations = await receipt.confirmations();
      } catch {
        confirmations = 1;
      }
    }

    return {
      transactionHash: receipt.hash,
      blockNumber: Number(receipt.blockNumber),
      blockHash: receipt.blockHash,
      from: receipt.from,
      to: receipt.to,
      status: 'CONFIRMED',
      confirmations,
    };
  }

  /**
   * Read on-chain certificate record from CertiChain smart contract
   * @param {string} certificateId
   * @param {ethers.Contract} [customContract]
  /**
   * Classify blockchain RPC and contract errors into structured categories
   * @param {Error} err
   * @returns {string} Error category: RPC_CONNECTION_ERROR | RPC_TIMEOUT | CONTRACT_LOOKUP_REVERTED | BLOCKCHAIN_UNAVAILABLE
   */
  classifyError(err) {
    if (!err) return 'BLOCKCHAIN_UNAVAILABLE';
    const msg = (err.message || '').toLowerCase();
    const code = err.code || '';

    if (
      code === 'TIMEOUT' ||
      code === 'ETIMEDOUT' ||
      code === 'UND_ERR_CONNECT_TIMEOUT' ||
      msg.includes('timeout') ||
      msg.includes('timed out')
    ) {
      return 'RPC_TIMEOUT';
    }

    if (
      code === 'NETWORK_ERROR' ||
      code === 'SERVER_ERROR' ||
      code === 'ECONNREFUSED' ||
      code === 'ENOTFOUND' ||
      code === 'BAD_DATA' ||
      msg.includes('could not detect network') ||
      msg.includes('connection refused') ||
      msg.includes('econnrefused') ||
      msg.includes('failed to fetch') ||
      msg.includes('network error') ||
      msg.includes('connect error')
    ) {
      return 'RPC_CONNECTION_ERROR';
    }

    if (code === 'CALL_EXCEPTION' || msg.includes('execution reverted') || msg.includes('revert')) {
      return 'CONTRACT_LOOKUP_REVERTED';
    }

    return 'BLOCKCHAIN_UNAVAILABLE';
  }

  /**
   * Read on-chain certificate record from CertiChain smart contract
   * @param {string} certificateId
   * @param {ethers.Contract} [customContract]
   * @returns {Promise<{ certificateId: string, certificateHash: string, issuerWallet: string, issuedAt: number, revokedAt: number, status: number, statusName: string }>}
   */
  async getOnChainCertificate(certificateId, customContract = null) {
    if (!certificateId || typeof certificateId !== 'string' || !certificateId.trim()) {
      const error = new Error('A valid, non-empty certificate ID is required.');
      error.status = 400;
      error.code = 'INVALID_CERTIFICATE_ID';
      throw error;
    }

    const contract = customContract || this.getContract();
    const trimmedId = certificateId.trim();

    let record;
    try {
      record = await contract.getCertificate(trimmedId);
    } catch (err) {
      const category = this.classifyError(err);
      const error = new Error(`Failed to query on-chain certificate: ${err.message}`);
      error.status = 503;
      error.code = category;
      error.originalError = err;
      throw error;
    }

    const id = record.id || record[0] || '';
    const hash = record.hash || record[1] || '';
    const issuer = record.issuer || record[2] || '';
    const issuedAt = Number(record.issuedAt || record[3] || 0);
    const revokedAt = Number(record.revokedAt || record[4] || 0);
    const status = Number(record.status ?? record[5] ?? 0);

    const statusMap = {
      0: 'NOT_FOUND',
      1: 'ISSUED',
      2: 'REVOKED',
    };

    return {
      certificateId: id,
      certificateHash: hash, // bytes32 hex string e.g. "0x6637..."
      issuerWallet: issuer,
      issuedAt,
      revokedAt,
      status, // 0, 1, 2
      statusName: statusMap[status] || 'UNKNOWN',
    };
  }

  /**
   * Normalize a SHA-256 hash to a clean 64-character lowercase hex string without '0x'
   * @param {string} rawHash
   * @returns {string} 64-character lowercase hex string
   */
  normalizeHash(rawHash) {
    if (!rawHash || typeof rawHash !== 'string') {
      const error = new Error('Invalid hash: must be a non-empty string.');
      error.status = 400;
      error.code = 'INVALID_HASH';
      throw error;
    }

    const clean = rawHash.startsWith('0x') ? rawHash.slice(2) : rawHash;
    const normalized = clean.toLowerCase();

    if (!/^[0-9a-f]{64}$/.test(normalized)) {
      const error = new Error(
        `Invalid SHA-256 hash '${rawHash}'. Expected 64 hexadecimal characters (32 bytes).`
      );
      error.status = 400;
      error.code = 'INVALID_HASH_FORMAT';
      throw error;
    }

    return normalized;
  }

  /**
   * Compare on-chain bytes32 hash with database certificate hash
   * @param {string} onChainHash e.g. "0x6637..."
   * @param {string} dbHash e.g. "6637..."
   * @returns {{ matches: boolean, onChainNormalized: string, dbNormalized: string }}
   */
  compareCertificateHashes(onChainHash, dbHash) {
    const onChainNormalized = this.normalizeHash(onChainHash);
    const dbNormalized = this.normalizeHash(dbHash);

    const matches = onChainNormalized === dbNormalized;
    return {
      matches,
      onChainNormalized,
      dbNormalized,
    };
  }

  /**
   * Verify whether the issuer wallet is authorized by the CertiChain contract
   * Checks both contract owner and authorizedIssuers mapping
   * @param {string} issuerWallet
   * @param {ethers.Contract} [customContract]
   * @returns {Promise<{ isAuthorized: boolean, role: string, ownerAddress: string }>}
   */
  async verifyIssuerWallet(issuerWallet, customContract = null) {
    if (!issuerWallet || typeof issuerWallet !== 'string') {
      const error = new Error('Invalid Ethereum address: must be a non-empty string.');
      error.status = 400;
      error.code = 'INVALID_ISSUER_ADDRESS';
      throw error;
    }

    let normalizedIssuer;
    try {
      normalizedIssuer = ethers.getAddress(issuerWallet.toLowerCase());
    } catch {
      const error = new Error(`Invalid Ethereum address '${issuerWallet}'.`);
      error.status = 400;
      error.code = 'INVALID_ISSUER_ADDRESS';
      throw error;
    }

    const contract = customContract || this.getContract();

    try {
      const ownerAddress = await contract.owner();
      const normalizedOwner = ethers.getAddress(ownerAddress.toLowerCase());

      if (normalizedIssuer === normalizedOwner) {
        return {
          isAuthorized: true,
          role: 'OWNER',
          ownerAddress: normalizedOwner,
        };
      }

      const isAuthorizedIssuer = await contract.authorizedIssuers(normalizedIssuer);

      return {
        isAuthorized: Boolean(isAuthorizedIssuer),
        role: isAuthorizedIssuer ? 'AUTHORIZED_ISSUER' : 'UNAUTHORIZED',
        ownerAddress: normalizedOwner,
      };
    } catch (err) {
      const error = new Error(`Failed to check issuer wallet authorization: ${err.message}`);
      error.status = 502;
      error.code = 'ISSUER_VERIFICATION_FAILED';
      throw error;
    }
  }

  /**
   * High-level comprehensive verification combining all on-chain checks
   * Verifies network, transaction receipt, on-chain record, status, hash, and issuer authorization
   * @param {object} params
   * @param {string} params.transactionHash
   * @param {string} params.certificateId
   * @param {string} params.expectedCertificateHash
   * @param {string} [params.allowedIssuerWallet]
   * @returns {Promise<{ verified: boolean, transaction: object, onChainRecord: object, issuerAuthorization: object }>}
   */
  async verifyCertificateIssuance({
    transactionHash,
    certificateId,
    expectedCertificateHash,
    allowedIssuerWallet = null,
  }) {
    const correlationId = `bc-verify-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificateId}][TX:${transactionHash}] START verifyCertificateIssuance()`, {
      certificateId,
      transactionHash,
      expectedCertificateHash,
      allowedIssuerWallet,
      contractAddress: this.contractAddress,
      expectedChainId: this.expectedChainId,
      rpcUrl: this.rpcUrl,
    });

    // 1. Verify blockchain network connectivity
    const network = await this.verifyNetwork();
    console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificateId}][TX:${transactionHash}] Network verified:`, network);

    // 2. Independently verify transaction receipt on-chain
    const txReceipt = await this.verifyTransactionReceipt(transactionHash);
    console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificateId}][TX:${transactionHash}] Transaction receipt verified:`, {
      status: txReceipt.status,
      blockNumber: txReceipt.blockNumber,
      blockHash: txReceipt.blockHash,
      from: txReceipt.from,
      to: txReceipt.to,
      confirmations: txReceipt.confirmations,
    });

    // 3. Query on-chain certificate record
    const onChainRecord = await this.getOnChainCertificate(certificateId);
    console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificateId}][TX:${transactionHash}] On-chain certificate record fetched:`, onChainRecord);

    // 4. Verify certificate ID match
    if (!onChainRecord.certificateId || onChainRecord.certificateId !== certificateId.trim()) {
      const error = new Error(
        `On-chain certificate ID mismatch. Requested '${certificateId.trim()}', but on-chain record returned '${onChainRecord.certificateId}'.`
      );
      error.status = 400;
      error.code = 'CERTIFICATE_ID_MISMATCH';
      console.error(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificateId}][TX:${transactionHash}] FAILURE - Certificate ID mismatch`);
      throw error;
    }

    // 5. Verify on-chain status is ISSUED (1)
    if (onChainRecord.status !== 1) {
      const statusLabel = onChainRecord.statusName;
      const error = new Error(
        `On-chain certificate status is '${statusLabel}' (code ${onChainRecord.status}). Expected 'ISSUED' (code 1).`
      );
      error.status = 400;
      error.code = 'CERTIFICATE_STATUS_NOT_ISSUED';
      error.details = { onChainStatus: statusLabel, statusCode: onChainRecord.status };
      console.error(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificateId}][TX:${transactionHash}] FAILURE - Certificate status is not ISSUED (${statusLabel})`);
      throw error;
    }

    // 6. Compare cryptographic SHA-256 hashes
    const hashComparison = this.compareCertificateHashes(
      onChainRecord.certificateHash,
      expectedCertificateHash
    );
    console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificateId}][TX:${transactionHash}] Certificate hash comparison:`, hashComparison);

    if (!hashComparison.matches) {
      const error = new Error(
        `Cryptographic certificate hash mismatch. Database hash (${hashComparison.dbNormalized}) does not match on-chain registered hash (${hashComparison.onChainNormalized}).`
      );
      error.status = 400;
      error.code = 'CERTIFICATE_HASH_MISMATCH';
      error.details = {
        expectedHash: hashComparison.dbNormalized,
        onChainHash: hashComparison.onChainNormalized,
      };
      console.error(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificateId}][TX:${transactionHash}] FAILURE - Hash mismatch`);
      throw error;
    }

    // 7. Verify issuer wallet on smart contract
    const issuerAuth = await this.verifyIssuerWallet(onChainRecord.issuerWallet);
    console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificateId}][TX:${transactionHash}] Issuer wallet authorization result:`, issuerAuth);

    if (!issuerAuth.isAuthorized) {
      const error = new Error(
        `On-chain issuer wallet '${onChainRecord.issuerWallet}' is not authorized on the CertiChain contract.`
      );
      error.status = 403;
      error.code = 'UNAUTHORIZED_ISSUER_WALLET';
      error.details = { issuerWallet: onChainRecord.issuerWallet };
      console.error(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificateId}][TX:${transactionHash}] FAILURE - Unauthorized issuer wallet`);
      throw error;
    }

    // 8. If an allowed issuer wallet is specified (e.g. from institution profile), check match
    if (allowedIssuerWallet) {
      let normalizedAllowed;
      let normalizedActual;
      try {
        normalizedAllowed = ethers.getAddress(allowedIssuerWallet.toLowerCase());
        normalizedActual = ethers.getAddress(onChainRecord.issuerWallet.toLowerCase());
      } catch {
        const error = new Error('Invalid Ethereum address supplied for allowedIssuerWallet.');
        error.status = 400;
        error.code = 'INVALID_ISSUER_ADDRESS';
        throw error;
      }

      console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificateId}][TX:${transactionHash}] Institutional issuer wallet match check:`, {
        allowed: normalizedAllowed,
        actual: normalizedActual,
        match: normalizedAllowed === normalizedActual,
      });

      if (normalizedAllowed !== normalizedActual) {
        const error = new Error(
          `Issuer wallet mismatch. Expected institution wallet '${normalizedAllowed}', but certificate was issued by '${normalizedActual}'.`
        );
        error.status = 403;
        error.code = 'ISSUER_WALLET_MISMATCH';
        error.details = { expected: normalizedAllowed, actual: normalizedActual };
        throw error;
      }
    }

    console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificateId}][TX:${transactionHash}] SUCCESS - Full on-chain verification passed!`);

    return {
      verified: true,
      transaction: {
        transactionHash: txReceipt.transactionHash,
        blockNumber: txReceipt.blockNumber,
        blockHash: txReceipt.blockHash,
        from: txReceipt.from,
        to: txReceipt.to,
        status: txReceipt.status,
        confirmations: txReceipt.confirmations,
      },
      onChainRecord: {
        certificateId: onChainRecord.certificateId,
        certificateHash: onChainRecord.certificateHash,
        normalizedHash: hashComparison.onChainNormalized,
        issuerWallet: onChainRecord.issuerWallet,
        issuedAt: onChainRecord.issuedAt,
        revokedAt: onChainRecord.revokedAt,
        status: onChainRecord.statusName,
      },
      issuerAuthorization: issuerAuth,
    };
  }

  /**
   * High-level comprehensive verification combining all on-chain checks for certificate revocation
   * Verifies network, transaction receipt, on-chain record status (REVOKED = 2), revokedAt timestamp, and revoker authorization
   * @param {object} params
   * @param {string} params.transactionHash
   * @param {string} params.certificateId
   * @param {string} [params.allowedIssuerWallet]
   * @returns {Promise<{ verified: boolean, transaction: object, onChainRecord: object, issuerAuthorization: object }>}
   */
  async verifyCertificateRevocation({
    transactionHash,
    certificateId,
    allowedIssuerWallet = null,
  }) {
    const correlationId = `bc-revoke-verify-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificateId}][TX:${transactionHash}] START verifyCertificateRevocation()`, {
      certificateId,
      transactionHash,
      allowedIssuerWallet,
      contractAddress: this.contractAddress,
      expectedChainId: this.expectedChainId,
      rpcUrl: this.rpcUrl,
    });

    // 1. Verify blockchain network connectivity
    const network = await this.verifyNetwork();
    console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificateId}][TX:${transactionHash}] Network verified:`, network);

    // 2. Independently verify transaction receipt on-chain
    const txReceipt = await this.verifyTransactionReceipt(transactionHash);
    console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificateId}][TX:${transactionHash}] Transaction receipt verified:`, {
      status: txReceipt.status,
      blockNumber: txReceipt.blockNumber,
      blockHash: txReceipt.blockHash,
      from: txReceipt.from,
      to: txReceipt.to,
      confirmations: txReceipt.confirmations,
    });

    // 3. Query on-chain certificate record
    const onChainRecord = await this.getOnChainCertificate(certificateId);
    console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificateId}][TX:${transactionHash}] On-chain certificate record fetched:`, onChainRecord);

    // 4. Verify certificate ID match
    if (!onChainRecord.certificateId || onChainRecord.certificateId !== certificateId.trim()) {
      const error = new Error(
        `On-chain certificate ID mismatch. Requested '${certificateId.trim()}', but on-chain record returned '${onChainRecord.certificateId}'.`
      );
      error.status = 400;
      error.code = 'CERTIFICATE_ID_MISMATCH';
      console.error(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificateId}][TX:${transactionHash}] FAILURE - Certificate ID mismatch`);
      throw error;
    }

    // 5. Verify on-chain status is REVOKED (2)
    if (onChainRecord.status !== 2) {
      const statusLabel = onChainRecord.statusName;
      const error = new Error(
        `On-chain certificate status is '${statusLabel}' (code ${onChainRecord.status}). Expected 'REVOKED' (code 2).`
      );
      error.status = 400;
      error.code = 'CERTIFICATE_STATUS_NOT_REVOKED';
      error.details = { onChainStatus: statusLabel, statusCode: onChainRecord.status };
      console.error(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificateId}][TX:${transactionHash}] FAILURE - Certificate status is not REVOKED (${statusLabel})`);
      throw error;
    }

    // 6. Verify on-chain revokedAt timestamp > 0
    if (!onChainRecord.revokedAt || onChainRecord.revokedAt <= 0) {
      const error = new Error('On-chain revocation timestamp is invalid or zero.');
      error.status = 400;
      error.code = 'INVALID_REVOCATION_TIMESTAMP';
      throw error;
    }

    // 7. Identify the transaction sender/revoker wallet & verify authorization on smart contract
    const revokerWallet = txReceipt.from || onChainRecord.issuerWallet;
    const issuerAuth = await this.verifyIssuerWallet(revokerWallet);
    console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificateId}][TX:${transactionHash}] Revoker wallet authorization result:`, issuerAuth);

    if (!issuerAuth.isAuthorized) {
      const error = new Error(
        `On-chain revoker wallet '${revokerWallet}' is not authorized on the CertiChain contract.`
      );
      error.status = 403;
      error.code = 'UNAUTHORIZED_ISSUER_WALLET';
      error.details = { revokerWallet };
      console.error(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificateId}][TX:${transactionHash}] FAILURE - Unauthorized revoker wallet`);
      throw error;
    }

    // 8. If an allowed issuer wallet is specified (from institution profile), enforce match
    if (allowedIssuerWallet) {
      let normalizedAllowed;
      let normalizedActual;
      try {
        normalizedAllowed = ethers.getAddress(allowedIssuerWallet.toLowerCase());
        normalizedActual = ethers.getAddress(revokerWallet.toLowerCase());
      } catch {
        const error = new Error('Invalid Ethereum address supplied for allowedIssuerWallet.');
        error.status = 400;
        error.code = 'INVALID_ISSUER_ADDRESS';
        throw error;
      }

      console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificateId}][TX:${transactionHash}] Institutional revoker wallet match check:`, {
        allowed: normalizedAllowed,
        actual: normalizedActual,
        match: normalizedAllowed === normalizedActual,
      });

      if (normalizedAllowed !== normalizedActual) {
        const error = new Error(
          `Revoker wallet mismatch. Expected institution wallet '${normalizedAllowed}', but revocation was submitted by '${normalizedActual}'.`
        );
        error.status = 403;
        error.code = 'ISSUER_WALLET_MISMATCH';
        error.details = { expected: normalizedAllowed, actual: normalizedActual };
        throw error;
      }
    }

    console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificateId}][TX:${transactionHash}] SUCCESS - Full on-chain revocation verification passed!`);

    return {
      verified: true,
      transaction: {
        transactionHash: txReceipt.transactionHash,
        blockNumber: txReceipt.blockNumber,
        blockHash: txReceipt.blockHash,
        from: txReceipt.from,
        to: txReceipt.to,
        status: txReceipt.status,
        confirmations: txReceipt.confirmations,
      },
      onChainRecord: {
        certificateId: onChainRecord.certificateId,
        certificateHash: onChainRecord.certificateHash,
        issuerWallet: onChainRecord.issuerWallet,
        issuedAt: onChainRecord.issuedAt,
        revokedAt: onChainRecord.revokedAt,
        status: onChainRecord.statusName,
      },
      issuerAuthorization: issuerAuth,
    };
  }
}

const blockchainService = new BlockchainService();
module.exports = blockchainService;
module.exports.BlockchainService = BlockchainService;
