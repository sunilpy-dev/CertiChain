import { ethers } from 'ethers';
import { BLOCKCHAIN_CONFIG, CERTICHAIN_ABI } from '../config/blockchain';

export const web3Service = {
  /**
   * Check if MetaMask (or any EIP-1193 compatible injected provider) is available
   */
  isMetaMaskInstalled() {
    return typeof window !== 'undefined' && Boolean(window.ethereum);
  },

  /**
   * Get Ethers BrowserProvider wrapper around window.ethereum
   */
  getProvider() {
    if (!this.isMetaMaskInstalled()) {
      throw new Error('MetaMask is not installed. Please install MetaMask to interact with the blockchain.');
    }
    return new ethers.BrowserProvider(window.ethereum);
  },

  /**
   * Connect MetaMask wallet account
   */
  async connectWallet() {
    if (!this.isMetaMaskInstalled()) {
      throw new Error('MetaMask is not detected. Please install the MetaMask extension.');
    }

    // Request account authorization
    const accounts = await window.ethereum.request({
      method: 'eth_requestAccounts',
    });

    if (!accounts || accounts.length === 0) {
      throw new Error('No Ethereum accounts authorized. Please unlock MetaMask and connect an account.');
    }

    // Verify and switch to Hardhat Local network (31337)
    await this.checkAndSwitchNetwork();

    const provider = this.getProvider();
    const signer = await provider.getSigner();
    const address = await signer.getAddress();
    const network = await provider.getNetwork();

    return {
      address,
      chainId: Number(network.chainId),
      signer,
    };
  },

  /**
   * Get currently connected account without prompting popup
   */
  async getConnectedAccount() {
    if (!this.isMetaMaskInstalled()) return null;
    try {
      const accounts = await window.ethereum.request({
        method: 'eth_accounts',
      });
      return accounts && accounts.length > 0 ? accounts[0] : null;
    } catch {
      return null;
    }
  },

  /**
   * Get current chain ID
   */
  async getCurrentChainId() {
    if (!this.isMetaMaskInstalled()) return null;
    try {
      const chainIdHex = await window.ethereum.request({
        method: 'eth_chainId',
      });
      return parseInt(chainIdHex, 16);
    } catch {
      return null;
    }
  },

  /**
   * Check if network matches Hardhat Localhost (Chain ID 31337) and prompt switch if needed
   */
  async checkAndSwitchNetwork() {
    if (!this.isMetaMaskInstalled()) return false;

    const currentChainIdHex = await window.ethereum.request({
      method: 'eth_chainId',
    });

    if (currentChainIdHex === BLOCKCHAIN_CONFIG.chainIdHex || parseInt(currentChainIdHex, 16) === BLOCKCHAIN_CONFIG.chainId) {
      return true;
    }

    try {
      await window.ethereum.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId: BLOCKCHAIN_CONFIG.chainIdHex }],
      });
      return true;
    } catch (switchError) {
      // Error 4902 means the chain has not been added to MetaMask
      if (switchError.code === 4902) {
        try {
          await window.ethereum.request({
            method: 'wallet_addEthereumChain',
            params: [
              {
                chainId: BLOCKCHAIN_CONFIG.chainIdHex,
                chainName: BLOCKCHAIN_CONFIG.chainName,
                rpcUrls: [BLOCKCHAIN_CONFIG.rpcUrl],
                nativeCurrency: {
                  name: 'Ethereum',
                  symbol: 'ETH',
                  decimals: 18,
                },
              },
            ],
          });
          return true;
        } catch (addError) {
          throw new Error(`Failed to add Hardhat Local network (Chain ID 31337) to MetaMask: ${addError.message}`);
        }
      }
      throw new Error(
        `Please switch MetaMask network to Hardhat Local (Chain ID 31337). Current Chain ID: ${parseInt(currentChainIdHex, 16)}`
      );
    }
  },

  /**
   * Execute issueCertificate on the deployed CertiChain smart contract
   * @param {string} certificateId (e.g. CERT-2026-000001)
   * @param {string} rawSha256Hash 64-char hexadecimal hash string
   * @param {function} onProgress callback for status messages
   */
  async issueCertificateOnChain(certificateId, rawSha256Hash, onProgress = () => {}) {
    if (!certificateId || typeof certificateId !== 'string') {
      throw new Error('Valid Certificate ID is required for blockchain registration.');
    }

    // 1. Clean and validate SHA-256 hash
    const cleanHash = rawSha256Hash ? rawSha256Hash.replace(/^0x/i, '').toLowerCase().trim() : '';
    if (!/^[0-9a-f]{64}$/.test(cleanHash)) {
      throw new Error(`Invalid certificate SHA-256 hash. Expected 64 hexadecimal characters, received '${rawSha256Hash}'.`);
    }
    const bytes32Hash = `0x${cleanHash}`;

    // 2. Connect provider and ensure correct network
    onProgress('Connecting to MetaMask wallet...');
    const isNetworkOk = await this.checkAndSwitchNetwork();
    if (!isNetworkOk) {
      throw new Error('Network verification failed. Please connect to Hardhat Local (Chain ID 31337).');
    }

    const provider = this.getProvider();
    const signer = await provider.getSigner();
    const walletAddress = await signer.getAddress();

    // 3. Create contract instance with signer
    const contract = new ethers.Contract(
      BLOCKCHAIN_CONFIG.contractAddress,
      CERTICHAIN_ABI,
      signer
    );

    // 4. Prompt MetaMask transaction signature
    onProgress('Waiting for signature in MetaMask...');
    let tx;
    try {
      tx = await contract.issueCertificate(certificateId, bytes32Hash);
    } catch (err) {
      if (err.code === 'ACTION_REJECTED' || err.code === 4001) {
        throw new Error('Transaction rejected by user in MetaMask.');
      }
      if (err.message && err.message.includes('Certificate already exists')) {
        throw new Error(`Certificate '${certificateId}' is already registered on the blockchain.`);
      }
      if (err.message && err.message.includes('Caller is not an authorized issuer')) {
        throw new Error(
          `Wallet (${walletAddress.slice(0, 6)}...${walletAddress.slice(-4)}) is not an authorized issuer in the CertiChain contract.`
        );
      }
      throw new Error(`Blockchain transaction error: ${err.reason || err.message}`);
    }

    // 5. Wait for exactly 1 block confirmation
    onProgress(`Transaction broadcast: ${tx.hash.slice(0, 10)}... Waiting for block confirmation...`);
    const receipt = await tx.wait(1);

    if (!receipt || receipt.status !== 1) {
      throw new Error('Blockchain transaction failed or reverted during mining.');
    }

    // 6. Perform read-back verification against blockchain
    onProgress('Verifying cryptographic proof on-chain...');
    const record = await contract.getCertificate(certificateId);
    const [id, onChainHash, issuer, issuedAt, revokedAt, status] = record;

    if (Number(status) !== 1) {
      throw new Error(`On-chain read-back failed: Certificate status is '${status}', expected '1' (ISSUED).`);
    }

    if (onChainHash.toLowerCase() !== bytes32Hash.toLowerCase()) {
      throw new Error(
        `On-chain read-back hash mismatch: ${onChainHash.toLowerCase()} vs expected ${bytes32Hash.toLowerCase()}`
      );
    }

    onProgress('Blockchain registration verified!');

    return {
      transactionHash: tx.hash,
      blockNumber: Number(receipt.blockNumber),
      walletAddress,
      confirmations: 1,
      onChainRecord: {
        id,
        hash: onChainHash,
        issuer,
        issuedAt: Number(issuedAt),
        status: 'ISSUED',
      },
    };
  },

  /**
   * Read on-chain certificate record by certificate ID
   */
  async getOnChainCertificate(certificateId) {
    const provider = this.getProvider();
    const contract = new ethers.Contract(
      BLOCKCHAIN_CONFIG.contractAddress,
      CERTICHAIN_ABI,
      provider
    );
    const [id, hash, issuer, issuedAt, revokedAt, statusNum] = await contract.getCertificate(certificateId);
    const statusCode = Number(statusNum);
    const statusMap = { 0: 'NOT_FOUND', 1: 'ISSUED', 2: 'REVOKED' };

    return {
      certificateId: id,
      certificateHash: hash,
      issuerWallet: issuer,
      issuedAt: Number(issuedAt),
      revokedAt: Number(revokedAt),
      statusCode,
      status: statusMap[statusCode] || 'UNKNOWN',
    };
  },
};
