/**
 * CertiChain — Frontend Blockchain Configuration
 * Local Hardhat Network Configuration & Contract ABI
 */

export const BLOCKCHAIN_CONFIG = {
  rpcUrl: import.meta.env.VITE_BLOCKCHAIN_RPC_URL || 'http://127.0.0.1:8545',
  chainId: parseInt(import.meta.env.VITE_BLOCKCHAIN_CHAIN_ID || '31337', 10),
  chainIdHex: '0x7a69', // 31337 in hex
  contractAddress: import.meta.env.VITE_CONTRACT_ADDRESS || '0x5FbDB2315678afecb367f032d93F642f64180aa3',
  chainName: 'Hardhat Localhost (31337)',
};

export const CERTICHAIN_ABI = [
  'function getCertificate(string calldata certificateId) external view returns (string memory id, bytes32 hash, address issuer, uint256 issuedAt, uint256 revokedAt, uint8 status)',
  'function isCertificateValid(string calldata certificateId, bytes32 expectedHash) external view returns (bool exists, bool intact, bool isIssued)',
  'function issueCertificate(string calldata certificateId, bytes32 certificateHash) external',
  'function revokeCertificate(string calldata certificateId) external',
  'function authorizeIssuer(address issuer) external',
  'function deauthorizeIssuer(address issuer) external',
  'function authorizedIssuers(address issuer) external view returns (bool)',
  'function owner() external view returns (address)',
  'event CertificateIssued(string certificateId, bytes32 indexed certificateHash, address indexed issuerWallet, uint256 issuedAt)',
  'event CertificateRevoked(string certificateId, address indexed revokerWallet, uint256 revokedAt)',
  'event IssuerAuthorized(address indexed issuer)',
  'event IssuerRevoked(address indexed issuer)'
];
