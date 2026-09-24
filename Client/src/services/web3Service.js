import { ethers } from 'ethers';
import {
  HARDHAT_CHAIN_ID,
  HARDHAT_CHAIN_ID_HEX,
  HARDHAT_NETWORK_PARAMS,
  CONTRACT_ADDRESS,
  CERTICHAIN_ABI,
} from '../config/blockchain.js';

/**
 * Safely normalize an Ethereum wallet address to lowercase string.
 * Handles strings, objects with .address, null, undefined without throwing exceptions.
 * @param {string | { address?: string } | any} addr
 * @returns {string} Normalized lowercase address or empty string
 */
export const safeNormalizeAddress = (addr) => {
  if (!addr) return '';
  if (typeof addr === 'string') return addr.trim().toLowerCase();
  if (typeof addr === 'object' && addr !== null && typeof addr.address === 'string') {
    return addr.address.trim().toLowerCase();
  }
  return '';
};

/**
 * Safely extract raw address string from a string or wallet connection result object.
 * @param {string | { address?: string } | any} accountOrResult
 * @returns {string} Raw address string or empty string
 */
export const extractAddressString = (accountOrResult) => {
  if (!accountOrResult) return '';
  if (typeof accountOrResult === 'string') return accountOrResult.trim();
  if (typeof accountOrResult === 'object' && accountOrResult !== null && typeof accountOrResult.address === 'string') {
    return accountOrResult.address.trim();
  }
  return '';
};

/**
 * Format and normalize error objects for user-friendly UI display
 * Converts low-level ethers/MetaMask/RPC/JSON-RPC exceptions into standardized
 * application error categories with clean titles, human-readable messages, and recovery instructions.
 */
