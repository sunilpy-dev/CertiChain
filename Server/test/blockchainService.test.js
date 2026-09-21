const test = require('node:test');
const assert = require('node:assert');
const { ethers } = require('ethers');
const { BlockchainService } = require('../src/services/blockchainService');

test('Blockchain Verification Service Suite (Phase 7 Step 2)', async (t) => {
  const sampleCertId = 'CERT-2026-000001';
  const sampleRawHash = '6637e7df484439c277ee3a4a1c6a2e46b0811e51b6ad72a3e0f0980456789abc';
  const sampleBytes32Hash = `0x${sampleRawHash}`;
  const ownerAddress = '0xf39Fd6e51aad88F6F4c6684b71430c1EE9e032ff';
  const authorizedIssuerAddress = '0x70997970C51812dc3A010C7d01b50e0d17dc79C8';
  const unauthorizedAddress = '0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC';

  // 1. Initialization and Configuration
  await t.test('1. Service initialization with default and custom configs', () => {
    const service = new BlockchainService();
    assert.ok(service.rpcUrl);
    assert.ok(service.contractAddress);
    assert.strictEqual(service.expectedChainId, 31337);
    assert.ok(Array.isArray(service.abi));

    const customService = new BlockchainService({
      rpcUrl: 'http://custom-rpc:8545',
      contractAddress: '0x1234567890123456789012345678901234567890',
      expectedChainId: 1337,
    });
    assert.strictEqual(customService.rpcUrl, 'http://custom-rpc:8545');
    assert.strictEqual(customService.contractAddress, '0x1234567890123456789012345678901234567890');
    assert.strictEqual(customService.expectedChainId, 1337);
  });

  // 2. Hash Normalization and Comparison
  await t.test('2. Hash normalization and cryptographic comparison', () => {
    const service = new BlockchainService();

    // Normalization with and without 0x
    const norm1 = service.normalizeHash(sampleRawHash);
    const norm2 = service.normalizeHash(sampleBytes32Hash);
    const norm3 = service.normalizeHash(sampleRawHash.toUpperCase());

    assert.strictEqual(norm1, sampleRawHash.toLowerCase());
    assert.strictEqual(norm2, sampleRawHash.toLowerCase());
    assert.strictEqual(norm3, sampleRawHash.toLowerCase());

    // Exact comparison
    const matchResult = service.compareCertificateHashes(sampleBytes32Hash, sampleRawHash);
    assert.strictEqual(matchResult.matches, true);
    assert.strictEqual(matchResult.onChainNormalized, sampleRawHash);
    assert.strictEqual(matchResult.dbNormalized, sampleRawHash);

    // Mismatched comparison
    const mismatchResult = service.compareCertificateHashes(
      '0x1111111111111111111111111111111111111111111111111111111111111111',
      sampleRawHash
    );
    assert.strictEqual(mismatchResult.matches, false);

    // Invalid hash format rejection
    assert.throws(
      () => service.normalizeHash('invalid-short-hash'),
      (err) => err.code === 'INVALID_HASH_FORMAT'
    );
    assert.throws(
      () => service.normalizeHash(''),
      (err) => err.code === 'INVALID_HASH'
    );
  });

  // 3. Network Verification
  await t.test('3. Network verification with mock provider', async () => {
    const service = new BlockchainService({ expectedChainId: 31337 });

    const mockValidProvider = {
      getNetwork: async () => ({ chainId: 31337n, name: 'hardhat' }),
    };
    const validResult = await service.verifyNetwork(mockValidProvider);
    assert.strictEqual(validResult.chainId, 31337);

    const mockInvalidProvider = {
      getNetwork: async () => ({ chainId: 1n, name: 'mainnet' }),
    };
    await assert.rejects(
      async () => service.verifyNetwork(mockInvalidProvider),
      (err) => err.code === 'BLOCKCHAIN_NETWORK_MISMATCH'
    );
  });

  // 4. Transaction Receipt Verification
  await t.test('4. Transaction receipt verification', async () => {
    const service = new BlockchainService();
    const validTxHash = '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef';

    // Invalid hash formats
    await assert.rejects(
      async () => service.verifyTransactionReceipt('not-a-hash'),
      (err) => err.code === 'INVALID_TRANSACTION_HASH'
    );

    // Not found receipt
    const mockNotFoundProvider = {
      getTransactionReceipt: async () => null,
    };
    await assert.rejects(
      async () => service.verifyTransactionReceipt(validTxHash, mockNotFoundProvider),
      (err) => err.code === 'TRANSACTION_NOT_FOUND'
    );

    // Reverted transaction (status === 0)
    const mockRevertedProvider = {
      getTransactionReceipt: async () => ({
        hash: validTxHash,
        blockNumber: 42n,
        blockHash: '0xblockhash',
        status: 0,
      }),
    };
    await assert.rejects(
      async () => service.verifyTransactionReceipt(validTxHash, mockRevertedProvider),
      (err) => err.code === 'TRANSACTION_REVERTED'
    );

    // Confirmed transaction (status === 1)
    const mockConfirmedProvider = {
      getTransactionReceipt: async () => ({
        hash: validTxHash,
        blockNumber: 42n,
        blockHash: '0xblockhash',
        from: ownerAddress,
        to: service.contractAddress,
        status: 1,
        confirmations: async () => 2,
      }),
    };
    const receiptResult = await service.verifyTransactionReceipt(validTxHash, mockConfirmedProvider);
    assert.strictEqual(receiptResult.status, 'CONFIRMED');
    assert.strictEqual(receiptResult.blockNumber, 42);
    assert.strictEqual(receiptResult.confirmations, 2);
  });

  // 5. On-Chain Certificate Read-Back
  await t.test('5. On-chain certificate read-back', async () => {
    const service = new BlockchainService();

    const mockContract = {
      getCertificate: async (id) => {
        if (id === sampleCertId) {
          return {
            id: sampleCertId,
            hash: sampleBytes32Hash,
            issuer: authorizedIssuerAddress,
            issuedAt: 1700000000n,
            revokedAt: 0n,
            status: 1, // ISSUED
          };
        }
        return {
          id: '',
          hash: ethers.ZeroHash,
          issuer: ethers.ZeroAddress,
          issuedAt: 0n,
          revokedAt: 0n,
          status: 0, // NOT_FOUND
        };
      },
    };

    // Valid certificate read-back
    const record = await service.getOnChainCertificate(sampleCertId, mockContract);
    assert.strictEqual(record.certificateId, sampleCertId);
    assert.strictEqual(record.certificateHash, sampleBytes32Hash);
    assert.strictEqual(record.issuerWallet, authorizedIssuerAddress);
    assert.strictEqual(record.status, 1);
    assert.strictEqual(record.statusName, 'ISSUED');

    // Not found certificate
    const notFoundRecord = await service.getOnChainCertificate('NON-EXISTENT', mockContract);
    assert.strictEqual(notFoundRecord.status, 0);
    assert.strictEqual(notFoundRecord.statusName, 'NOT_FOUND');
  });

  // 6. Issuer Wallet Verification
  await t.test('6. Issuer wallet verification against contract authorization', async () => {
    const service = new BlockchainService();

    const mockContract = {
      owner: async () => ownerAddress,
      authorizedIssuers: async (addr) => {
        return addr.toLowerCase() === authorizedIssuerAddress.toLowerCase();
      },
    };

    // Owner check
    const ownerCheck = await service.verifyIssuerWallet(ownerAddress, mockContract);
    assert.strictEqual(ownerCheck.isAuthorized, true);
    assert.strictEqual(ownerCheck.role, 'OWNER');

    // Authorized Issuer check
    const issuerCheck = await service.verifyIssuerWallet(authorizedIssuerAddress, mockContract);
    assert.strictEqual(issuerCheck.isAuthorized, true);
    assert.strictEqual(issuerCheck.role, 'AUTHORIZED_ISSUER');

    // Unauthorized Wallet check
    const unauthorizedCheck = await service.verifyIssuerWallet(unauthorizedAddress, mockContract);
    assert.strictEqual(unauthorizedCheck.isAuthorized, false);
    assert.strictEqual(unauthorizedCheck.role, 'UNAUTHORIZED');
  });

  // 7. Combined High-Level Verification
  await t.test('7. Combined high-level issuance verification pipeline', async () => {
    const validTxHash = '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef';

    // Create a mock service overriding internal getters
    const service = new BlockchainService();

    service.verifyNetwork = async () => ({ chainId: 31337, name: 'hardhat' });
    service.verifyTransactionReceipt = async (txHash) => {
      if (txHash === validTxHash) {
        return {
          transactionHash: validTxHash,
          blockNumber: 100,
          blockHash: '0xblock100',
          from: authorizedIssuerAddress,
          to: service.contractAddress,
          status: 'CONFIRMED',
          confirmations: 1,
        };
      }
      throw new Error('Transaction reverted');
    };

    service.getOnChainCertificate = async (certId) => {
      if (certId === sampleCertId) {
        return {
          certificateId: sampleCertId,
          certificateHash: sampleBytes32Hash,
          issuerWallet: authorizedIssuerAddress,
          issuedAt: 1700000000,
          revokedAt: 0,
          status: 1,
          statusName: 'ISSUED',
        };
      }
      if (certId === 'REVOKED-CERT') {
        return {
          certificateId: 'REVOKED-CERT',
          certificateHash: sampleBytes32Hash,
          issuerWallet: authorizedIssuerAddress,
          issuedAt: 1700000000,
          revokedAt: 1700005000,
          status: 2,
          statusName: 'REVOKED',
        };
      }
      return {
        certificateId: '',
        certificateHash: ethers.ZeroHash,
        issuerWallet: ethers.ZeroAddress,
        issuedAt: 0,
        revokedAt: 0,
        status: 0,
        statusName: 'NOT_FOUND',
      };
    };

    service.verifyIssuerWallet = async (wallet) => {
      if (wallet.toLowerCase() === authorizedIssuerAddress.toLowerCase()) {
        return { isAuthorized: true, role: 'AUTHORIZED_ISSUER', ownerAddress };
      }
      return { isAuthorized: false, role: 'UNAUTHORIZED', ownerAddress };
    };

    // Case A: Successful combined verification
    const result = await service.verifyCertificateIssuance({
      transactionHash: validTxHash,
      certificateId: sampleCertId,
      expectedCertificateHash: sampleRawHash,
      allowedIssuerWallet: authorizedIssuerAddress,
    });
    assert.strictEqual(result.verified, true);
    assert.strictEqual(result.transaction.blockNumber, 100);
    assert.strictEqual(result.onChainRecord.certificateId, sampleCertId);
    assert.strictEqual(result.onChainRecord.status, 'ISSUED');

    // Case B: Hash mismatch rejection
    await assert.rejects(
      async () =>
        service.verifyCertificateIssuance({
          transactionHash: validTxHash,
          certificateId: sampleCertId,
          expectedCertificateHash: '0000000000000000000000000000000000000000000000000000000000000000',
        }),
      (err) => err.code === 'CERTIFICATE_HASH_MISMATCH'
    );

    // Case C: Status NOT_FOUND or REVOKED rejection
    await assert.rejects(
      async () =>
        service.verifyCertificateIssuance({
          transactionHash: validTxHash,
          certificateId: 'REVOKED-CERT',
          expectedCertificateHash: sampleRawHash,
        }),
      (err) => err.code === 'CERTIFICATE_STATUS_NOT_ISSUED'
    );

    // Case D: Allowed Issuer Wallet mismatch
    await assert.rejects(
      async () =>
        service.verifyCertificateIssuance({
          transactionHash: validTxHash,
          certificateId: sampleCertId,
          expectedCertificateHash: sampleRawHash,
          allowedIssuerWallet: '0x000000000000000000000000000000000000dEaD',
        }),
      (err) => err.code === 'ISSUER_WALLET_MISMATCH'
    );
  });

  // 8. Certificate Revocation Verification (Phase 10)
  await t.test('8. Full pipeline certificate revocation verification', async () => {
    const service = new BlockchainService();
    const validRevokeTxHash = '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef';

    service.verifyTransactionReceipt = async (txHash) => {
      if (txHash === validRevokeTxHash) {
        return {
          transactionHash: validRevokeTxHash,
          blockNumber: 105,
          blockHash: '0xblock105',
          from: authorizedIssuerAddress,
          to: service.contractAddress,
          status: 'CONFIRMED',
          confirmations: 1,
        };
      }
      throw new Error('Transaction reverted');
    };

    service.getOnChainCertificate = async (certId) => {
      if (certId === 'REVOKED-CERT') {
        return {
          certificateId: 'REVOKED-CERT',
          certificateHash: sampleBytes32Hash,
          issuerWallet: authorizedIssuerAddress,
          issuedAt: 1700000000,
          revokedAt: 1700005000,
          status: 2,
          statusName: 'REVOKED',
        };
      }
      if (certId === sampleCertId) {
        return {
          certificateId: sampleCertId,
          certificateHash: sampleBytes32Hash,
          issuerWallet: authorizedIssuerAddress,
          issuedAt: 1700000000,
          revokedAt: 0,
          status: 1,
          statusName: 'ISSUED',
        };
      }
      return {
        certificateId: '',
        certificateHash: ethers.ZeroHash,
        issuerWallet: ethers.ZeroAddress,
        issuedAt: 0,
        revokedAt: 0,
        status: 0,
        statusName: 'NOT_FOUND',
      };
    };

    service.verifyIssuerWallet = async (wallet) => {
      if (wallet.toLowerCase() === authorizedIssuerAddress.toLowerCase()) {
        return { isAuthorized: true, role: 'AUTHORIZED_ISSUER', ownerAddress };
      }
      return { isAuthorized: false, role: 'UNAUTHORIZED', ownerAddress };
    };

    // Case A: Successful revocation verification
    const revokeResult = await service.verifyCertificateRevocation({
      transactionHash: validRevokeTxHash,
      certificateId: 'REVOKED-CERT',
      allowedIssuerWallet: authorizedIssuerAddress,
    });
    assert.strictEqual(revokeResult.verified, true);
    assert.strictEqual(revokeResult.transaction.blockNumber, 105);
    assert.strictEqual(revokeResult.onChainRecord.certificateId, 'REVOKED-CERT');
    assert.strictEqual(revokeResult.onChainRecord.status, 'REVOKED');
    assert.strictEqual(revokeResult.onChainRecord.revokedAt, 1700005000);

    // Case B: Rejection if on-chain status is not REVOKED (e.g. still ISSUED)
    await assert.rejects(
      async () =>
        service.verifyCertificateRevocation({
          transactionHash: validRevokeTxHash,
          certificateId: sampleCertId,
        }),
      (err) => err.code === 'CERTIFICATE_STATUS_NOT_REVOKED'
    );

    // Case C: Allowed Issuer Wallet mismatch
    await assert.rejects(
      async () =>
        service.verifyCertificateRevocation({
          transactionHash: validRevokeTxHash,
          certificateId: 'REVOKED-CERT',
          allowedIssuerWallet: '0x000000000000000000000000000000000000dEaD',
        }),
      (err) => err.code === 'ISSUER_WALLET_MISMATCH'
    );
  });
});