export const formatWeb3Error = (error) => {
  if (!error) {
    const err = new Error('An unknown Web3 error occurred.');
    err.name = 'Web3Error';
    err.code = 'TRANSACTION_FAILED';
    err.title = 'Transaction Error';
    err.instruction = 'Please verify your network connection and try again.';
    return err;
  }

  // If already normalized Web3Error, return directly
  if (error.name === 'Web3Error' && error.code && error.title) {
    return error;
  }

  const rawMsg = String(
    error.reason ||
    error.info?.error?.message ||
    error.shortMessage ||
    error.message ||
    ''
  );

  const rawCode = error.code || error.info?.error?.code;

  // 1. User rejection / cancellation in MetaMask
  if (
    rawCode === 4001 ||
    rawCode === 'ACTION_REJECTED' ||
    error.info?.error?.code === 4001 ||
    rawMsg.includes('user rejected') ||
    rawMsg.includes('User rejected') ||
    rawMsg.includes('ACTION_REJECTED') ||
    rawMsg.includes('rejected by user')
  ) {
    const err = new Error('Transaction cancelled in MetaMask.');
    err.name = 'Web3Error';
    err.code = 'USER_REJECTED_TRANSACTION';
    err.title = 'Transaction Cancelled';
    err.instruction = 'You can re-initiate the transaction in MetaMask whenever you are ready.';
    return err;
  }

  // 1b. Already Authorized
  if (rawMsg.includes('Already authorized') || rawMsg.includes('CertiChain: Already authorized')) {
    const err = new Error('This issuer wallet is already authorized.');
    err.name = 'Web3Error';
    err.code = 'ALREADY_AUTHORIZED';
    err.title = 'Issuer Already Authorized';
    err.instruction = 'This institutional wallet is already authorized on-chain.';
    return err;
  }

  // 1c. Not Contract Owner / Ownable Unauthorized
  if (
    rawCode === 'NOT_CONTRACT_OWNER' ||
    rawMsg.includes('OwnableUnauthorizedAccount') ||
    rawMsg.includes('caller is not the owner') ||
    rawMsg.includes('not the smart-contract owner')
  ) {
    const err = new Error('This MetaMask account is not the smart-contract owner. Switch to the contract owner account.');
    err.name = 'Web3Error';
    err.code = 'NOT_CONTRACT_OWNER';
    err.title = 'Unauthorized Account';
    err.instruction = 'Switch MetaMask to the smart-contract owner account.';
    return err;
  }

  // 1d. Insufficient funds for gas
  if (
    rawCode === 'INSUFFICIENT_FUNDS' ||
    rawMsg.toLowerCase().includes('insufficient funds') ||
    rawMsg.toLowerCase().includes('exceeds balance')
  ) {
    const err = new Error('The connected wallet does not have enough test ETH to pay gas.');
    err.name = 'Web3Error';
    err.code = 'INSUFFICIENT_FUNDS';
    err.title = 'Insufficient Funds';
    err.instruction = 'Ensure your MetaMask account has sufficient test ETH to cover gas fees.';
    return err;
  }

  // 2. MetaMask not installed / window.ethereum missing
  if (rawCode === 'METAMASK_NOT_FOUND' || rawMsg.includes('MetaMask extension was not detected')) {
    const err = new Error('MetaMask extension was not detected. Please install MetaMask to perform blockchain operations.');
    err.name = 'Web3Error';
    err.code = 'METAMASK_NOT_FOUND';
    err.title = 'MetaMask Not Detected';
    err.instruction = 'Install and enable the MetaMask browser extension, then refresh the page.';
    return err;
  }

  // 3. Network mismatch
  if (rawCode === 'NETWORK_MISMATCH' || rawMsg.includes('network mismatch') || rawMsg.includes('Chain ID')) {
    const err = new Error('MetaMask is connected to the wrong network. Switch to CertiChain Hardhat Local.');
    err.name = 'Web3Error';
    err.code = 'NETWORK_MISMATCH';
    err.title = 'Network Mismatch';
    err.instruction = `Switch your MetaMask active network to Hardhat Local Node (Chain ID ${HARDHAT_CHAIN_ID}, RPC: http://127.0.0.1:8545).`;
    return err;
  }

  // 4. Institutional Wallet Mismatch
  if (rawCode === 'WALLET_MISMATCH' || rawMsg.includes('does not match registered institutional wallet') || rawMsg.includes('institutional issuer address')) {
    const err = new Error("The connected wallet does not match this institution's registered issuer wallet.");
    err.name = 'Web3Error';
    err.code = 'WALLET_MISMATCH';
    err.title = 'Institutional Wallet Mismatch';
    err.instruction = 'Switch accounts in MetaMask to match the authorized issuer wallet configured in the Institutional Registry.';
    return err;
  }

  // 5. Blockchain Node Offline / RPC Unreachable / "Failed to fetch" / "could not coalesce error"
  if (
    rawMsg.includes('Failed to fetch') ||
    rawMsg.includes('could not coalesce error') ||
    rawMsg.includes('fetch failed') ||
    rawMsg.includes('ECONNREFUSED') ||
    rawMsg.includes('ETIMEDOUT') ||
    rawMsg.includes('net::ERR_CONNECTION_REFUSED') ||
    rawMsg.includes('connection error') ||
    rawMsg.includes('could not connect') ||
    rawCode === 'SERVER_ERROR' ||
    rawCode === 'NETWORK_ERROR' ||
    rawCode === 'UNKNOWN_ERROR' ||
    (rawCode === -32603 && (rawMsg.includes('Internal JSON-RPC error') || rawMsg.includes('fetch') || rawMsg.includes('chrome-extension')))
  ) {
    const err = new Error('CertiChain could not connect to the local blockchain network. Please start the Hardhat node and make sure MetaMask is connected to the CertiChain network.');
    err.name = 'Web3Error';
    err.code = 'BLOCKCHAIN_NODE_UNAVAILABLE';
    err.title = 'Blockchain Network Offline';
    err.instruction = 'Ensure the local Hardhat node is running (npx hardhat node) and listening on port 8545.';
    return err;
  }

  // 6. Smart Contract Unavailable / BAD_DATA / decode errors / stale contract address
  if (
    rawCode === 'BAD_DATA' ||
    rawMsg.includes('could not decode result data') ||
    rawMsg.includes('BAD_DATA') ||
    rawMsg.includes('missing contract code') ||
    rawMsg.includes('missing revert data') ||
    rawMsg.includes('UNCONFIGURED_NAME') ||
    (rawCode === 'CALL_EXCEPTION' && (error.data === '0x' || !error.data || rawMsg.includes('value="0x"')))
  ) {
    const err = new Error('The configured CertiChain smart contract could not be found on the current network. The blockchain may have been restarted or the contract address may have changed.');
    err.name = 'Web3Error';
    err.code = 'CONTRACT_UNAVAILABLE';
    err.title = 'Smart Contract Unavailable';
    err.instruction = 'Deploy the CertiChain smart contract to the active blockchain or verify that the contract address is up to date.';
    return err;
  }

  // 7. Certificate Not Found on Chain
  if (
    rawCode === 'CERTIFICATE_NOT_FOUND_ON_CHAIN' ||
    rawMsg.includes('not found on chain') ||
    rawMsg.includes('not registered on the blockchain')
  ) {
    const err = new Error('This certificate is not registered on the currently connected CertiChain blockchain. The blockchain may have been reset or redeployed.');
    err.name = 'Web3Error';
    err.code = 'CERTIFICATE_NOT_FOUND_ON_CHAIN';
    err.title = 'Certificate Not Found On Chain';
    err.instruction = 'Verify that the certificate was issued on this ledger instance, or re-issue it if the local network was reset.';
    return err;
  }

  // 8. Contract Custom Reverts & Specific Business Logic Errors
  if (rawMsg.includes('Caller is not an authorized issuer')) {
    const err = new Error('The connected MetaMask account is not authorized as an institutional certificate issuer on this contract.');
    err.name = 'Web3Error';
    err.code = 'UNAUTHORIZED_ISSUER_WALLET';
    err.title = 'Unauthorized Issuer Account';
    err.instruction = 'Ensure your institution administrator has authorized your wallet address as an issuer on this contract.';
    return err;
  }

  if (rawMsg.includes('Certificate already exists')) {
    const err = new Error('This certificate ID has already been registered on the blockchain.');
    err.name = 'Web3Error';
    err.code = 'CERTIFICATE_ALREADY_ON_CHAIN';
    err.title = 'Certificate Already Registered';
    err.instruction = 'Check the public verification registry to view the existing on-chain certificate record.';
    return err;
  }

  if (rawMsg.includes('Certificate is not active/issued')) {
    const err = new Error('This certificate is not in active/issued status on the blockchain and cannot be revoked.');
    err.name = 'Web3Error';
    err.code = 'CERTIFICATE_NOT_ISSUED';
    err.title = 'Certificate Ineligible for Revocation';
    err.instruction = 'Only active, previously issued certificates can be revoked on the blockchain ledger.';
    return err;
  }

  if (rawMsg.includes('Certificate ID cannot be empty')) {
    const err = new Error('Certificate identifier cannot be empty.');
    err.name = 'Web3Error';
    err.code = 'INVALID_CERTIFICATE_ID';
    err.title = 'Invalid Certificate Identifier';
    err.instruction = 'Provide a valid CertiChain certificate ID.';
    return err;
  }

  // 9. On-Chain Verification Failed
  if (rawCode === 'ONCHAIN_VERIFICATION_FAILED' || rawMsg.includes('could not verify the expected certificate state')) {
    const err = new Error('The blockchain transaction was confirmed, but CertiChain could not verify the expected certificate state.');
    err.name = 'Web3Error';
    err.code = 'ONCHAIN_VERIFICATION_FAILED';
    err.title = 'On-Chain Verification Failed';
    err.instruction = 'Verify that the smart contract state reflects the transaction on the ledger.';
    return err;
  }

  // 10. Backend Sync Failed
  if (rawCode === 'BACKEND_SYNC_FAILED' || rawMsg.includes('final CertiChain synchronization could not be completed')) {
    const err = new Error('The blockchain transaction was confirmed, but final CertiChain synchronization could not be completed.');
    err.name = 'Web3Error';
    err.code = 'BACKEND_SYNC_FAILED';
    err.title = 'Backend State Sync Failed';
    err.instruction = 'The transaction was mined on the ledger. Click "Sync Blockchain State" to retry synchronization without creating another transaction.';
    return err;
  }

  // 11. Generic Transaction / Revert Fallback
  console.error('[Web3 Technical Error]:', error);
  const fallbackErr = new Error('Blockchain transaction failed. Please try again.');
  fallbackErr.name = 'Web3Error';
  fallbackErr.code = 'TRANSACTION_FAILED';
  fallbackErr.title = 'Transaction Failed';
  fallbackErr.instruction = 'Please check your MetaMask account balance, gas limits, and network connection, then try again.';
  fallbackErr.details = error;
  return fallbackErr;
};

export const web3Service = {
  /**
   * Check if MetaMask extension is present in browser environment
   */
  isMetaMaskAvailable() {
    return typeof window !== 'undefined' && Boolean(window.ethereum);
  },

  /**
   * Ensure MetaMask is available; throw structured error otherwise
   */
  ensureMetaMask() {
    if (!this.isMetaMaskAvailable()) {
      const error = new Error(
        'MetaMask extension was not detected. Please install MetaMask to perform blockchain registration.'
      );
      error.code = 'METAMASK_NOT_FOUND';
      throw error;
    }
  },

  /**
   * Connect to MetaMask wallet and request account authorization
   * @returns {Promise<{ provider: ethers.BrowserProvider, signer: ethers.JsonRpcSigner, address: string, chainId: number }>}
   */
  async connectWallet() {
    this.ensureMetaMask();

    try {
      // Request user account authorization
      await window.ethereum.request({ method: 'eth_requestAccounts' });

      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      const address = await signer.getAddress();
      const network = await provider.getNetwork();
      const chainId = Number(network.chainId);

      return {
        provider,
        signer,
        address: ethers.getAddress(address),
        chainId,
      };
    } catch (err) {
      throw formatWeb3Error(err);
    }
  },

  /**
   * Get currently active account in MetaMask without popping prompt if already connected
   * @returns {Promise<string | null>}
   */
  async getConnectedAccount() {
    if (!this.isMetaMaskAvailable()) return null;
    try {
      const accounts = await window.ethereum.request({ method: 'eth_accounts' });
      return accounts && accounts.length > 0 ? ethers.getAddress(accounts[0]) : null;
    } catch {
      return null;
    }
  },

  /**
   * Validate that connected network is Hardhat local node (chainId: 31337)
   * @param {ethers.BrowserProvider} provider
   * @returns {Promise<boolean>}
   */
  async validateNetwork(provider) {
    const network = await provider.getNetwork();
    const chainId = Number(network.chainId);
    return chainId === HARDHAT_CHAIN_ID;
  },

  /**
   * Attempt to switch to or add the Hardhat Local Node (chainId: 31337)
   */
  async switchOrAddHardhatNetwork() {
    this.ensureMetaMask();

    try {
      await window.ethereum.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId: HARDHAT_CHAIN_ID_HEX }],
      });
    } catch (switchError) {
      // Error code 4902 indicates that the chain has not been added to MetaMask
      if (switchError.code === 4902 || switchError.info?.error?.code === 4902) {
        try {
          await window.ethereum.request({
            method: 'wallet_addEthereumChain',
            params: [HARDHAT_NETWORK_PARAMS],
          });
        } catch (addError) {
          throw formatWeb3Error(addError);
        }
      } else {
        throw formatWeb3Error(switchError);
      }
    }
  },

  /**
   * Ensure the connected provider is on Hardhat local node; auto-switch if needed
   * @param {ethers.BrowserProvider} provider
   */
  async ensureCorrectNetwork(provider) {
    const isCorrect = await this.validateNetwork(provider);
    if (!isCorrect) {
      // Try switching
      await this.switchOrAddHardhatNetwork();
      // Re-verify after switch attempt
      const updatedNetwork = await provider.getNetwork();
      if (Number(updatedNetwork.chainId) !== HARDHAT_CHAIN_ID) {
        const error = new Error(
          `Connected network mismatch. Expected Hardhat Local Node (Chain ID ${HARDHAT_CHAIN_ID}), but found Chain ID ${Number(
            updatedNetwork.chainId
          )}.`
        );
        error.code = 'NETWORK_MISMATCH';
        throw error;
      }
    }
  },

  /**
   * Initialize a Contract instance with signer or provider
   * @param {ethers.Signer | ethers.Provider} signerOrProvider
   * @returns {ethers.Contract}
   */
  getContract(signerOrProvider) {
    return new ethers.Contract(CONTRACT_ADDRESS, CERTICHAIN_ABI, signerOrProvider);
  },

  /**
   * Format and validate authoritative SHA-256 hash into bytes32 hex string
   * Input from DB: 64 lowercase hex characters without '0x' (e.g., "6637...")
   * Output for Contract: '0x' + 64 hex characters (32 bytes)
   * @param {string} rawHash
   * @returns {string} Formatted bytes32 hex string
   */
  formatCertificateHash(rawHash) {
    if (!rawHash || typeof rawHash !== 'string') {
      const error = new Error('Certificate hash must be a non-empty string.');
      error.code = 'INVALID_CERTIFICATE_HASH';
      throw error;
    }

    const cleanHash = rawHash.startsWith('0x') ? rawHash.slice(2) : rawHash;

    if (!/^[0-9a-fA-F]{64}$/.test(cleanHash)) {
      const error = new Error(
        `Invalid certificate hash: Expected 64 hexadecimal characters (32 bytes SHA-256 digest), received length ${cleanHash.length}.`
      );
      error.code = 'INVALID_CERTIFICATE_HASH';
      throw error;
    }

    return `0x${cleanHash.toLowerCase()}`;
  },

  /**
   * Execute certificate issuance on-chain via MetaMask
   * @param {string} certificateId Human-readable ID (e.g. CERT-2026-000001)
   * @param {string} rawCertificateHash 64-character SHA-256 hex digest
   * @returns {Promise<{ transactionHash: string, blockNumber: number, blockHash: string, from: string, to: string, status: string, confirmations: number }>}
   */
  async issueCertificate(certificateId, rawCertificateHash) {
    const correlationId = `web3-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificateId}] START issueCertificate()`, {
      certificateId,
      rawCertificateHash,
      contractAddress: CONTRACT_ADDRESS,
      chainId: HARDHAT_CHAIN_ID,
    });

    if (!certificateId || typeof certificateId !== 'string' || !certificateId.trim()) {
      const error = new Error('A valid, non-empty certificate ID is required.');
      error.code = 'INVALID_CERTIFICATE_ID';
      console.error(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificateId}] FAILURE - Invalid certificate ID`);
      throw error;
    }

    const formattedHash = this.formatCertificateHash(rawCertificateHash);

    // 1. Connect wallet & verify network
    const { provider, signer, address } = await this.connectWallet();
    await this.ensureCorrectNetwork(provider);

    console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificateId}] Wallet connected & network verified`, {
      signerAddress: address,
      contractAddress: CONTRACT_ADDRESS,
      formattedHash,
    });

    // 2. Initialize contract
    const contract = this.getContract(signer);

    let tx;
    try {
      // 3. Send transaction
      console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificateId}] START transaction submission via MetaMask...`);
      tx = await contract.issueCertificate(certificateId.trim(), formattedHash);
      console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificateId}][TX:${tx.hash}] SUCCESS - Transaction submitted to mempool, returned hash:`, tx.hash);

      // 4. Wait for 1 confirmation
      console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificateId}][TX:${tx.hash}] START tx.wait(1)...`);
      const receipt = await tx.wait(1);
      console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificateId}][TX:${tx.hash}] tx.wait(1) RESOLVED successfully:`, {
        receiptStatus: receipt?.status,
        receiptBlockNumber: Number(receipt?.blockNumber),
        receiptBlockHash: receipt?.blockHash,
        receiptFrom: receipt?.from,
        receiptTo: receipt?.to,
      });

      if (!receipt || receipt.status === 0) {
        const error = new Error('Transaction execution was reverted on the blockchain.');
        error.code = 'TRANSACTION_REVERTED';
        console.error(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificateId}][TX:${tx.hash}] FAILURE - receipt.status is 0 / reverted`);
        throw error;
      }

      const confirmations = typeof receipt.confirmations === 'function' ? await receipt.confirmations() : 1;
      console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificateId}][TX:${tx.hash}] SUCCESS - Receipt confirmed with confirmations:`, confirmations);

      return {
        transactionHash: receipt.hash || tx.hash,
        blockNumber: Number(receipt.blockNumber),
        blockHash: receipt.blockHash,
        from: receipt.from || address,
        to: receipt.to || CONTRACT_ADDRESS,
        status: receipt.status === 1 ? 'CONFIRMED' : 'FAILED',
        confirmations,
      };
    } catch (err) {
      console.error(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificateId}][TX:${tx?.hash || 'NONE'}] FAILURE in issueCertificate() / tx.wait:`, {
        errorMessage: err.message,
        errorCode: err.code,
        errorReason: err.reason,
        txHash: tx?.hash,
      });
      throw formatWeb3Error(err);
    }
  },

  /**
   * Execute certificate revocation on-chain via MetaMask
   * @param {string} certificateId Human-readable ID (e.g. CERT-2026-000001)
   * @returns {Promise<{ transactionHash: string, blockNumber: number, blockHash: string, from: string, to: string, status: string, confirmations: number }>}
   */
  async revokeCertificate(certificateId) {
    const correlationId = `web3-revoke-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificateId}] START revokeCertificate()`, {
      certificateId,
      contractAddress: CONTRACT_ADDRESS,
      chainId: HARDHAT_CHAIN_ID,
    });

    if (!certificateId || typeof certificateId !== 'string' || !certificateId.trim()) {
      const error = new Error('A valid, non-empty certificate ID is required for revocation.');
      error.code = 'INVALID_CERTIFICATE_ID';
      console.error(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificateId}] FAILURE - Invalid certificate ID`);
      throw error;
    }

    // 1. Connect wallet & verify network
    const { provider, signer, address } = await this.connectWallet();
    await this.ensureCorrectNetwork(provider);

    console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificateId}] Wallet connected & network verified for revocation`, {
      signerAddress: address,
      contractAddress: CONTRACT_ADDRESS,
    });

    // 2. Initialize contract
    const contract = this.getContract(signer);

    let tx;
    try {
      // 3. Send revocation transaction
      console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificateId}] START revocation transaction submission via MetaMask...`);
      tx = await contract.revokeCertificate(certificateId.trim());
      console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificateId}][TX:${tx.hash}] SUCCESS - Revocation transaction submitted to mempool, returned hash:`, tx.hash);

      // 4. Wait for 1 confirmation
      console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificateId}][TX:${tx.hash}] START tx.wait(1)...`);
      const receipt = await tx.wait(1);
      console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificateId}][TX:${tx.hash}] tx.wait(1) RESOLVED successfully:`, {
        receiptStatus: receipt?.status,
        receiptBlockNumber: Number(receipt?.blockNumber),
        receiptBlockHash: receipt?.blockHash,
        receiptFrom: receipt?.from,
        receiptTo: receipt?.to,
      });

      if (!receipt || receipt.status === 0) {
        const error = new Error('Revocation transaction execution was reverted on the blockchain.');
        error.code = 'TRANSACTION_REVERTED';
        console.error(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificateId}][TX:${tx.hash}] FAILURE - receipt.status is 0 / reverted`);
        throw error;
      }

      const confirmations = typeof receipt.confirmations === 'function' ? await receipt.confirmations() : 1;
      console.log(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificateId}][TX:${tx.hash}] SUCCESS - Revocation receipt confirmed with confirmations:`, confirmations);

      return {
        transactionHash: receipt.hash || tx.hash,
        blockNumber: Number(receipt.blockNumber),
        blockHash: receipt.blockHash,
        from: receipt.from || address,
        to: receipt.to || CONTRACT_ADDRESS,
        status: receipt.status === 1 ? 'CONFIRMED' : 'FAILED',
        confirmations,
      };
    } catch (err) {
      console.error(`[DIAGNOSTIC][CID:${correlationId}][CERT:${certificateId}][TX:${tx?.hash || 'NONE'}] FAILURE in revokeCertificate() / tx.wait:`, {
        errorMessage: err.message,
        errorCode: err.code,
        errorReason: err.reason,
        txHash: tx?.hash,
      });
      throw formatWeb3Error(err);
    }
  },

  /**
   * Read-back certificate record from smart contract (read-only)
   * @param {string} certificateId
   * @param {ethers.Provider} [customProvider]
   */
  async getCertificateRecord(certificateId, customProvider = null) {
    try {
      const provider =
        customProvider ||
        (this.isMetaMaskAvailable()
          ? new ethers.BrowserProvider(window.ethereum)
          : new ethers.JsonRpcProvider(HARDHAT_NETWORK_PARAMS.rpcUrls[0]));

      const contract = this.getContract(provider);
      const record = await contract.getCertificate(certificateId.trim());

      return {
        certificateId: record.id || record[0],
        certificateHash: record.hash || record[1],
        issuerWallet: record.issuer || record[2],
        issuedAt: Number(record.issuedAt || record[3]),
        revokedAt: Number(record.revokedAt || record[4]),
        status: Number(record.status || record[5]), // 0: NOT_FOUND, 1: ISSUED, 2: REVOKED
      };
    } catch (err) {
      throw formatWeb3Error(err);
    }
  },

  /**
   * Check if Hardhat local RPC is reachable
   * @returns {Promise<boolean>}
   */
  async checkRpcAvailability() {
    try {
      const provider = new ethers.JsonRpcProvider(HARDHAT_NETWORK_PARAMS.rpcUrls[0]);
      await provider.getBlockNumber();
      return true;
    } catch {
      return false;
    }
  },

  /**
   * Verify institutional wallet against connected MetaMask account and network
   * Returns one of:
   * 'NOT_CONFIGURED' | 'WALLET_MISMATCH' | 'VERIFIED' | 'VERIFICATION_UNAVAILABLE' | 'NETWORK_MISMATCH'
   * @param {string} configuredWalletAddress
   * @returns {Promise<{ status: string, connectedAddress: string|null, chainId: number|null, rpcAvailable: boolean, message: string }>}
   */
  async getInstitutionalWalletVerificationStatus(configuredWalletAddress) {
    if (!configuredWalletAddress || !ethers.isAddress(configuredWalletAddress.trim())) {
      return {
        status: 'NOT_CONFIGURED',
        connectedAddress: null,
        chainId: null,
        rpcAvailable: false,
        message: 'No authorized issuer wallet configured for this institution in registry.',
      };
    }

    const expected = ethers.getAddress(configuredWalletAddress.trim());

    if (!this.isMetaMaskAvailable()) {
      return {
        status: 'VERIFICATION_UNAVAILABLE',
        connectedAddress: null,
        chainId: null,
        rpcAvailable: false,
        message: 'MetaMask extension is not detected in browser.',
      };
    }

    try {
      const connectedAccount = await this.getConnectedAccount();
      if (!connectedAccount) {
        return {
          status: 'VERIFICATION_UNAVAILABLE',
          connectedAddress: null,
          chainId: null,
          rpcAvailable: false,
          message: 'MetaMask wallet is not connected.',
        };
      }

      const provider = new ethers.BrowserProvider(window.ethereum);
      const network = await provider.getNetwork();
      const chainId = Number(network.chainId);

      if (chainId !== HARDHAT_CHAIN_ID) {
        return {
          status: 'NETWORK_MISMATCH',
          connectedAddress: connectedAccount,
          chainId,
          rpcAvailable: false,
          message: `Connected to Chain ID ${chainId}. Expected Hardhat Local Node (${HARDHAT_CHAIN_ID}).`,
        };
      }

      if (safeNormalizeAddress(connectedAccount) !== safeNormalizeAddress(expected)) {
        const authInfo = await this.checkIsAuthorizedIssuer(expected, provider).catch(() => ({ isAuthorized: false, owner: '' }));
        return {
          status: 'WALLET_MISMATCH',
          connectedAddress: connectedAccount,
          contractOwner: authInfo.owner,
          isContractOwner: safeNormalizeAddress(connectedAccount) === safeNormalizeAddress(authInfo.owner),
          isAuthorizedIssuer: Boolean(authInfo.isAuthorized),
          chainId,
          rpcAvailable: true,
          message: `Connected MetaMask account (${connectedAccount.slice(0, 6)}...${connectedAccount.slice(-4)}) does not match registered institutional wallet (${expected.slice(0, 6)}...${expected.slice(-4)}).`,
        };
      }

      // Check if node/RPC is reachable
      const rpcOk = await this.checkRpcAvailability().catch(() => false);
      if (!rpcOk) {
        return {
          status: 'VERIFICATION_UNAVAILABLE',
          connectedAddress: connectedAccount,
          chainId,
          rpcAvailable: false,
          contractAvailable: false,
          message: 'Hardhat local blockchain node is unreachable.',
        };
      }

      // Check if CertiChain contract is reachable
      let contractOk = false;
      try {
        const code = await provider.getCode(CONTRACT_ADDRESS);
        if (code && code !== '0x') {
          contractOk = true;
        }
      } catch {
        contractOk = false;
      }

      if (!contractOk) {
        return {
          status: 'VERIFICATION_UNAVAILABLE',
          connectedAddress: connectedAccount,
          chainId,
          rpcAvailable: true,
          contractAvailable: false,
          message: 'CertiChain smart contract is not reachable at configured contract address.',
        };
      }

      // Check on-chain authorized issuer status and contract owner
      const authInfo = await this.checkIsAuthorizedIssuer(expected, provider);
      const isContractOwner = safeNormalizeAddress(connectedAccount) === safeNormalizeAddress(authInfo.owner);

      if (!authInfo.isAuthorized) {
        return {
          status: 'UNAUTHORIZED_ISSUER',
          connectedAddress: connectedAccount,
          contractOwner: authInfo.owner,
          isContractOwner,
          chainId,
          rpcAvailable: true,
          contractAvailable: true,
          isAuthorizedIssuer: false,
          message: `Connected wallet matches registered institutional wallet, but is NOT authorized on the smart contract. Please contact the Platform Administrator to authorize this wallet on-chain.`,
        };
      }

      return {
        status: 'VERIFIED',
        connectedAddress: connectedAccount,
        contractOwner: authInfo.owner,
        isContractOwner,
        chainId,
        rpcAvailable: true,
        contractAvailable: true,
        isAuthorizedIssuer: true,
        message: 'Connected MetaMask account matches registered institutional issuer wallet and is authorized on the smart contract.',
      };
    } catch (err) {
      return {
        status: 'VERIFICATION_UNAVAILABLE',
        connectedAddress: null,
        contractOwner: '',
        isContractOwner: false,
        chainId: null,
        rpcAvailable: false,
        contractAvailable: false,
        message: err.message || 'Verification unavailable.',
      };
    }
  },

  /**
   * Fetch the current smart contract owner directly from the blockchain
   * @param {ethers.Provider} [customProvider]
   * @returns {Promise<string>}
   */
  async getContractOwner(customProvider = null) {
    try {
      const provider =
        customProvider ||
        (this.isMetaMaskAvailable()
          ? new ethers.BrowserProvider(window.ethereum)
          : new ethers.JsonRpcProvider(HARDHAT_NETWORK_PARAMS.rpcUrls[0]));
      const contract = this.getContract(provider);
      const owner = await contract.owner();
      return owner ? ethers.getAddress(owner) : '';
    } catch (err) {
      console.error('Error fetching contract owner on-chain:', err);
      return '';
    }
  },

  /**
   * Check if a wallet address is authorized as an issuer on the deployed smart contract
   * @param {string} walletAddress
   * @param {ethers.Provider} [customProvider]
   * @returns {Promise<{ isAuthorized: boolean, owner: string, isOwner: boolean }>}
   */
  async checkIsAuthorizedIssuer(walletAddress, customProvider = null) {
    if (!walletAddress || !ethers.isAddress(walletAddress.trim())) {
      return { isAuthorized: false, owner: '', isOwner: false };
    }
    const cleanAddress = ethers.getAddress(walletAddress.trim());
    try {
      const provider =
        customProvider ||
        (this.isMetaMaskAvailable()
          ? new ethers.BrowserProvider(window.ethereum)
          : new ethers.JsonRpcProvider(HARDHAT_NETWORK_PARAMS.rpcUrls[0]));

      const contract = this.getContract(provider);
      const [isAuthorized, contractOwner] = await Promise.all([
        contract.authorizedIssuers(cleanAddress).catch(() => false),
        contract.owner().catch(() => ''),
      ]);

      const checksummedOwner = contractOwner ? ethers.getAddress(contractOwner) : '';
      const isOwner = safeNormalizeAddress(checksummedOwner) === safeNormalizeAddress(cleanAddress);
      return {
        isAuthorized: Boolean(isAuthorized),
        owner: checksummedOwner,
        isOwner,
      };
    } catch (err) {
      console.error('Error checking isAuthorizedIssuer on-chain:', err);
      return { isAuthorized: false, owner: '', isOwner: false };
    }
  },

  /**
   * Authorize an institution issuer wallet on-chain (Contract Owner / Platform Admin only)
   * @param {string} issuerAddress
   * @returns {Promise<{ transactionHash: string, blockNumber: number, issuerAddress: string, isAuthorized: boolean }>}
   */
  async authorizeIssuerOnChain(issuerAddress) {
    if (!issuerAddress || !ethers.isAddress(issuerAddress.trim())) {
      const error = new Error('A valid Ethereum wallet address is required.');
      error.code = 'INVALID_WALLET_ADDRESS';
      throw error;
    }
    const cleanAddress = ethers.getAddress(issuerAddress.trim());
    const { provider, signer, address } = await this.connectWallet();
    await this.ensureCorrectNetwork(provider);

    const contract = this.getContract(signer);
    const contractOwner = await contract.owner();
    const cleanOwner = ethers.getAddress(contractOwner);
    const cleanSigner = ethers.getAddress(address);

    if (safeNormalizeAddress(cleanSigner) !== safeNormalizeAddress(cleanOwner)) {
      const error = new Error(
        `Wrong Wallet for Platform Authorization. Authorization must be performed using the CertiChain smart-contract owner wallet (${cleanOwner.slice(0, 6)}...${cleanOwner.slice(-4)}). Your connected wallet is ${cleanSigner.slice(0, 6)}...${cleanSigner.slice(-4)}. Switch to the contract owner account in MetaMask and click Connect & Verify again.`
      );
      error.code = 'NOT_CONTRACT_OWNER';
      error.connectedWallet = cleanSigner;
      error.requiredOwner = cleanOwner;
      throw error;
    }

    // Pre-flight check: if already authorized on-chain, do NOT send another transaction
    const alreadyAuthorized = await contract.authorizedIssuers(cleanAddress);
    if (alreadyAuthorized) {
      return {
        alreadyAuthorized: true,
        transactionHash: null,
        blockNumber: null,
        issuerAddress: cleanAddress,
        isAuthorized: true,
        message: 'This institutional wallet is already authorized on-chain.',
      };
    }

    let tx;
    try {
      tx = await contract.authorizeIssuer(cleanAddress);
    } catch (err) {
      const raw = String(err.reason || err.message || '');
      if (raw.includes('Already authorized')) {
        return {
          alreadyAuthorized: true,
          transactionHash: null,
          blockNumber: null,
          issuerAddress: cleanAddress,
          isAuthorized: true,
          message: 'This institutional wallet is already authorized on-chain.',
        };
      }
      throw formatWeb3Error(err);
    }

    const receipt = await tx.wait(1);

    // Re-verify on-chain state with small controlled retry to guarantee block state propagation
    let isNowAuthorized = false;
    for (let attempt = 0; attempt < 3; attempt++) {
      isNowAuthorized = await contract.authorizedIssuers(cleanAddress);
      if (isNowAuthorized) break;
      await new Promise((resolve) => setTimeout(resolve, 350));
    }

    if (!isNowAuthorized) {
      const error = new Error('The blockchain transaction succeeded, but the issuer authorization could not be verified on the ledger.');
      error.code = 'AUTHORIZATION_UNVERIFIED';
      throw error;
    }

    return {
      alreadyAuthorized: false,
      transactionHash: receipt.hash || tx.hash,
      blockNumber: Number(receipt.blockNumber),
      issuerAddress: cleanAddress,
      isAuthorized: true,
    };
  },

  /**
   * Listen for MetaMask account changes
   * @param {(accounts: string[]) => void} callback
   * @returns {() => void} unsubscribe function
   */
  onAccountsChanged(callback) {
    if (typeof window !== 'undefined' && window.ethereum?.on) {
      window.ethereum.on('accountsChanged', callback);
      return () => {
        window.ethereum?.removeListener?.('accountsChanged', callback);
      };
    }
    return () => {};
  },

  /**
   * Listen for MetaMask chain/network changes
   * @param {(chainIdHex: string) => void} callback
   * @returns {() => void} unsubscribe function
   */
  onChainChanged(callback) {
    if (typeof window !== 'undefined' && window.ethereum?.on) {
      window.ethereum.on('chainChanged', callback);
      return () => {
        window.ethereum?.removeListener?.('chainChanged', callback);
      };
    }
    return () => {};
  },
};
